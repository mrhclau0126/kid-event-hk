#!/usr/bin/env python3
"""
Weekly zero-AI UX self-learning script for GO KIDS HK (Vault 35).
- Queries anonymous behavior rows from public.kid_page_views (read-only via Supabase CLI).
- Never stores PII, visitor IDs, IPs, or emails.
- Writes local summary JSON to marketing/kpi/ux-learning.json.
- Updates ONLY the <!-- AUTO:START --> ... <!-- AUTO:END --> block inside
  Vault note: Build App Knowledge/06 個人/GO KIDS - 使用學習.md.
"""

from __future__ import annotations

import json
import sys
import traceback
from datetime import datetime, timedelta, timezone
from pathlib import Path

REPO_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))

from export_post_kpi import KNOWN_INTERNAL_VISITOR_IDS, run_supabase_sql  # noqa: E402

HKT = timezone(timedelta(hours=8))
OUT_JSON = REPO_DIR / "marketing" / "kpi" / "ux-learning.json"
LOG_PATH = REPO_DIR / "marketing" / "kpi" / "weekly_ux_learning.log"
VAULT_NOTE = Path(
    r"C:\Users\info\HKmisting Dropbox\lau gilbert\hkm ai vault\Build App Knowledge\06 個人\GO KIDS - 使用學習.md"
)

AUTO_START = "<!-- AUTO:START -->"
AUTO_END = "<!-- AUTO:END -->"
MIN_SAMPLE = 5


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


def sql_internal_filter() -> str:
    if not KNOWN_INTERNAL_VISITOR_IDS:
        return "TRUE"
    quoted = ", ".join(f"'{v}'" for v in sorted(KNOWN_INTERNAL_VISITOR_IDS))
    return f"visitor_id NOT IN ({quoted})"


def query_period_summary() -> list[dict]:
    excl = sql_internal_filter()
    sql = f"""
    WITH base AS (
      SELECT
        CASE
          WHEN created_at >= NOW() - INTERVAL '7 days' THEN 'cur_7d'
          ELSE 'prev_7d'
        END AS period,
        visitor_id,
        view,
        event_id,
        is_mobile
      FROM public.kid_page_views
      WHERE created_at >= NOW() - INTERVAL '14 days'
        AND {excl}
    ),
    vis AS (
      SELECT
        period,
        visitor_id,
        bool_or(is_mobile) AS is_mobile,
        bool_or(view = 'open') AS has_open,
        bool_or(view IN ('event', 'f_decide', 'f_filter_use', 'f_save_guest', 'f_save_member', 'f_guest_cal_direct')) AS engaged,
        COUNT(*) AS hits
      FROM base
      GROUP BY period, visitor_id
    )
    SELECT
      b.period,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'open') AS open_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'open' AND b.is_mobile) AS mobile_open_uv,
      COUNT(DISTINCT v.visitor_id) FILTER (WHERE v.has_open AND v.is_mobile AND v.engaged) AS mobile_engaged_uv,
      COUNT(DISTINCT v.visitor_id) FILTER (WHERE v.has_open AND v.is_mobile AND v.hits = 1) AS mobile_bounce_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'event') AS detail_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_detail_bounce') AS detail_bounce_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_auth_prompt') AS auth_prompt_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_auth_prompt' AND b.event_id = 'plan') AS plan_wall_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_auth_done') AS auth_done_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_guest_cal_direct') AS guest_cal_direct_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_search_zero') AS search_zero_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_filter_zero') AS filter_zero_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'f_save_guest') AS save_guest_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'pwa_launch') AS pwa_launch_uv,
      COUNT(DISTINCT b.visitor_id) FILTER (WHERE b.view = 'install') AS install_uv
    FROM base b
    JOIN vis v ON v.period = b.period AND v.visitor_id = b.visitor_id
    GROUP BY b.period
    """
    return run_supabase_sql(sql)


def query_top_items(view_name: str, days: int = 7, limit: int = 8) -> list[dict]:
    excl = sql_internal_filter()
    sql = f"""
    SELECT
      COALESCE(NULLIF(TRIM(event_id), ''), '(未標註)') AS label,
      COUNT(DISTINCT visitor_id) AS uv,
      COUNT(*) AS hits
    FROM public.kid_page_views
    WHERE created_at >= NOW() - INTERVAL '{int(days)} days'
      AND view = '{view_name}'
      AND {excl}
    GROUP BY 1
    ORDER BY uv DESC, hits DESC
    LIMIT {int(limit)}
    """
    return run_supabase_sql(sql)


def pct(num: int, den: int) -> str:
    if not den:
        return "—"
    return f"{round(num * 100.0 / den, 1)}%"


def delta_str(cur: int, prev: int) -> str:
    if prev == 0 and cur == 0:
        return "0"
    if prev == 0:
        return f"+{cur}（新上線）"
    diff = cur - prev
    sign = "+" if diff > 0 else ""
    return f"{sign}{diff}"


