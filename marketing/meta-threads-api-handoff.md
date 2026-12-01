# GO KIDS HK｜Meta Threads API（App Review + Business Portfolio 驗證）交接清單

- 交接日期：2026-12-02
- 來源：GO KIDS SEARCHER thread 交接至 Marketing thread

## 已完成（無需重做）
- **Meta Parent App**：`GO KIDS HK Event Discovery`（App ID：`1013042871854324`）
- **Threads App ID**：`1670776721391120`
- **已配置權限（可供測試）**：`threads_basic`、`threads_keyword_search`
- **Callback & 合規網址已儲存**：
  - OAuth Redirect：`https://gokids-hk.com/api/threads-callback`
  - Uninstall：`https://gokids-hk.com/api/threads-deauthorize`
  - Data Deletion Callback：`https://gokids-hk.com/api/threads-data-deletion`
  - App Domain：`gokids-hk.com`
  - Privacy Policy：`https://gokids-hk.com/privacy`
  - Data Deletion Instructions：`https://gokids-hk.com/data-deletion`
- **測試人員**：`@hkgokids` 已接受邀請
- **Vercel Production**：`THREADS_APP_ID` / `THREADS_APP_SECRET` 已上線，`/api/threads-config` 回 `ready: true`，`/admin` →「Threads 搜尋」已實測可登入 `@hkgokids` 並搜出自身帖文
- **本地自動搜帖腳本**：`check-threads-api.mjs` 已就緒（批核後即可每日免費搜公開帖 2,200 次／日）

## 待辦步驟（聽日跟用戶一步步處理）
1. **確認現有 Meta Business Portfolio**
   - 查 `https://business.facebook.com/settings/security`，確認落廣告用緊嘅 Business Portfolio 係咪已經完成企業驗證（或用香港公司 BR 驗證）。
   - 如落廣告用另一組 FB 帳號：將兩個帳號互加做 Business Portfolio / App `1013042871854324` 管理員即可連結。
2. **BR 公司名掛鈎私隱政策**
   - 如用另一間香港公司 BR 過審，需請 GO KIDS (CODE) 喺 `https://gokids-hk.com/privacy`（建議連主頁 footer）補上：
     `GO KIDS HK (gokids-hk.com) is owned and operated by [BR 法定英文公司名].`
3. **開通並提交 App Review（`threads_keyword_search`）**
   - 確認好 BR／Business Portfolio 後，先喺 `https://developers.facebook.com/apps/1013042871854324/dashboard/` 確認「成為技術供應商」（不可逆）並連結已驗證 Business Portfolio。
   - **重錄 20–30 秒乾淨版審核片**（切勿用舊片，避免露出會員電郵／桌面）：
     1. 由 `gokids-hk.com/admin` 嘅「中斷連接」開始
     2. 撳「用 Threads 登入並授權」→ 清晰影到 Meta OAuth 授權頁
     3. 跳返 `gokids-hk.com/admin` 顯示 `@hkgokids`
     4. 搜 `親子` 出結果卡片 → 撳「開原帖」結束
   - **英文用途說明範本**：
     > GO KIDS HK (https://gokids-hk.com) is an editorial Hong Kong family and kids events directory. Our internal editorial team uses threads_basic and threads_keyword_search inside our password-protected admin portal (https://gokids-hk.com/admin) to discover public Hong Kong family workshop and kids event announcements on Threads (e.g. "親子工作坊", "兒童手作") and monitor brand mentions for @hkgokids. We only read public posts, do not store user personal data, do not sell data, and users can disconnect or request data deletion at any time via https://gokids-hk.com/data-deletion.
4. **批核通過後**：通知返 GO KIDS SEARCHER thread 啟用 `check-threads-api.mjs` 每日自動搜帖！
