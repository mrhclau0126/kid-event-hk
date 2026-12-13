"""GO KIDS HK member emails. Plain Python, no AI.

Run daily by Windows Task Scheduler ("GO KIDS Mail"):
  - every day: booking-deadline reminders for events a member saved
  - Thursdays: this weekend's picks for the member's area and age

Members opt in themselves in 會員帳號 (table kid_mail_prefs). Every email carries an
unsubscribe link (?unsub=<token>) and a link back to the settings (?mail=1).

Secrets live outside the repo in C:\\Users\\info\\.gokids\\mail.env:
  RESEND_API_KEY=...          Resend sending key
  GOKIDS_EXPORT_SECRET=...    proves this job to the kid_mail_export() database function
  ALERT_TO=...                optional: address that gets a mail when the job fails

Usage:
  python gokids_mail.py                 normal daily run
  python gokids_mail.py --dry           build everything, send nothing, print a summary
  python gokids_mail.py --preview DIR   write sample digest.html / deadline.html into DIR
  python gokids_mail.py --test ADDRESS  send both samples to one address
  python gokids_mail.py --force-digest  send the digest even if today is not Thursday
"""
import argparse
import datetime as dt
import hashlib
import html
import json
import re
import sys
import time
import traceback
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

import requests

REPO = Path(__file__).resolve().parent.parent
HOME = Path.home() / ".gokids"
ENV_FILE = HOME / "mail.env"
STATE_FILE = HOME / "mail-sent.json"
LOG_FILE = HOME / "mail.log"

SITE = "https://gokids-hk.com"
SUPABASE_URL = "https://kzffxoaqjexgelhhhmyq.supabase.co"
FROM = "GO KIDS HK <hello@gokids-hk.com>"
HK = ZoneInfo("Asia/Hong_Kong")
WEEKDAY_ZH = "一二三四五六日"

AREA_LABEL = {"all": "全港", "hk": "香港島", "kln": "九龍", "nt": "新界及離島"}
AGE_LABEL = {"all": "所有年齡", "學前": "0 至 2 歲", "幼稚園": "3 至 5 歲", "小學": "6 歲以上"}
DIGEST_MAX = 6
# Reminder days: this many days before a booking deadline we could read from the listing.
DEADLINE_DAYS = (3, 1)
# No deadline in the listing but booking is needed: one nudge this many days before the event.
BOOKING_NUDGE_DAYS = 5


def log(msg):
    line = f"{dt.datetime.now(HK):%Y-%m-%d %H:%M:%S} {msg}"
    print(line)
    HOME.mkdir(exist_ok=True)
    with LOG_FILE.open("a", encoding="utf-8") as fh:
        fh.write(line + "\n")


def read_env():
    env = {}
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip()
    return env


def anon_key():
    match = re.search(r"SUPABASE_ANON_KEY\s*=\s*'([^']+)'", (REPO / "app.js").read_text(encoding="utf-8"))
    return match.group(1)


def load_events():
    return json.loads((REPO / "events-data.json").read_text(encoding="utf-8"))["events"]


def load_members(env):
    res = requests.post(
        f"{SUPABASE_URL}/rest/v1/rpc/kid_mail_export",
        headers={"apikey": anon_key(), "Content-Type": "application/json"},
        json={"p_secret": env["GOKIDS_EXPORT_SECRET"]},
        timeout=30,
    )
    res.raise_for_status()
    return res.json() or []


# ---------- event helpers ----------

def area_of(ev):
    region = ev.get("region") or ""
    if region in ("港島", "香港島"):
        return "hk"
    if region.startswith("九龍"):
        return "kln"
    return "nt"


def fits_age(ev, age):
    if age == "all":
        return True
    tags = ev.get("tags") or []
    return age in tags or "不限" in tags


def event_dates(ev):
    out = []
    for raw in ev.get("dates") or []:
        try:
            out.append(dt.date.fromisoformat(raw))
        except ValueError:
            pass
    return sorted(out)


def on_day(ev, day):
    if day in event_dates(ev):
        return True
    rng = ev.get("ongoingRange")
    if isinstance(rng, dict) and rng.get("start") and rng.get("end"):
        try:
            if not dt.date.fromisoformat(rng["start"]) <= day <= dt.date.fromisoformat(rng["end"]):
                return False
        except ValueError:
            return False
        weekday = (day.weekday() + 1) % 7  # site data uses 0 = Sunday
        if weekday in (ev.get("closedWeekdays") or []):
            return False
        only = ev.get("onlyWeekdays")
        if only and weekday not in only:
            return False
        return True
    return False


