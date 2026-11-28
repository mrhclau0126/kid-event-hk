# GO KIDS HK 活動 Bot 省 Token 提示詞（已升級為 `gokids-event-scout` Skill）

> **最新架構**：完整流程已封裝為專屬 Skill **`gokids-event-scout`**（`C:\Users\info\.gemini\config\skills\gokids-event-scout\SKILL.md`）。
> - **全港中性定位**：涵蓋 **0–12 歲親子家庭**，同時照顧**港鐵／巴士搭車**與**自駕泊車**，不再限死單一區或年齡。
> - **擴大 0-Token 監察**：`check-official-sites.mjs` 現已覆蓋 **33 個來源**（全港主要商場＋西沙 GO PARK＋圍方＋K11 MUSEA＋康文署＋博物館＋濕地公園＋昂坪360＋挪亞方舟＋**Playwhat Sitemap／Timable 親子雷達**），並自動過濾美妝／信用卡噪音。
> - **收費活動＋Klook 體驗**：照單全收高質付費親子活動及 **Klook 親子體驗**（如觀光巴士、開篷巴士夜遊、室內遊樂場、戶外農莊營），統一加 **`收費活動`** 標籤，Klook 來源清晰註明 **`from Klook`**。
> - **單張／海報為實（Poster Truth Rule）**：日期以官方海報／單張為最終準則，未核實則標 `日期待確認` 照上架。
> - **全自動 QA＋自我優化**：跑 `qa-check.mjs` 自動檢查並把新坑寫返入 `references/lessons-learned.md`。
> - **帳號安全與搜尋紅線（零登入＋Gemini 搜尋優先）**：嚴禁使用用戶個人已登入嘅 Facebook／Instagram／Threads 瀏覽器或 Cookie 爬蟲，亦**嚴禁**用瀏覽器連環爬 `google.com/search`（以免觸發反爬蟲限流）；所有公開網頁／社交線索一律改用 **Gemini 內置 `search_web`（Google Search Grounding）**（`site:instagram.com` / `site:facebook.com/events` / `site:threads.net`）及匿名公開 `embed`／`og:image` 腳本，遇登入牆即跳過，確保個人帳號 0% 封號風險。

---

## 直接抄用嘅 Bot Prompt（排程建議：每週三 20:00 及每週五 12:00）

```text
請載入並嚴格執行 Skill：`gokids-event-scout`（C:\Users\info\.gemini\config\skills\gokids-event-scout\SKILL.md），為 GO KIDS HK 進行增量香港親子活動搜集與發佈（全港中性定位，適合 0–12 歲一家大小，兼顧搭車與泊車）。

【必跟流程】
1. Stage 0（0 Token）：先執行 `node check-official-sites.mjs` 掃描 33 個官方站及 Playwhat／Timable 雷達，產生最新 `待查新變動.md`。
2. Stage 1（省 Token 去重）：只讀 `已知活動索引.txt` 同 `待查新變動.md`（唔好讀 48KB 嘅 活動清單.md），跳過已收錄長駐展。
3. Stage 2（多源核實）：核實 `待查新變動.md` 新連結，並用 **Gemini 內置 `search_web`（Google Search Grounding）** 補底掃描 SPA 官網、Klook HK 親子活動／觀光巴士／體驗、以及透過公開搜尋（`site:instagram.com` / `site:facebook.com/events` / `site:threads.net`）搵週末限定活動（切勿用瀏覽器硬爬 `google.com/search`）。
   - **【帳號安全鐵律】嚴禁開啟或操作用戶已登入嘅個人 Facebook／IG／Threads 瀏覽器分頁或 Cookie；全部社交來源只准用無登入公開搜尋同匿名腳本，遇登入牆即跳過或改查官網。**
   - 遇到 Playwhat／FB 文案日期有疑問，必須反查主辦方官網或官方海報（以海報／單張資料為實；仍待定則標「日期待確認」照上架）。
   - 收費項目必須加「收費活動」標籤並寫明價錢；來自 Klook 的活動必須在內容及來源標明「from Klook」。
   - 查場地泊車先讀 Skill 嘅 `references/venues-parking.json` 快取省 Token。
4. Stage 3（寫入＋官方相）：只將新增或重大更新項目寫入 `新增-YYYY-MM-DD.md`；按 `搵相方法.md` 補齊主辦方官方原圖並肉眼確認後落 `events-images.json`（嚴禁 AI 圖或拼圖）。
5. Stage 4（自動 QA＋發佈＋自我優化）：
   - 跑 `node sync-events.mjs` 及 `node "$env:USERPROFILE\.gemini\config\skills\gokids-event-scout\scripts\qa-check.mjs"`，修正所有 ERROR。
   - 通過 QA 後執行 `node auto-push.mjs --force --vercel --no-monitor` 全自動同步 Supabase、GitHub 及 Vercel。
   - 如有任何新發現嘅解析坑或漏網場地，記錄落 Skill 嘅 `references/lessons-learned.md` 持續優化。
```
