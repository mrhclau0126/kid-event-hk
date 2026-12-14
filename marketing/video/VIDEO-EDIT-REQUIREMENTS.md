# GO KIDS HK 影片剪接要求

Gilbert 同 Fable（Director）、Muse 喺 2026-12-13 傾定。之後每條片都跟呢份；Gilbert 有新指示就即日加入。

## 1. 目的
- 賣隻 app 好用：等香港家長一睇就明「呢樣嘢幫我慳時間」。
- 目標係多啲人睇同用，喺家長圈有知名度同認受性。唔係賣個別活動。

## 2. 分工
- **Gilbert**：揀方向、揀模型／把聲，批最後出街嘅 post（隔日批一次）。**唔做試聽、試睇 QA。**
- **Fable**：Director。親自同 Muse 傾 Meta strategy，決定剪法，寫 code，做 QA。
- **Muse**：畀平台數據同建議（唔好照單全收，資料舊咗要更正佢）。
- **Neon**：撳瀏覽器、搵資料。GPT 太慢，只留返整圖。
- 未經 Gilbert 批，任何片或 post 都唔可以排出街，只可以放草稿。

## 3. 畫面
- 只用真網站嘅手機操作錄影（`record.mjs` / `record-short.mjs`）同主辦方官方相。**唔用 stock、唔用 AI 生成活動畫面。**
- 直片 1080×1920。手機畫面佔闊度約八成，每一下撳掣有手指圓點。
- **第一格就要見到手機郁緊**，頂部一句痛點字幕。唔要文字開頭卡。
- Reels 冷啟動用 **約 15 秒**；30 秒以上嘅版本只做置頂「點用」。
- 次序：揀地區 → 撳「免費」→ 撳「落雨都去得」→ 入一個真活動（時間、收費、官方連結）→ 收藏（唔使登入）→ 結尾卡。
- Share 步驟唔拍（係 CTA，唔係功能示範）。
- 結尾卡：logo、「輕鬆計劃／把時間留給孩子」、`gokids-hk.com`、「免費｜無廣告｜唔使下載」，停到旁白講完。

## 4. 字幕
- 燒入畫面，唔靠平台自動字幕。
- 每行最多 12–14 個中文字，最多兩行，粗體約 64–72px。
- 安全區（1080×1920）：字同重點放 x 90–900、y 220–1450；右邊同底部留畀平台按鈕同 caption。
- 字幕喺上，手機喺下，唔可以遮住撳掣位置。
- 現用 hook：「星期五晚先諗去邊？撳三吓搞掂」。

## 5. 旁白
- 廣東話口語，**用香港人做嘅 AI 聲**，要自然。Gilbert 揀定：開源 `canto-tts`（venv `C:\Users\info\.gokids\ttsenv`）。Microsoft Azure 把聲唔夠自然，唔用。
- **「Go Kids」要讀成一個字 go kids，唔可以讀 G、O、Kids。** 稿入面寫 `Go Kids`（唔好全大階 `GO KIDS`）。
- **結尾一定講：「Go Kids，輕鬆計劃，把時間留給孩子。」**
- 現行稿：「星期五晚先諗週末去邊？打開 Go Kids，揀你嗰區，撳免費，再撳落雨都去得。時間、收費、官方連結，一頁睇晒，啱就收藏。Go Kids，輕鬆計劃，把時間留給孩子。」
- 呢個模型長稿會食字、讀歪（例如「孩子」讀成「牌子」）。做法：正文同結尾分開生成，每段出幾個 take，用語音辨識（faster-whisper）聽返對稿，揀讀啱嗰個。辨識要用幾個唔同提示各聽一次，次次都啱先收；一個 take 冇晒啱，就喺停頓位將兩個 take 駁埋（v6 結尾就係咁：前半「Go Kids，輕鬆計劃」同後半「把時間留給孩子」嚟自兩個 take）。「落雨都去得」辨識成日寫錯字，係同音，唔使理。
- 畫面每一步按旁白逐字時間對位：講到嗰個掣，手指啱啱撳到。

## 6. 底樂
- 要有底樂，免版權、輕快、啱親子 feel。直接 bake 入 MP4，音量壓喺旁白之下（約低 10 dB），頭尾 fade。
- 唔押 trending 音樂：經 Buffer 排程用 IG 音樂，首歌一下架成條 Reel 出唔到。
- 現用：Kevin MacLeod〈Carefree〉（incompetech.com，CC BY 4.0）。**呢個授權要署名**，出 post 時 caption 要加一行：`Music: "Carefree" Kevin MacLeod (incompetech.com), CC BY 4.0`。搵到 CC0（唔使署名）嘅合適音樂就換。

## 7. 出 post
- 星期四 21:15 IG Reel（CTA＝send 畀另一半）。
- 星期四 21:45 Threads：同一條片＋問「你哋住邊區？」引回覆，連結放 self-reply。
- 星期五 12:15 FB Reel，原生上載。
- 每個 post 用自己嘅 `/go/<th|ig|fb>-<key>` 連結。
- 成效睇：平均觀看 >9 秒、sends/reach、profile taps、bio link taps、Threads 回覆數。唔好淨睇 views。

## 8. QA（AI 自己做，唔好叫 Gilbert 試）
- 旁白：語音辨識對稿，核對「Go Kids」讀法同結尾 tagline。
- 畫面：抽格睇字幕同撳掣有冇對位、有冇出安全區。
- 檔案：長度、解像度、有冇聲軌。
- 有未肯定嘅位要照直講，唔好當做咗。

## 9. 點重做
```
node record-short.mjs <captureDir>                 # 錄真網站（改步驟／時間就改呢個檔）
python build.py <captureDir> <out.mp4> --short --outro=3.4   # 砌片，旁白用 <captureDir>/vo.mp3
```
底樂用 ffmpeg 再混一次。現行版：`gokids-howto-15s-v6.mp4`，旁白 `vo-final-canto-tts.mp3`。