DATE_RE = r"(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日"
DEADLINE_RES = [
    re.compile(DATE_RE + r"[^，。；（）]{0,10}截止(?!入場)"),
    re.compile(r"截止[^，。；（）\d]{0,8}" + DATE_RE),
]


def booking_deadline(ev):
    """The booking deadline written in the listing, or None. Never guesses."""
    dates = event_dates(ev)
    if not dates:
        return None
    first = next((d for d in dates if d >= dt.date(2000, 1, 1)), None)
    text = " ".join(str(ev.get(k) or "") for k in ("dateText", "costAge", "summary"))
    for rx in DEADLINE_RES:
        m = rx.search(text)
        if not m:
            continue
        year, month, day = m.group(1), int(m.group(2)), int(m.group(3))
        last = dates[-1]
        try:
            if year:
                return dt.date(int(year), month, day)
            guess = dt.date(last.year, month, day)
            if guess > last:
                guess = dt.date(last.year - 1, month, day)
            return guess
        except ValueError:
            return None
    return None


def zh_date(day):
    return f"{day.month} 月 {day.day} 日（星期{WEEKDAY_ZH[day.weekday()]}）"


def event_url(ev, campaign):
    return f"{SITE}/event/{quote(ev['id'], safe='')}?utm_source=email&utm_campaign={campaign}"


def image_url(ev):
    url = ev.get("imageUrl") or ""
    if ev.get("imageKind") != "official" or not url:
        return ""
    if url.startswith("./"):
        return SITE + "/" + quote(url[2:])
    return url if url.startswith("https://") else ""


# ---------- email building ----------

INK = "#30231c"
INK_SOFT = "#6a5849"
ACCENT = "#9d3c26"
PAPER = "#f8f4ea"
SURFACE = "#fffdf7"
RULE = "#e4dccb"
FONT = "-apple-system,'PingFang HK','Microsoft JhengHei','Noto Sans TC',Arial,sans-serif"


def esc(text):
    return html.escape(str(text or ""), quote=True)


def event_block(ev, campaign, note=""):
    img = image_url(ev)
    url = event_url(ev, campaign)
    cost = ev.get("costSummary") or ("免費" if ev.get("isFree") else "")
    meta = "｜".join(x for x in (ev.get("district"), cost, "要預約" if ev.get("needsBooking") else "") if x)
    picture = (
        f'<a href="{esc(url)}"><img src="{esc(img)}" width="528" alt="{esc(ev["title"])}" '
        f'style="display:block;width:100%;max-width:528px;height:auto;border:0;border-radius:6px;margin:0 0 12px"></a>'
        if img else ""
    )
    note_html = f'<p style="margin:0 0 6px;font-size:14px;font-weight:600;color:{ACCENT}">{esc(note)}</p>' if note else ""
    return f"""
<tr><td style="padding:20px 0;border-top:1px solid {RULE}">
{picture}{note_html}
<a href="{esc(url)}" style="font-size:17px;line-height:1.45;font-weight:600;color:{INK};text-decoration:none">{esc(ev["title"])}</a>
<p style="margin:6px 0 0;font-size:14px;line-height:1.6;color:{INK_SOFT}">{esc(ev.get("dateText"))}</p>
<p style="margin:2px 0 0;font-size:14px;line-height:1.6;color:{INK_SOFT}">{esc(meta)}</p>
<p style="margin:10px 0 0"><a href="{esc(url)}" style="font-size:14px;font-weight:600;color:{ACCENT}">睇詳情同官方連結</a></p>
</td></tr>"""


