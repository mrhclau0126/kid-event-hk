# GO KIDS HK｜Meta Threads API（App Review + Business Portfolio 驗證）交接清單

- 更新日期：2026-12-02
- 狀態：**95% 完成**（商家驗證已提交審核中；App Review 草稿 `submission_id=1013599541798657` 除 3 個小細項外已全部填妥並自動儲存）

## 已完成
1. **網站公司主體對齊（已上線）**：
   - 由 `[GO KIDS (CODE)]` 完成（commit `cfa5e56`）：`https://gokids-hk.com/privacy`、`/data-deletion`、主頁及所有 SSR 頁頁尾均已加上 `Hong Kong Misting Limited`（香港霧業有限公司）營運聲明與註冊地址。
2. **Meta Business Portfolio（`Go Kids HK`，ID：`2360172531487229`）**：
   - `hkgokids@gmail.com` 已加入並接受 Full access 管理員邀請。
   - Business details 已按 BR 填妥：`Hong Kong Misting Limited`（商業名稱 `Go Kids HK`）、註冊地址、電話 `+852 96615504`、網站 `https://gokids-hk.com/`。
   - App `1013042871854324`（`GO KIDS HK Event Discovery`）已綁定落 `Go Kids HK`。
   - **Business Verification（商家驗證）已提交，目前狀態：`檢閱中`（約 2 個工作天）**。
3. **Meta Developers App（`1013042871854324`）& App Review 草稿（`1013599541798657`）**：
   - 已確認 **成為技術供應商（Tech Provider）**，已新增 **Website 平台（`https://gokids-hk.com/`）**。
   - **Step 1 驗證**：✅ 綠剔（已達 App Review 要求）
   - **Step 3 允許的使用方式**：`threads_keyword_search` 及 `threads_basic` 均已填好英文合規說明、已上傳審核影片 `video 30s check.mp4`、已勾選同意允許使用方式。
   - **Step 4 資料處理**：✅ 綠剔（法定實體 `Hong Kong Misting Limited`、香港、無第三方處理者、零政府資料披露、已勾選合規程序）。
   - **Step 5 審查人員指示**：已填好英文逐步測試指引（`instructions-web-2`）及 `Facebook Login = 否`。

## 最後 3 個小步驟（即可撳「提交檢閱」）
1. **補上傳 App Icon（Step 2 `應用程式設定`）**：
   - 喺 App Review → `前往應用程式設定` → `編輯應用程式圖示` 上傳 `kid event hk\icon-512.png`（512×512）或 `logo-1024.png`（1024×1024）。
2. **補填 `/admin` 測試密碼（Step 5 `審查人員指示` → `accesscode-web-1`）**：
   - 因為 `https://gokids-hk.com/admin` 要密碼先入到「Threads 搜尋」掣，填埋 `/admin` 測試密碼（或叫 CODE thread 加一組 reviewer 專用密碼，審核完即刪）並撳 `繼續` 令 Step 5 變綠剔。
3. **等 Meta 同步 API 測試呼叫計數（Step 3 `請確保你已執行必要 API 測試呼叫`）**：
   - 今朝錄 `video 30s check.mp4` 時已實測呼叫過 `threads_basic` 同 `threads_keyword_search`；Meta 標明「測試成功後最多可能需要 24 小時才會顯示」，等佢自動變綠剔後即可撳 **`提交檢閱`**！

## 批核通過後
- 通知 **`GO KIDS HK — SEARCHER`** thread（`mcp:1a5b0cbd-fc43-49b3-be13-321276dcfcbd:fork`）啟用 `check-threads-api.mjs` 每日自動搜帖（2,200 次／日）。