def build_auto_markdown(data: dict) -> str:
    now_str = data["generated_at_hkt"]
    cur = data["cur_7d"]
    prev = data["prev_7d"]
    plan_drop_cur = max(0, cur["plan_wall_uv"] - cur["auth_done_uv"] - cur["guest_cal_direct_uv"])

    # Rank concrete bottlenecks (real data only; never fabricate)
    bottlenecks: list[str] = []

    # 1. Login wall on 加入日曆
    if cur["auth_prompt_uv"] >= MIN_SAMPLE or prev["auth_prompt_uv"] >= MIN_SAMPLE:
        bottlenecks.append(
            f"1. **「加入日曆」登入牆流失**：近 7 日共 {cur['auth_prompt_uv']} 人見到登入窗（其中 {cur['plan_wall_uv']} 人係撳「加入日曆」），"
            f"完成登入 {cur['auth_done_uv']} 人、用免登入「直接加落手機日曆」{cur['guest_cal_direct_uv']} 人"
            f"（未轉化 {plan_drop_cur} 人；上週登入窗 {prev['auth_prompt_uv']} → 登入 {prev['auth_done_uv']}）。"
        )
    else:
        bottlenecks.append(
            f"1. **登入牆轉化**：近 7 日樣本細（登入窗 {cur['auth_prompt_uv']} 人、完成 {cur['auth_done_uv']} 人、免登入日曆 {cur['guest_cal_direct_uv']} 人），未夠數據（< {MIN_SAMPLE}）作定論。"
        )

    # 2. Mobile first-screen engagement / bounce
    if cur["mobile_open_uv"] >= MIN_SAMPLE:
        cur_eng_pct = pct(cur["mobile_engaged_uv"], cur["mobile_open_uv"])
        prev_eng_pct = pct(prev["mobile_engaged_uv"], prev["mobile_open_uv"])
        cur_bounce_pct = pct(cur["mobile_bounce_uv"], cur["mobile_open_uv"])
        bottlenecks.append(
            f"2. **手機首屏互動率**：近 7 日手機開站 {cur['mobile_open_uv']} 人，有實際互動（篩選／開詳情／收藏／加日曆）"
            f"{cur['mobile_engaged_uv']} 人（{cur_eng_pct}，上週 {prev_eng_pct}）；單次點擊即走 {cur['mobile_bounce_uv']} 人（{cur_bounce_pct}）。"
        )
    else:
        bottlenecks.append("2. **手機首屏互動率**：未夠數據。")

    # 3. Search 0-result / Filter 0-result / Detail quick bounce
    sz_list = data["top_search_zero"]
    fz_list = data["top_filter_zero"]
    db_list = data["top_detail_bounce"]
    new_signals_total = cur["search_zero_uv"] + cur["filter_zero_uv"] + cur["detail_bounce_uv"]
    if new_signals_total >= MIN_SAMPLE:
        parts = []
        if sz_list:
            top_sz = "、".join(f"`{x['label']}`({x['uv']}人)" for x in sz_list[:4])
            parts.append(f"搜尋 0 結果 {cur['search_zero_uv']} 人（{top_sz}）")
        if fz_list:
            top_fz = "、".join(f"`{x['label']}`({x['uv']}人)" for x in fz_list[:3])
            parts.append(f"篩選組合 0 結果 {cur['filter_zero_uv']} 人（{top_fz}）")
        if db_list:
            top_db = "、".join(f"`{x['label'][:28]}`({x['uv']}人)" for x in db_list[:3])
            parts.append(f"開詳情 4 秒內秒關 {cur['detail_bounce_uv']} 人（{top_db}）")
        bottlenecks.append("3. **搵唔到／秒關摩擦點**：" + "；".join(parts) + "。")
    else:
        bottlenecks.append(
            f"3. **搜尋 0 結果／篩選 0 結果／開詳情 4 秒內秒關**：未夠數據（新埋點於 2026-12-24 上線，近 7 日累計 {new_signals_total} 人，< {MIN_SAMPLE}；下週一自動出榜）。"
        )

    top_filters = data["top_decide"] + data["top_filter_use"]
    top_filters_sorted = sorted(top_filters, key=lambda x: (-x["uv"], -x["hits"]))[:6]
    filter_summary = (
        "、".join(f"`{x['label']}`({x['uv']}人)" for x in top_filters_sorted)
        if top_filters_sorted
        else "未夠數據"
    )

    lines = [
        f"_最後自動更新：{now_str}（零 AI Python 腳本每週統計，只讀匿名 `kid_page_views`，零個人資料）_",
        "",
        *bottlenecks,
        "",
        "### 近 7 日 vs 上 7 日核心漏斗（去重匿名裝置）",
        "",
        "| 指標 | 近 7 日 | 上 7 日 | 變化 |",
        "|---|---:|---:|---:|",
        f"| 開站 UV（總／手機） | {cur['open_uv']}（手機 {cur['mobile_open_uv']}） | {prev['open_uv']}（手機 {prev['mobile_open_uv']}） | {delta_str(cur['open_uv'], prev['open_uv'])} |",
        f"| 手機互動率 | {pct(cur['mobile_engaged_uv'], cur['mobile_open_uv'])} | {pct(prev['mobile_engaged_uv'], prev['mobile_open_uv'])} | {delta_str(cur['mobile_engaged_uv'], prev['mobile_engaged_uv'])} |",
        f"| 打開活動詳情 UV | {cur['detail_uv']} | {prev['detail_uv']} | {delta_str(cur['detail_uv'], prev['detail_uv'])} |",
        f"| 未登入收藏 UV | {cur['save_guest_uv']} | {prev['save_guest_uv']} | {delta_str(cur['save_guest_uv'], prev['save_guest_uv'])} |",
        f"| 登入窗 UV（其中加入日曆） | {cur['auth_prompt_uv']}（{cur['plan_wall_uv']}） | {prev['auth_prompt_uv']}（{prev['plan_wall_uv']}） | {delta_str(cur['auth_prompt_uv'], prev['auth_prompt_uv'])} |",
        f"| 免登入直接加手機日曆 UV | {cur['guest_cal_direct_uv']} | {prev['guest_cal_direct_uv']} | {delta_str(cur['guest_cal_direct_uv'], prev['guest_cal_direct_uv'])} |",
        f"| 完成登入／註冊 UV | {cur['auth_done_uv']} | {prev['auth_done_uv']} | {delta_str(cur['auth_done_uv'], prev['auth_done_uv'])} |",
        f"| PWA 啟動／安裝 UV | {cur['pwa_launch_uv']} / {cur['install_uv']} | {prev['pwa_launch_uv']} / {prev['install_uv']} | {delta_str(cur['pwa_launch_uv'], prev['pwa_launch_uv'])} |",
        "",
        f"- **近 7 日家長最常用篩選**：{filter_summary}",
    ]
    return "\n".join(lines)