def wrap(title, intro, blocks, token):
    unsub = f"{SITE}/?unsub={token}"
    settings = f"{SITE}/?mail=1"
    return f"""<!doctype html>
<html lang="zh-Hant-HK"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(title)}</title></head>
<body style="margin:0;padding:0;background:{PAPER}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{PAPER}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:576px;background:{SURFACE};border:1px solid {RULE};border-radius:8px;font-family:{FONT}">
<tr><td style="padding:24px 24px 0">
<a href="{SITE}/?utm_source=email" style="font-size:14px;font-weight:700;letter-spacing:.04em;color:{ACCENT};text-decoration:none">GO KIDS HK</a>
<h1 style="margin:12px 0 8px;font-size:22px;line-height:1.35;color:{INK}">{esc(title)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:{INK_SOFT}">{esc(intro)}</p>
</td></tr>
<tr><td style="padding:0 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">{"".join(blocks)}</table></td></tr>
<tr><td style="padding:20px 24px 24px;border-top:1px solid {RULE}">
<p style="margin:0;font-size:12px;line-height:1.7;color:{INK_SOFT}">時間、收費同場地可能有變，出發前請以主辦方官方資料為準。<br>
你收到呢封電郵，係因為你喺 GO KIDS HK 會員帳號開咗電郵提醒。
<a href="{esc(settings)}" style="color:{INK_SOFT}">改設定</a>｜<a href="{esc(unsub)}" style="color:{INK_SOFT}">取消訂閱</a></p>
</td></tr>
</table></td></tr></table></body></html>"""


def digest_mail(member, events, today):
    saturday = today + dt.timedelta((5 - today.weekday()) % 7)
    sunday = saturday + dt.timedelta(1)
    area, age = member.get("area") or "all", member.get("age") or "all"
    pool = [
        ev for ev in events
        if not ev.get("isAlert")
        and (on_day(ev, saturday) or on_day(ev, sunday))
        and (area == "all" or area_of(ev) == area)
        and fits_age(ev, age)
    ]
    if not pool:
        return None
    week = f"{saturday:%G-%V}"

    def rank(ev):
        dated = saturday in event_dates(ev) or sunday in event_dates(ev)
        spread = hashlib.sha256(f"{member['token']}|{week}|{ev['id']}".encode()).hexdigest()
        return (0 if dated else 1, 0 if image_url(ev) else 1, spread)

    picks = sorted(pool, key=rank)[:DIGEST_MAX]
    where = AREA_LABEL.get(area, "全港")
    title = f"今個週末{'' if area == 'all' else where}去邊：{len(picks)} 個親子好去處"
    intro = f"{saturday.month} 月 {saturday.day} 至 {sunday.day} 日｜{where}｜{AGE_LABEL.get(age, '所有年齡')}" \
        if saturday.month == sunday.month else \
        f"{saturday.month} 月 {saturday.day} 日至 {sunday.month} 月 {sunday.day} 日｜{where}｜{AGE_LABEL.get(age, '所有年齡')}"
    blocks = [event_block(ev, "digest") for ev in picks]
    return {"subject": title, "html": wrap(title, intro, blocks, member["token"]), "key": f"digest|{week}"}


def deadline_items(member, by_id, today):
    """(event, note, key) for each saved event that needs a nudge today."""
    items = []
    for event_id in member.get("saved") or []:
        ev = by_id.get(event_id)
        if not ev or not ev.get("needsBooking"):
            continue
        upcoming = [d for d in event_dates(ev) if d >= today]
        deadline = booking_deadline(ev)
        if deadline:
            left = (deadline - today).days
            if left in DEADLINE_DAYS:
                when = "聽日" if left == 1 else f"仲有 {left} 日"
                items.append((ev, f"{when}截止報名：{zh_date(deadline)}", f"deadline|{event_id}|{deadline}|{left}"))
        elif upcoming and (upcoming[0] - today).days == BOOKING_NUDGE_DAYS:
            items.append((ev, f"{zh_date(upcoming[0])}舉行，要預約，記得報名", f"nudge|{event_id}|{upcoming[0]}"))
    return items


def deadline_mail(member, items):
    count = len(items)
    title = "你收藏嘅活動就快截止報名" if count == 1 else f"你收藏嘅 {count} 個活動就快截止報名"
    intro = "名額有限嘅活動好快滿，想去就早啲報名。"
    blocks = [event_block(ev, "deadline", note) for ev, note, _ in items]
    return {"subject": title, "html": wrap(title, intro, blocks, member["token"])}


# ---------- sending ----------

def send(env, to, mail, token):
    res = requests.post(
        "https://api.resend.com/emails",
        headers={"Authorization": f"Bearer {env['RESEND_API_KEY']}", "Content-Type": "application/json"},
        json={
            "from": FROM,
            "to": [to],
            "subject": mail["subject"],
            "html": mail["html"],
            "headers": {"List-Unsubscribe": f"<{SITE}/?unsub={token}>"},
        },
        timeout=30,
    )
    if res.status_code >= 300:
        raise RuntimeError(f"Resend {res.status_code}: {res.text[:200]}")
    time.sleep(0.6)  # stay under Resend's 2 requests a second


