# GO KIDS HK｜Meta Threads API（App Review + Business Portfolio 驗證）交接清單

- 更新日期：2026-12-03 22:42 HKT
- 狀態：**已正式提交審核（檢閱中）🚀**
  - **Business Verification（商家驗證）**：✅ **已驗證（Verified）**（2026-12-03）
  - **App Review（`submission_id=1013599541798657`）**：✅ **已提交送審 → `檢閱中`**（2026-12-03 22:42 HKT），申請權限：`threads_keyword_search`、`threads_basic`

## 已完成項目
1. **網站公司主體與合規對齊（已上線）**：
   - 由 `[GO KIDS (CODE)]` 完成（commits `cfa5e56`, `1a0bd30`, `b17c1d3`）：
     - `https://gokids-hk.com/privacy`、`/data-deletion`、主頁及所有 SSR 頁頁尾均已加上 `Hong Kong Misting Limited`（香港霧業有限公司）營運聲明與註冊地址。
     - 已建立隔離審核帳號 `meta-review@gokids-hk.com`（僅作審核用途，DB 層 `42501` 封鎖 CRM 個資，預設顯示 `Threads 搜尋` 與審核影片畫面一致）。
2. **Meta Business Portfolio（`Go Kids HK`，ID：`2360172531487229`）**：
   - Business details 已按 HK BR 填妥：`Hong Kong Misting Limited`（商業名稱 `Go Kids HK`）、註冊地址、電話 `+852 96615504`、網站 `https://gokids-hk.com/`。
   - App `1013042871854324`（`GO KIDS HK Event Discovery`，Threads App ID `1670776721391120`）已綁定落 `Go Kids HK`。
   - **Business Verification（商家驗證）**：✅ **已驗證（Verified）**（2026-12-03 中午確認）。
3. **Meta App Review（`submission_id=1013599541798657`）— 5/5 全綠並已送審**：
   - ✅ **Step 1 驗證**：已通過商家驗證。
   - ✅ **Step 2 應用程式設定**：已上傳官方正方形 App Icon。
   - ✅ **Step 3 允許的使用方式**：`threads_keyword_search` & `threads_basic` 英文合規說明、審核影片 `video 30s check.mp4`、API 測試計數（1/1）全部綠剔。
   - ✅ **Step 4 資料處理**：法定實體 `Hong Kong Misting Limited`（香港）、無第三方處理者、零政府資料披露、4 項合規程序已勾選。
   - ✅ **Step 5 審查人員指示**：英文逐步測試指引 + `meta-review@gokids-hk.com` 登入憑證已保存。
   - ✅ **2026-12-03 22:42 HKT**：正式點擊「提交檢閱」，狀態轉為 **`檢閱中`**。
   - *(備註：頂部 `必要動作 ①` 為美國對香港／中國地區商家之例行美國人資料限制提示，標明未存取美國人資料可直接略過，不影響審核。)*

## 批核通過後（Post-Approval Checklist）
收到 Meta App Review 通過電郵（`hkgokids@gmail.com`）後，立即執行以下兩步：
1. **通知 `[GO KIDS (CODE)]`（`mcp:e03cc748-90a4-4f20-9ae1-c7849fac718c:fork`）**：
   - 刪除臨時審查帳號 `meta-review@gokids-hk.com`（Supabase）並移除審核模式。
2. **通知 `[GO KIDS HK — SEARCHER]`（`mcp:1a5b0cbd-fc43-49b3-be13-321276dcfcbd:fork`）**：
   - 啟用 `check-threads-api.mjs` 每日自動搜尋 Threads 親子活動帖（2,200 次／日配額）。