def update_vault_note(auto_md: str) -> None:
    if not VAULT_NOTE.exists():
        raise FileNotFoundError(f"Vault note not found: {VAULT_NOTE}")
    content = VAULT_NOTE.read_text(encoding="utf-8")
    start_idx = content.find(AUTO_START)
    end_idx = content.find(AUTO_END)
    if start_idx == -1 or end_idx == -1 or end_idx < start_idx:
        raise RuntimeError("Missing <!-- AUTO:START --> ... <!-- AUTO:END --> markers in Vault note")
    new_content = (
        content[: start_idx + len(AUTO_START)]
        + "\n"
        + auto_md
        + "\n"
        + content[end_idx:]
    )
    VAULT_NOTE.write_text(new_content, encoding="utf-8")


def main() -> int:
    try:
        rows = query_period_summary()
        zero_bucket = {
            "open_uv": 0,
            "mobile_open_uv": 0,
            "mobile_engaged_uv": 0,
            "mobile_bounce_uv": 0,
            "detail_uv": 0,
            "detail_bounce_uv": 0,
            "auth_prompt_uv": 0,
            "plan_wall_uv": 0,
            "auth_done_uv": 0,
            "guest_cal_direct_uv": 0,
            "search_zero_uv": 0,
            "filter_zero_uv": 0,
            "save_guest_uv": 0,
            "pwa_launch_uv": 0,
            "install_uv": 0,
        }
        periods = {"cur_7d": dict(zero_bucket), "prev_7d": dict(zero_bucket)}
        for r in rows:
            p = r.get("period")
            if p in periods:
                for k in zero_bucket:
                    periods[p][k] = int(r.get(k) or 0)

        data = {
            "generated_at_hkt": datetime.now(HKT).strftime("%Y-%m-%d %H:%M HKT"),
            "cur_7d": periods["cur_7d"],
            "prev_7d": periods["prev_7d"],
            "top_search_zero": query_top_items("f_search_zero", 7, 8),
            "top_filter_zero": query_top_items("f_filter_zero", 7, 8),
            "top_detail_bounce": query_top_items("f_detail_bounce", 7, 6),
            "top_decide": query_top_items("f_decide", 7, 6),
            "top_filter_use": query_top_items("f_filter_use", 7, 6),
        }

        OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
        OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

        auto_md = build_auto_markdown(data)
        update_vault_note(auto_md)

        log_line(
            f"OK cur_7d open={data['cur_7d']['open_uv']} mobile_eng={data['cur_7d']['mobile_engaged_uv']} "
            f"plan_wall={data['cur_7d']['plan_wall_uv']} guest_cal={data['cur_7d']['guest_cal_direct_uv']} "
            f"search_zero={data['cur_7d']['search_zero_uv']} filter_zero={data['cur_7d']['filter_zero_uv']} "
            f"detail_bounce={data['cur_7d']['detail_bounce_uv']}"
        )
        return 0
    except Exception:
        log_line("ERROR:\n" + traceback.format_exc())
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