def load_state():
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_state(state, today):
    cutoff = (today - dt.timedelta(days=60)).isoformat()
    kept = {k: v for k, v in state.items() if v >= cutoff}
    HOME.mkdir(exist_ok=True)
    STATE_FILE.write_text(json.dumps(kept, ensure_ascii=False, indent=0), encoding="utf-8")


def who(email):
    return hashlib.sha256(email.lower().encode()).hexdigest()[:12]


def sample_member(events, today):
    saved = [ev["id"] for ev in events if ev.get("needsBooking") and any(d >= today for d in event_dates(ev))][:2]
    return {"email": "", "digest": True, "deadline": True, "area": "all", "age": "all",
            "token": "00000000-0000-0000-0000-000000000000", "saved": saved}


def samples(events, today):
    member = sample_member(events, today)
    by_id = {ev["id"]: ev for ev in events}
    digest = digest_mail(member, events, today)
    items = [(by_id[i], f"仲有 3 日截止報名：{zh_date(today + dt.timedelta(3))}", "") for i in member["saved"]]
    return member, digest, deadline_mail(member, items) if items else None


def run(args):
    today = dt.datetime.now(HK).date()
    events = load_events()
    by_id = {ev["id"]: ev for ev in events}

    if args.preview:
        out = Path(args.preview)
        out.mkdir(parents=True, exist_ok=True)
        _, digest, deadline = samples(events, today)
        if digest:
            (out / "digest.html").write_text(digest["html"], encoding="utf-8")
        if deadline:
            (out / "deadline.html").write_text(deadline["html"], encoding="utf-8")
        print("wrote samples to", out)
        return 0

    env = read_env()

    if args.test:
        member, digest, deadline = samples(events, today)
        for mail in (digest, deadline):
            if mail:
                send(env, args.test, {**mail, "subject": "[測試] " + mail["subject"]}, member["token"])
        log("test mails sent")
        return 0

    members = load_members(env)
    state = load_state()
    is_thursday = today.weekday() == 3 or args.force_digest
    sent = skipped = failed = 0

    for member in members:
        email = member.get("email") or ""
        if not email:
            continue
        me = who(email)
        jobs = []
        if member.get("digest") and is_thursday:
            mail = digest_mail(member, events, today)
            if mail:
                jobs.append((mail, [f"{me}|{mail['key']}"]))
        if member.get("deadline"):
            items = [it for it in deadline_items(member, by_id, today) if f"{me}|{it[2]}" not in state]
            if items:
                jobs.append((deadline_mail(member, items), [f"{me}|{it[2]}" for it in items]))
        for mail, keys in jobs:
            if all(k in state for k in keys):
                skipped += 1
                continue
            if args.dry:
                log(f"dry: would send '{mail['subject']}' to member {me}")
                sent += 1
                continue
            try:
                send(env, email, mail, member["token"])
                for k in keys:
                    state[k] = today.isoformat()
                save_state(state, today)
                sent += 1
            except Exception as err:  # keep going: one bad address must not stop the rest
                failed += 1
                log(f"send failed for member {me}: {err}")

    log(f"done: members={len(members)} sent={sent} skipped={skipped} failed={failed} thursday={is_thursday} dry={args.dry}")
    if failed:
        raise RuntimeError(f"{failed} email(s) failed to send")
    return 0


def alert(err_text):
    try:
        env = read_env()
        to = env.get("ALERT_TO")
        if not to:
            return
        requests.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {env['RESEND_API_KEY']}", "Content-Type": "application/json"},
            json={"from": FROM, "to": [to], "subject": "GO KIDS Mail 排程出錯", "text": err_text[-3000:]},
            timeout=30,
        )
    except Exception:
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry", action="store_true")
    parser.add_argument("--preview")
    parser.add_argument("--test")
    parser.add_argument("--force-digest", action="store_true")
    args = parser.parse_args()
    try:
        return run(args)
    except Exception:
        text = traceback.format_exc()
        log("ERROR " + text)
        if not (args.dry or args.preview or args.test):
            alert(text)
        return 1


if __name__ == "__main__":
    sys.exit(main())
