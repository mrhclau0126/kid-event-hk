#!/usr/bin/env python3
"""
Hourly zero-AI KPI exporter for GO KIDS HK.
Queries Supabase (read-only via Supabase CLI) and writes clean aggregated metrics
(no secrets, no PII, no visitor IDs) to marketing/kpi/post-kpi.json.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import traceback
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

HKT = timezone(timedelta(hours=8))
SUPABASE_REF = "kzffxoaqjexgelhhhmyq"
WINDOW_DAYS = 14
CRAWLER_BURST_SECONDS = 120
KNOWN_INTERNAL_VISITOR_IDS = {
    "2392209a-3641-4ee8-9f86-6b7ed8e9c995",  # Verified internal QA desktop browser
}

REPO_DIR = Path(__file__).resolve().parents[2]
OUT_PATH = REPO_DIR / "marketing" / "kpi" / "post-kpi.json"
OFFICE_BOARD_PATH = REPO_DIR / "marketing" / "kpi" / "gokids-office-board.json"
LOG_PATH = REPO_DIR / "marketing" / "kpi" / "export_post_kpi.log"


def log_line(msg: str) -> None:
    stamp = datetime.now(HKT).isoformat(timespec="seconds")
    line = f"[{stamp}] {msg}"
    try:
        LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        with LOG_PATH.open("a", encoding="utf-8") as f:
            f.write(line + "\n")
    except Exception:
        pass
    try:
        if sys.stdout is not None:
            print(line)
    except Exception:
        pass


def resolve_npx() -> tuple[str, dict[str, str]]:
    env = os.environ.copy()
    if os.name == "nt":
        node_dir = r"C:\Program Files\nodejs"
        if node_dir.lower() not in env.get("PATH", "").lower():
            env["PATH"] = f"{node_dir};{env.get('PATH', '')}"
        npx_bin = shutil.which("npx.cmd", path=env["PATH"]) or os.path.join(node_dir, "npx.cmd")
        return npx_bin, env
    return shutil.which("npx") or "npx", env


def run_supabase_sql(sql: str) -> list[dict]:
    """Execute a single-line read-only SQL query via Supabase CLI and parse rows."""
    clean_sql = " ".join(line.strip() for line in sql.splitlines() if line.strip())
    npx_bin, env = resolve_npx()
    cmd = [
        npx_bin,
        "--yes",
        "supabase",
        "db",
        "query",
        f"--remote={SUPABASE_REF}",
        "--read-only",
        "-o",
        "json",
        clean_sql,
    ]
    run_kwargs = dict(
        cwd=str(REPO_DIR),
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=90,
        check=False,
    )
    if os.name == "nt" and hasattr(subprocess, "CREATE_NO_WINDOW"):
        run_kwargs["creationflags"] = subprocess.CREATE_NO_WINDOW
    proc = subprocess.run(cmd, **run_kwargs)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Supabase CLI failed (exit {proc.returncode}): {(proc.stderr or proc.stdout).strip()[:400]}"
        )
    stdout = proc.stdout
    candidates = [i for i in (stdout.find("["), stdout.find("{")) if i >= 0]
    if not candidates:
        raise RuntimeError(f"Unexpected Supabase output: {stdout[:300]}")
    payload = json.loads(stdout[min(candidates):])
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        return payload.get("rows", [])
    return []


def parse_hkt_ts(ts_str: str) -> datetime:
    """Parse PostgreSQL timestamp string (already AT TIME ZONE 'Asia/Hong_Kong')."""
    s = ts_str.strip().replace("T", " ")
    if "." in s:
        base, frac = s.split(".", 1)
        frac = (frac[:6]).ljust(6, "0")
        dt = datetime.strptime(f"{base}.{frac}", "%Y-%m-%d %H:%M:%S.%f")
    else:
        dt = datetime.strptime(s, "%Y-%m-%d %H:%M:%S")
    return dt.replace(tzinfo=HKT)


def is_campaign_key(ref: str) -> bool:
    """Keys that experience Meta/Buffer publish-burst link-preview crawlers."""
    low = ref.lower()
    return (
        low.startswith("threads｜")
        or low.startswith("facebook｜")
        or low.startswith("instagram｜")
        or "th-" in low
        or "fb-" in low
        or "ig-" in low
    )


def score_post(human_uv: int) -> str:
    if human_uv >= 7:
        return "好"
    if human_uv >= 3:
        return "及格"
    if human_uv == 2:
        return "偏低"
    return "失敗"


def main() -> int:
    now_hkt = datetime.now(HKT)
    today_hkt = now_hkt.date()
    start_date_hkt = today_hkt - timedelta(days=WINDOW_DAYS)
    start_utc_iso = (
        datetime(start_date_hkt.year, start_date_hkt.month, start_date_hkt.day, tzinfo=HKT)
        .astimezone(timezone.utc)
        .strftime("%Y-%m-%d %H:%M:%S+00")
    )

    # 1. Social/campaign landing rows over the last 14+ days
    social_rows = run_supabase_sql(
        f"""
        SELECT
          referrer_host,
          visitor_id,
          is_mobile,
          to_char(created_at AT TIME ZONE 'Asia/Hong_Kong', 'YYYY-MM-DD HH24:MI:SS.US') AS hkt_ts,
          to_char(created_at AT TIME ZONE 'Asia/Hong_Kong', 'YYYY-MM-DD') AS hkt_day
        FROM public.kid_page_views
        WHERE created_at >= '{start_utc_iso}'
          AND view = 'open'
          AND (
            referrer_host ILIKE 'threads｜%'
            OR referrer_host ILIKE '%th-%'
            OR referrer_host ILIKE '%l.threads.com%'
            OR referrer_host ILIKE '%threads.net%'
            OR referrer_host ILIKE '%threads.com%'
            OR referrer_host ILIKE '%ig-bio%'
            OR referrer_host ILIKE 'instagram｜%'
            OR referrer_host ILIKE '%instagram.com%'
            OR referrer_host ILIKE 'facebook｜%'
            OR referrer_host ILIKE '%fb-%'
            OR referrer_host ILIKE '%facebook.com%'
          )
        ORDER BY created_at ASC;
        """
    )

    # 2. All cohort actions for visitors who arrived from social in this window
    cohort_rows = run_supabase_sql(
        f"""
        WITH social_vis AS (
          SELECT DISTINCT visitor_id
          FROM public.kid_page_views
          WHERE created_at >= '{start_utc_iso}'
            AND (
              referrer_host ILIKE 'threads｜%'
              OR referrer_host ILIKE '%th-%'
              OR referrer_host ILIKE '%l.threads.com%'
              OR referrer_host ILIKE '%threads.net%'
              OR referrer_host ILIKE '%threads.com%'
              OR referrer_host ILIKE '%ig-bio%'
              OR referrer_host ILIKE 'instagram｜%'
              OR referrer_host ILIKE '%instagram.com%'
              OR referrer_host ILIKE 'facebook｜%'
              OR referrer_host ILIKE '%fb-%'
              OR referrer_host ILIKE '%facebook.com%'
            )
        )
        SELECT
          p.visitor_id,
          p.view,
          to_char(p.created_at AT TIME ZONE 'Asia/Hong_Kong', 'YYYY-MM-DD') AS hkt_day
        FROM public.kid_page_views p
        JOIN social_vis s ON s.visitor_id = p.visitor_id
        WHERE p.created_at >= '{start_utc_iso}'
          AND p.view IN ('f_list_land', 'f_share_list', 'event', 'places', 'f_place_open', 'f_place_filter', 'map', 'f_decide', 'f_save_guest', 'f_save_member', 'f_auth_done', 'install', 'pwa_launch', 'f_inapp_hint_show', 'f_inapp_open_browser');
        """
    )

    # 3. Daily sitewide KPIs (both raw and bot-filtered human opens)
    # A visitor is treated as a pure one-shot direct bot if their entire history in kid_page_views
    # is a single unverified 'open' row (event_id IS DISTINCT FROM 'human') with no external referrer
    # and zero subsequent actions. Known internal QA browsers are excluded sitewide.
    internal_sql_list = ", ".join(f"'{vid}'" for vid in sorted(KNOWN_INTERNAL_VISITOR_IDS)) or "'__none__'"
    daily_site_rows = run_supabase_sql(
        f"""
        WITH day_vis AS (
          SELECT
            to_char(created_at AT TIME ZONE 'Asia/Hong_Kong', 'YYYY-MM-DD') AS hkt_day,
            visitor_id,
            BOOL_OR(view = 'open' AND is_mobile) AS has_mob_open,
            BOOL_OR(view = 'open' AND event_id = 'human') AS has_verified_human_open,
            BOOL_OR(view <> 'open') AS day_non_open,
            BOOL_OR(view NOT IN ('open', 'f_list_land', 'f_install_bar_show', 'f_install_popup_show', 'f_install_entry', 'f_inapp_hint_show', 'f_filter_zero', 'f_sync_nudge')) AS day_engaged,
            BOOL_OR(COALESCE(NULLIF(referrer_host, ''), '') <> '') AS has_ref
          FROM public.kid_page_views
          WHERE created_at >= '{start_utc_iso}'
          GROUP BY 1, 2
        ),
        lifetime AS (
          SELECT
            visitor_id,
            COUNT(*) AS lifetime_rows
          FROM public.kid_page_views
          WHERE visitor_id IN (SELECT DISTINCT visitor_id FROM day_vis)
          GROUP BY 1
        ),
        day_clean AS (
          SELECT
            d.hkt_day,
            COUNT(DISTINCT CASE WHEN d.visitor_id NOT IN ({internal_sql_list}) AND NOT (NOT d.has_verified_human_open AND NOT d.day_non_open AND NOT d.has_ref AND l.lifetime_rows = 1) THEN d.visitor_id END) AS clean_all_uv,
            COUNT(DISTINCT CASE WHEN d.visitor_id NOT IN ({internal_sql_list}) AND d.has_mob_open AND NOT (NOT d.has_verified_human_open AND NOT d.day_non_open AND NOT d.has_ref AND l.lifetime_rows = 1) THEN d.visitor_id END) AS clean_mobile_open_uv,
            COUNT(DISTINCT CASE WHEN d.visitor_id NOT IN ({internal_sql_list}) AND d.has_mob_open AND d.day_engaged THEN d.visitor_id END) AS engaged_mobile_open_uv
          FROM day_vis d
          JOIN lifetime l USING (visitor_id)
          GROUP BY 1
        ),
        day_raw AS (
          SELECT
            to_char(created_at AT TIME ZONE 'Asia/Hong_Kong', 'YYYY-MM-DD') AS hkt_day,
            COUNT(DISTINCT visitor_id) AS all_uv,
            COUNT(DISTINCT CASE WHEN view = 'open' AND is_mobile THEN visitor_id END) AS mobile_open_uv,
            COUNT(DISTINCT CASE WHEN view = 'event' THEN visitor_id END) AS detail_uv,
            COUNT(DISTINCT CASE WHEN view = 'places' THEN visitor_id END) AS places_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_place_open' THEN visitor_id END) AS place_open_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_place_filter' THEN visitor_id END) AS place_filter_uv,
            COUNT(DISTINCT CASE WHEN view = 'install' THEN visitor_id END) AS install_uv,
            COUNT(DISTINCT CASE WHEN view = 'pwa_launch' THEN visitor_id END) AS pwa_launch_uv,
            COUNT(DISTINCT CASE WHEN view = 'pwa_launch' AND event_id = 'ios' THEN visitor_id END) AS pwa_launch_ios_uv,
            COUNT(DISTINCT CASE WHEN view = 'pwa_launch' AND event_id = 'android' THEN visitor_id END) AS pwa_launch_android_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_install_bar_show' THEN visitor_id END) AS install_bar_show_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_install_bar_click' THEN visitor_id END) AS install_bar_click_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_install_bar_dismiss' THEN visitor_id END) AS install_bar_dismiss_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_install_popup_show' THEN visitor_id END) AS install_popup_show_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_install_popup_dismiss' THEN visitor_id END) AS install_popup_dismiss_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_install_modal' THEN visitor_id END) AS install_modal_uv,
            COUNT(DISTINCT CASE WHEN view IN ('f_install_bar_show', 'f_install_popup_show') THEN visitor_id END) AS install_prompt_show_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_oauth_click' THEN visitor_id END) AS oauth_click_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_inapp_hint_show' THEN visitor_id END) AS inapp_hint_show_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_inapp_open_browser' THEN visitor_id END) AS inapp_open_browser_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_save_guest' THEN visitor_id END) AS save_guest_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_save_member' THEN visitor_id END) AS save_member_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_share_list' THEN visitor_id END) AS share_list_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_list_land' AND event_id = 'pick' THEN visitor_id END) AS pick_land_uv,
            COUNT(DISTINCT CASE WHEN view = 'f_auth_done' THEN visitor_id END) AS auth_done_uv,
            COUNT(DISTINCT CASE WHEN referrer_host ILIKE '%google%' THEN visitor_id END) AS google_spa_uv
          FROM public.kid_page_views
          WHERE created_at >= '{start_utc_iso}'
          GROUP BY 1
        )
        SELECT
          r.*,
          COALESCE(c.clean_all_uv, 0) AS clean_all_uv,
          COALESCE(c.clean_mobile_open_uv, 0) AS clean_mobile_open_uv,
          COALESCE(c.engaged_mobile_open_uv, 0) AS engaged_mobile_open_uv
        FROM day_raw r
        LEFT JOIN day_clean c USING (hkt_day)
        ORDER BY r.hkt_day ASC;
        """
    )

    # 4. Daily new members (auth.users) + all-time cumulative Android install count
    member_rows = run_supabase_sql(
        f"""
        SELECT
          to_char(created_at AT TIME ZONE 'Asia/Hong_Kong', 'YYYY-MM-DD') AS hkt_day,
          COUNT(*) AS new_members
        FROM auth.users
        WHERE created_at >= '{start_utc_iso}'
        GROUP BY 1
        ORDER BY 1 ASC;
        """
    )
    cumulative_install_rows = run_supabase_sql(
        """
        SELECT COUNT(DISTINCT visitor_id) AS total_install_uv
        FROM public.kid_page_views
        WHERE view = 'install';
        """
    )
    total_member_rows = run_supabase_sql(
        """
        SELECT COUNT(*) AS total_members
        FROM auth.users;
        """
    )
    place_filter_rows = run_supabase_sql(
        f"""
        SELECT
          to_char(created_at AT TIME ZONE 'Asia/Hong_Kong', 'YYYY-MM-DD') AS hkt_day,
          COALESCE(NULLIF(event_id, ''), 'unknown') AS filter_key,
          COUNT(DISTINCT visitor_id) AS uv,
          COUNT(*) AS clicks
        FROM public.kid_page_views
        WHERE created_at >= '{start_utc_iso}'
          AND view = 'f_place_filter'
          AND visitor_id NOT IN ({internal_sql_list})
        GROUP BY 1, 2
        ORDER BY 1 ASC, 3 DESC, 2 ASC;
        """
    )
    place_filter_by_day: dict[str, dict[str, dict[str, int]]] = defaultdict(dict)
    for pf in place_filter_rows:
        place_filter_by_day[pf["hkt_day"]][pf["filter_key"]] = {
            "uv": int(pf["uv"]),
            "clicks": int(pf["clicks"]),
        }

    # Map visitor -> set of interactive actions (overall and by day)
    visitor_actions_all: dict[str, set[str]] = defaultdict(set)
    visitor_actions_day: dict[tuple[str, str], set[str]] = defaultdict(set)
    for row in cohort_rows:
        vid = row["visitor_id"]
        v = row["view"]
        d = row["hkt_day"]
        visitor_actions_all[vid].add(v)
        visitor_actions_day[(vid, d)].add(v)

    REAL_HUMAN_ACTIONS = {"event", "places", "f_place_open", "f_place_filter", "map", "f_decide", "f_save_guest", "f_save_member", "f_share_list", "f_auth_done", "install", "pwa_launch"}

    # Group social rows by referrer_host to detect initial publish-burst crawlers per key
    rows_by_key: dict[str, list[dict]] = defaultdict(list)
    for r in social_rows:
        r["_dt"] = parse_hkt_ts(r["hkt_ts"])
        rows_by_key[r["referrer_host"]].append(r)

    # Determine crawler / internal status per (key, visitor_id)
    key_first_ts: dict[str, datetime] = {}
    key_excluded_visitors: dict[str, set[str]] = defaultdict(set)
    daily_excluded_visitors: dict[str, set[str]] = defaultdict(set)
    FB_BURST_SECONDS = 20
    FB_BURST_MIN_COUNT = 3

    for key, krows in rows_by_key.items():
        first_dt = krows[0]["_dt"]
        key_first_ts[key] = first_dt
        if not is_campaign_key(key):
            # Exclude known internal browsers on non-campaign keys (sitewide SQL already excludes KNOWN_INTERNAL_VISITOR_IDS)
            for r in krows:
                if r["visitor_id"] in KNOWN_INTERNAL_VISITOR_IDS:
                    key_excluded_visitors[key].add(r["visitor_id"])
            # Detect Meta link-preview crawler bursts on m.facebook.com / www.facebook.com
            # (>=3 distinct zero-action visitors arriving within a tight 20s window)
            if "facebook.com" in key.lower():
                zero_action_rows = [
                    r for r in krows
                    if r["visitor_id"] not in KNOWN_INTERNAL_VISITOR_IDS
                    and not (visitor_actions_all.get(r["visitor_id"], set()) & REAL_HUMAN_ACTIONS)
                ]
                for idx, anchor in enumerate(zero_action_rows):
                    win_rows = [
                        r
                        for r in zero_action_rows
                        if 0 <= (r["_dt"] - anchor["_dt"]).total_seconds() <= FB_BURST_SECONDS
                    ]
                    win_vids = {r["visitor_id"] for r in win_rows}
                    if len(win_vids) >= FB_BURST_MIN_COUNT:
                        for mr in win_rows:
                            key_excluded_visitors[key].add(mr["visitor_id"])
                            daily_excluded_visitors[mr["hkt_day"]].add(mr["visitor_id"])
            continue

        # Identify visitors who hit within initial 120s publish burst
        burst_visitors: set[str] = set()
        later_visitors: set[str] = set()
        for r in krows:
            vid = r["visitor_id"]
            if vid in KNOWN_INTERNAL_VISITOR_IDS:
                key_excluded_visitors[key].add(vid)
                continue
            delta = (r["_dt"] - first_dt).total_seconds()
            if delta <= CRAWLER_BURST_SECONDS:
                burst_visitors.add(vid)
            else:
                later_visitors.add(vid)

        # If a visitor ONLY hit during the initial 120s publish burst AND never performed
        # any real interactive action (event/save/auth/install), treat as Meta preview crawler.
        for vid in burst_visitors:
            if vid in later_visitors:
                continue
            if visitor_actions_all.get(vid, set()) & REAL_HUMAN_ACTIONS:
                continue
            key_excluded_visitors[key].add(vid)
            for r in krows:
                if r["visitor_id"] == vid:
                    daily_excluded_visitors[r["hkt_day"]].add(vid)

    # Aggregate by_post_key (full window) and daily[day].by_key
    by_post_key: dict[str, dict] = {}
    daily_by_key_raw: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    daily_by_key_human: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    daily_by_key_mobile_human: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    daily_threads_human_uv: dict[str, set[str]] = defaultdict(set)

    for key, krows in rows_by_key.items():
        excluded = key_excluded_visitors[key]
        raw_vids: set[str] = set()
        human_vids: set[str] = set()
        mobile_human_vids: set[str] = set()
        is_threads_key = ("thread" in key.lower()) or ("th-" in key.lower())

        for r in krows:
            vid = r["visitor_id"]
            day = r["hkt_day"]
            raw_vids.add(vid)
            daily_by_key_raw[day][key].add(vid)
            if vid not in excluded:
                human_vids.add(vid)
                daily_by_key_human[day][key].add(vid)
                if is_threads_key:
                    daily_threads_human_uv[day].add(vid)
                if r.get("is_mobile"):
                    mobile_human_vids.add(vid)
                    daily_by_key_mobile_human[day][key].add(vid)

        by_post_key[key] = {
            "first_seen_hkt": key_first_ts[key].strftime("%Y-%m-%d %H:%M"),
            "last_seen_hkt": krows[-1]["_dt"].strftime("%Y-%m-%d %H:%M"),
            "raw_uv": len(raw_vids),
            "excluded_crawler_or_internal_uv": len(raw_vids - human_vids),
            "human_uv": len(human_vids),
            "mobile_human_uv": len(mobile_human_vids),
            "f_list_land_uv": sum(1 for v in human_vids if "f_list_land" in visitor_actions_all[v]),
            "detail_uv": sum(1 for v in human_vids if "event" in visitor_actions_all[v]),
            "f_save_guest_uv": sum(1 for v in human_vids if "f_save_guest" in visitor_actions_all[v]),
            "f_share_list_uv": sum(1 for v in human_vids if "f_share_list" in visitor_actions_all[v]),
            "f_auth_done_uv": sum(1 for v in human_vids if "f_auth_done" in visitor_actions_all[v]),
            "install_uv": sum(1 for v in human_vids if "install" in visitor_actions_all[v]),
            "inapp_hint_show_uv": sum(1 for v in human_vids if "f_inapp_hint_show" in visitor_actions_all[v]),
            "inapp_open_browser_uv": sum(1 for v in human_vids if "f_inapp_open_browser" in visitor_actions_all[v]),
            "score": score_post(len(human_vids)) if key.startswith("threads｜") else None,
        }

    # Sort by_post_key newest first
    by_post_key_sorted = dict(
        sorted(by_post_key.items(), key=lambda kv: kv[1]["first_seen_hkt"], reverse=True)
    )

    site_by_day = {r["hkt_day"]: r for r in daily_site_rows}
    members_by_day = {r["hkt_day"]: int(r["new_members"]) for r in member_rows}

    daily_list = []
    for offset in range(WINDOW_DAYS + 1):
        d_str = (start_date_hkt + timedelta(days=offset)).strftime("%Y-%m-%d")
        sr = site_by_day.get(d_str, {})
        day_keys_out = {}
        for key in sorted(daily_by_key_raw.get(d_str, {}).keys()):
            h_vids = daily_by_key_human[d_str].get(key, set())
            day_keys_out[key] = {
                "raw_uv": len(daily_by_key_raw[d_str][key]),
                "human_uv": len(h_vids),
                "mobile_human_uv": len(daily_by_key_mobile_human[d_str].get(key, set())),
                "f_list_land_uv": sum(1 for v in h_vids if "f_list_land" in visitor_actions_day[(v, d_str)]),
                "detail_uv": sum(1 for v in h_vids if "event" in visitor_actions_day[(v, d_str)]),
                "f_save_guest_uv": sum(1 for v in h_vids if "f_save_guest" in visitor_actions_day[(v, d_str)]),
                "f_share_list_uv": sum(1 for v in h_vids if "f_share_list" in visitor_actions_day[(v, d_str)]),
                "f_auth_done_uv": sum(1 for v in h_vids if "f_auth_done" in visitor_actions_day[(v, d_str)]),
                "inapp_hint_show_uv": sum(1 for v in h_vids if "f_inapp_hint_show" in visitor_actions_day[(v, d_str)]),
                "inapp_open_browser_uv": sum(1 for v in h_vids if "f_inapp_open_browser" in visitor_actions_day[(v, d_str)]),
            }
        excl_day = daily_excluded_visitors.get(d_str, set())
        excl_inapp_hint = sum(1 for v in (excl_day | KNOWN_INTERNAL_VISITOR_IDS) if "f_inapp_hint_show" in visitor_actions_day[(v, d_str)])
        # Subtract mobile social preview crawlers (disjoint from direct one-shot bots and internal SQL exclusion)
        excl_social_mob = len(
            {
                r["visitor_id"]
                for r in social_rows
                if r["hkt_day"] == d_str and r.get("is_mobile") and r["visitor_id"] in excl_day
            }
        )
        raw_all_uv = int(sr.get("all_uv", 0))
        clean_all_uv = max(0, int(sr.get("clean_all_uv", raw_all_uv)) - len(excl_day))
        raw_mob_uv = int(sr.get("mobile_open_uv", 0))
        clean_mob_uv = max(0, int(sr.get("clean_mobile_open_uv", raw_mob_uv)) - excl_social_mob)
        engaged_mob_uv = min(clean_mob_uv, int(sr.get("engaged_mobile_open_uv", 0)))
        daily_list.append(
            {
                "date_hkt": d_str,
                "site": {
                    "all_uv": clean_all_uv,
                    "raw_all_uv": raw_all_uv,
                    "mobile_open_uv": clean_mob_uv,
                    "raw_mobile_open_uv": raw_mob_uv,
                    "excluded_bot_mobile_open_uv": max(0, raw_mob_uv - clean_mob_uv),
                    "engaged_mobile_open_uv": engaged_mob_uv,
                    "detail_uv": int(sr.get("detail_uv", 0)),
                    "places_uv": int(sr.get("places_uv", 0)),
                    "place_open_uv": int(sr.get("place_open_uv", 0)),
                    "place_filter_uv": int(sr.get("place_filter_uv", 0)),
                    "place_filter_by_key": place_filter_by_day.get(d_str, {}),
                    "new_members": members_by_day.get(d_str, 0),
                    "install_uv": int(sr.get("install_uv", 0)),
                    "pwa_launch_uv": int(sr.get("pwa_launch_uv", 0)),
                    "pwa_launch_ios_uv": int(sr.get("pwa_launch_ios_uv", 0)),
                    "pwa_launch_android_uv": int(sr.get("pwa_launch_android_uv", 0)),
                    "install_bar_show_uv": int(sr.get("install_bar_show_uv", 0)),
                    "install_bar_click_uv": int(sr.get("install_bar_click_uv", 0)),
                    "install_bar_dismiss_uv": int(sr.get("install_bar_dismiss_uv", 0)),
                    "install_popup_show_uv": int(sr.get("install_popup_show_uv", 0)),
                    "install_popup_dismiss_uv": int(sr.get("install_popup_dismiss_uv", 0)),
                    "install_modal_uv": int(sr.get("install_modal_uv", 0)),
                    "install_prompt_show_uv": int(sr.get("install_prompt_show_uv", 0)),
                    "oauth_click_uv": int(sr.get("oauth_click_uv", 0)),
                    "inapp_hint_show_uv": max(0, int(sr.get("inapp_hint_show_uv", 0)) - excl_inapp_hint),
                    "inapp_open_browser_uv": int(sr.get("inapp_open_browser_uv", 0)),
                    "save_guest_uv": int(sr.get("save_guest_uv", 0)),
                    "save_member_uv": int(sr.get("save_member_uv", 0)),
                    "share_list_uv": int(sr.get("share_list_uv", 0)),
                    "pick_land_uv": int(sr.get("pick_land_uv", 0)),
                    "auth_done_uv": int(sr.get("auth_done_uv", 0)),
                    "google_spa_uv": int(sr.get("google_spa_uv", 0)),
                    "threads_human_uv": len(daily_threads_human_uv.get(d_str, set())),
                },
                "by_key": day_keys_out,
            }
        )

    # Rolling 7-day completed summary (yesterday back 7 days vs prior 7 days)
    completed_days = [d for d in daily_list if d["date_hkt"] < today_hkt.strftime("%Y-%m-%d")]
    last_7 = completed_days[-7:]
    prev_7 = completed_days[-14:-7]

    def sum_site(days: list[dict], field: str) -> int:
        return sum(d["site"].get(field, 0) for d in days)

    total_install_all_time = int(
        (cumulative_install_rows[0]["total_install_uv"] if cumulative_install_rows else 0)
    )
    total_members_all_time = int(
        (total_member_rows[0]["total_members"] if total_member_rows else 0)
    )

    total_events_count = 0
    active_events_count = 0
    try:
        ev_file = REPO_DIR / "events-data.json"
        if ev_file.exists():
            ev_payload = json.loads(ev_file.read_text(encoding="utf-8"))
            ev_list = ev_payload.get("events", [])
            total_events_count = len(ev_list)
            today_str = today_hkt.strftime("%Y-%m-%d")
            active_events_count = sum(
                1 for e in ev_list
                if not e.get("archived") and (not e.get("endDate") or str(e.get("endDate")) >= today_str)
            )
    except Exception:
        pass

    radar_info = {
        "web_sources_total": 133,
        "auto_discovered_sources": 0,
        "web_last_checked": None,
        "threads_api_live": False,
        "threads_keywords_total": 14,
        "threads_last_checked": None,
        "threads_latest_leads": 0,
        "threads_seen_total": 0,
    }
    try:
        auto_radar_path = REPO_DIR / "auto-radar-sources.json"
        if auto_radar_path.exists():
            ar = json.loads(auto_radar_path.read_text(encoding="utf-8"))
            if isinstance(ar, list):
                radar_info["auto_discovered_sources"] = len(ar)
        web_state_path = REPO_DIR / "official-watch-state.json"
        if web_state_path.exists():
            ws = json.loads(web_state_path.read_text(encoding="utf-8"))
            radar_info["web_last_checked"] = ws.get("checkedAt")
            if isinstance(ws.get("sites"), dict) and ws["sites"]:
                radar_info["web_sources_total"] = len(ws["sites"])
        th_state_path = REPO_DIR / "threads-watch-state.json"
        if th_state_path.exists():
            ts = json.loads(th_state_path.read_text(encoding="utf-8"))
            radar_info["threads_api_live"] = True
            radar_info["threads_last_checked"] = ts.get("checkedAt")
            radar_info["threads_seen_total"] = len(ts.get("seenIds") or [])
        th_report_path = REPO_DIR / "待查Threads新線索.md"
        if th_report_path.exists():
            txt = th_report_path.read_text(encoding="utf-8", errors="ignore")
            radar_info["threads_latest_leads"] = txt.count("\n### @")
    except Exception:
        pass

    today_row = daily_list[-1]["site"] if daily_list else {}
    office_board = {
        "updated_at_hkt": now_hkt.strftime("%Y-%m-%d %H:%M HKT"),
        "site_url": "https://gokids-hk.com",
        "admin_url": "https://gokids-hk.com/admin",
        "total_events": total_events_count,
        "active_events": active_events_count,
        "total_members": total_members_all_time,
        "install_total": total_install_all_time,
        "radar": radar_info,
        "last_7d": {
            "range": [last_7[0]["date_hkt"], last_7[-1]["date_hkt"]] if last_7 else [],
            "mobile_open_uv": sum_site(last_7, "mobile_open_uv"),
            "detail_uv": sum_site(last_7, "detail_uv"),
            "pwa_launch_uv": sum_site(last_7, "pwa_launch_uv"),
            "install_uv": sum_site(last_7, "install_uv"),
            "new_members": sum_site(last_7, "new_members"),
            "threads_human_uv": sum_site(last_7, "threads_human_uv"),
        },
        "today": {
            "date_hkt": today_hkt.strftime("%Y-%m-%d"),
            "mobile_open_uv": int(today_row.get("mobile_open_uv", 0)),
            "detail_uv": int(today_row.get("detail_uv", 0)),
            "pwa_launch_uv": int(today_row.get("pwa_launch_uv", 0)),
            "install_uv": int(today_row.get("install_uv", 0)),
            "new_members": int(today_row.get("new_members", 0)),
            "threads_human_uv": int(today_row.get("threads_human_uv", 0)),
        },
    }

    output = {
        "generated_at": now_hkt.isoformat(timespec="seconds"),
        "window_days": WINDOW_DAYS,
        "date_range_hkt": {
            "from": start_date_hkt.strftime("%Y-%m-%d"),
            "to": today_hkt.strftime("%Y-%m-%d"),
        },
        "filters_applied": {
            "crawler_burst_seconds": CRAWLER_BURST_SECONDS,
            "crawler_rule": "Visitors whose only hit on a campaign key occurred within 120s of the key's first appearance and with no real interactive action (event/f_decide/save/auth/install) are excluded as link-preview crawlers.",
            "sitewide_bot_rule": "Sitewide mobile_open_uv and all_uv exclude pure one-shot direct 'open'-only visitors (lifetime_rows=1, no external referrer, zero subsequent actions) plus social preview burst crawlers and known internal browsers; raw_mobile_open_uv is preserved alongside for audit.",
            "internal_browsers_excluded_count": len(KNOWN_INTERNAL_VISITOR_IDS),
        },
        "cumulative": {
            "android_chrome_install_uv": total_install_all_time,
        },
        "summary_7d": {
            "last_7d_range": [last_7[0]["date_hkt"], last_7[-1]["date_hkt"]] if last_7 else [],
            "prev_7d_range": [prev_7[0]["date_hkt"], prev_7[-1]["date_hkt"]] if prev_7 else [],
            "last_7d": {
                "threads_human_uv_sum": sum_site(last_7, "threads_human_uv"),
                "mobile_open_uv_sum": sum_site(last_7, "mobile_open_uv"),
                "raw_mobile_open_uv_sum": sum_site(last_7, "raw_mobile_open_uv"),
                "new_members": sum_site(last_7, "new_members"),
                "install_uv": sum_site(last_7, "install_uv"),
                "pwa_launch_uv": sum_site(last_7, "pwa_launch_uv"),
                "install_bar_show_uv": sum_site(last_7, "install_bar_show_uv"),
                "install_popup_show_uv": sum_site(last_7, "install_popup_show_uv"),
                "install_prompt_show_uv": sum_site(last_7, "install_prompt_show_uv"),
                "oauth_click_uv": sum_site(last_7, "oauth_click_uv"),
                "inapp_hint_show_uv": sum_site(last_7, "inapp_hint_show_uv"),
                "inapp_open_browser_uv": sum_site(last_7, "inapp_open_browser_uv"),
            },
            "prev_7d": {
                "threads_human_uv_sum": sum_site(prev_7, "threads_human_uv"),
                "mobile_open_uv_sum": sum_site(prev_7, "mobile_open_uv"),
                "raw_mobile_open_uv_sum": sum_site(prev_7, "raw_mobile_open_uv"),
                "new_members": sum_site(prev_7, "new_members"),
                "install_uv": sum_site(prev_7, "install_uv"),
                "pwa_launch_uv": sum_site(prev_7, "pwa_launch_uv"),
                "install_bar_show_uv": sum_site(prev_7, "install_bar_show_uv"),
                "install_popup_show_uv": sum_site(prev_7, "install_popup_show_uv"),
                "install_prompt_show_uv": sum_site(prev_7, "install_prompt_show_uv"),
                "oauth_click_uv": sum_site(prev_7, "oauth_click_uv"),
                "inapp_hint_show_uv": sum_site(prev_7, "inapp_hint_show_uv"),
                "inapp_open_browser_uv": sum_site(prev_7, "inapp_open_browser_uv"),
            },
        },
        "by_post_key": by_post_key_sorted,
        "daily": daily_list,
        "gsc": None,
        "gsc_note": "本地未配置 Google Search Console API 憑證（現有最近 7 日實讀 12/11–12/17：335 clicks / 9,840 impressions / 平均排名 8.5）；日後如有 Service Account JSON 可接入自動填入。",
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = OUT_PATH.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp_path, OUT_PATH)

    board_tmp = OFFICE_BOARD_PATH.with_suffix(".json.tmp")
    board_tmp.write_text(json.dumps(office_board, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(board_tmp, OFFICE_BOARD_PATH)
    log_line(f"OK: wrote {OUT_PATH.name} + {OFFICE_BOARD_PATH.name} ({len(daily_list)} days, {len(by_post_key_sorted)} keys)")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        log_line("ERROR:\n" + traceback.format_exc())
        sys.exit(1)
