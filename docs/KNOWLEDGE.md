# secret-scale 知識庫（KNOWLEDGE）

> 本檔跟著獨立專案 `secret-scale` 走，跨 AI 接手必先讀完第一、二層，絕不擅改第一層原話。

## 🎯 願景、憲法與真人原話（神聖不可動）
- 2026-12-25 使用者最高授權指示：「11個全都做。自己排程，一個對話負責一個 app。直接開工，git，gh 收尾，archive。全程自己判斷。不要問我」。
- 定位：**秘密刻度｜Secret Scale** — S 級多人合作吹牛排座位派對（ITO 靈魂），一機傳玩防偷看、100% 離線、零酒精、跨世代通殺。
- 核心賣點：3 秒開局（3～10 人＋暱稱編輯＋標準／進階雙卡＋5 大題庫包 90 題＋自訂題目）、按住偷看放開即隱藏與切頁自動鎖、大字高對比共同題目禁報數字、拖曳／▲▼／點選互換排序、依序揭牌升調合成音效＋紅線「爆掉！」斷裂點＋完美過關大合唱＋本地 PNG 結算分享卡。

## 💡 給人看的技術真相與決策依據
- **`Beta` 與 `version.js` 格式相容**：`sw.js`、`catalog.mjs`、`verify.mjs` 與 `history.mjs` 均強制解析 `const RELEASE = 'v001';`，因此 `Beta` 僅呈現在頁首 UI（`v001 · Beta by TaiOne`），待未來打磨轉正時移除即可。
- **18 語系與 Beta 翻譯分流**：系統殼與 `tools/directory-names.json` 完整提供 18 語系；遊戲 UI 與 90 題庫採獨立 `data-ui` + `UI_TEXT`（`zh-TW` / `en` 雙語完整，其他 16 語系自動回退英文），確保通過 18 語系結構驗證且不誤填機翻低品質題庫。
- **離線歷史版儲存隔離**：`tools/history.mjs` 會掃描並替換裸 `localStorage.getItem/setItem/removeItem(` 呼叫；因此 `app.js` 刻意禁止出現其他形態的儲存 API 或註解字樣，保證後續發版自動封存不會中斷。
- **純 WebAudio 與純 Node PNG 圖示**：零外部 CDN、零音檔、零字型下載，斷網與單檔 `offline.html` 完全等價可用。

## ⭐ 核心決策與踩坑解法
- **R042 底部連結與離線檢查**：`moreApps` 連結放問號說明底部；`tools/history.mjs` 與 `tools/verify.mjs` 內以精確 regex 白名單剝離該連結後再檢查無其他外部 `href=`/`src=`。
- **防偷看切頁自動鎖**：同時監聽 `visibilitychange`、`pagehide`、`blur`、`resize`、`dialog close` 與所有畫面切換，避免手機切到多工預覽時露餡。
- **排序三重操控**：手機滾頁時拖曳常誤觸，因此同時實作原生拖曳、`▲▼` 大觸控箭頭與「點選兩張互換」，單手直握與桌機滑鼠都流暢。
- **多對話 GitHub 限流協調**：建倉前檢查 `gh-throttle.mjs status`，遇冷卻一律使用 `schedule` 定時器錯開等待，禁止 shell sleep；目錄同步採 `directory-queue.mjs enqueue` 避免與其他對話搶 `webApps` 鎖。

## 📥 近期收件區
- 2026-12-25：`v001 · Beta` 完成全套驗證（`verify.mjs` 24/24、`stability-lint` 0/0、`stability-smoke` 5/5、無頭 E2E 全過）並發布至 `https://github.com/peterkuo/secret-scale`（commit `652c08864ebf694561f167f62f733ce6d4721350`）；GitHub Pages API 回報 `status: built`（建置 ID `1503017203`、`https_enforced: true`、`https://peterkuo.github.io/secret-scale/`）；已投遞公開目錄佇列 ID `25` 並登記 `catalog.local`。
- 2026-12-25：因本機 `gh` OAuth Token 缺 `workflow` scope，首推移除 `.github/workflows/verify.yml`（待未來授權補回）；本機網路直連 `peterkuo.github.io:443` 逾時，正式站實開待外部裝置核驗。
