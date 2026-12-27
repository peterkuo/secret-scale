# secret-scale 專案交接

## 目標與使用情境
**秘密刻度（Secret Scale）** 是一款一機傳玩、100% 離線、零酒精、跨世代的多人合作吹牛排座位派對 Web App（ITO 靈魂）。適用家庭聚會、露營、過年親戚、公司團建與朋友小聚。

## 使用者已確認的偏好、專案例外及原因
- 使用者明確授權本對話全自動完成設計、實作、驗證、`git`、`gh`、Pages 發布、投遞目錄佇列、收尾與自我封存。
- 本版標記為 **`v003 · Beta`**（Wave 3 底線修繕；前版 `v002` 依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕）：遊戲 UI 與 90 題雙語題庫完整支援 `zh-TW` / `en`，系統殼與 `tools/directory-names.json` 覆蓋 18 語系。
- 視覺嚴守 `TASTE.md`：棉紙米白＋厚磅卡紙＋森林綠＋黃銅琥珀＋朱紅斷裂印章，等寬不抖動數字，統一線條感 SVG 圖示。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js` / `game-data.js`：核心 4 畫面（設定、防偷看發牌、討論排序、依序揭牌與結算）＋說明／自訂題目／防偷看重看／PNG 分享卡 Dialog。
- `locales.js`：18 語系系統殼（含 `moreApps`）。
- `sw.js` / `site.js` / `download.js` / `versions.js` / `offline.html`：雙軌快取隔離、手動更新、固定單檔離線版與按需歷史版本。
- 本機儲存鍵前綴 `secret-scale.`（`language`、`config`、`custom`、`sound`），僅本機保存、零上傳。

## 單檔離線版產生與驗收、授權和素材來源
- 產生指令：`node tools/prepare-preview.mjs`（呼叫 `tools/offline.mjs` 重建 `offline.html`）。
- 圖示由 `tools/icons.mjs` 以純 Node zlib 產生（180/192/512 PNG）。
- 授權：`MIT License`（`LICENSE`），純文字署名 `by TaiOne`，素材明細見 `docs/RIGHTS.md`。

## 本次更新的通用偏好與範本同步狀態
- 基於 `webapp-kit/template` 建立（含 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 規則快照，2026-12-25）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 測試清單（`webapp-kit/catalog.local`）：已登記 `"secret-scale": "秘密刻度"`；`node tools/catalog.mjs --refresh` 已嘗試（本機 4417 清單服務未常駐或連線失敗時待重開服務刷新）。
- GitHub 公開目錄（`webApps`）：已採投遞箱模式排入佇列（`directory_queue` ID `25`、`version: v001`、`sha: 652c08864ebf694561f167f62f733ce6d4721350`、`url: https://peterkuo.github.io/secret-scale/`、`status: pending`），待 `webApps` 視窗 `flush` 批次合併同步。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- GitHub 儲存庫：`https://github.com/peterkuo/secret-scale`（公開、`main` 根目錄 GitHub Pages）
- 正式網址：`https://peterkuo.github.io/secret-scale/`
- 首次發布提交雜湊：`652c08864ebf694561f167f62f733ce6d4721350`（`ls-remote origin refs/heads/main` 一致）
- Pages 建置回報：`status: "built"`、`error: null`、`https_enforced: true`（`2026-12-25T09:54:14Z`，建置 ID `1503017203`）

## 如何查核線上版本與本機待發布內容
- 正式入口：`https://peterkuo.github.io/secret-scale/`、`version.js`（應為 `const RELEASE = 'v003';`）、`offline.html`。
- 註：因本機環境對 `peterkuo.github.io:443` 連線逾時（Node `fetch` 與 IPv4 `curl` 皆逾時 15s），線上 HTTP 實讀列為待使用者裝置／外部網路核驗；GitHub Pages API 已確認 `commit 652c08864ebf694561f167f62f733ce6d4721350` 建置成功。

## 統計、搜尋驗證及索引狀態
- GoatCounter 僅限正式站 `https://peterkuo.github.io/secret-scale/` 連線載入，固定路徑 `/secret-scale/`。
- Google Search Console 尚未設定（待後續視需求補入）。

## 已測項目與結果、實機待測項目
- **`v003` Wave 3 底線修繕（2026-12-27）**：
  - 4 處原生 `window.confirm()` 改為內嵌 `<dialog id="confirmDialog">`（置於 `#posterDialog` 之後，保留 `#helpDialog` 為首位 `<dialog>`，`game-data.js` 補齊雙語 `confirmTitle`/`confirmOk`/`confirmCancel`）。
  - 升版 `v003`、重建 `offline.html` 並封存 `history/v002.html`；`verify.mjs` 25/25 PASS、`stability-lint` 0 error（1 warn）、`stability-smoke` 8/8 PASS。
- **`v002` 依 `docs/REVIEW.md` 完成修繕摘要（2026-12-26）**：
  - **首屏 80/20 瘦身（R100）**：移除 `.hero-kicker` 與 `.ruler-graphic`、將 `#playerNamesGrid` 預設收折為 `#btnToggleNames`（點選展開）、將 `#btnShareSetup` 移出主行動列（保留於 `？`），使手機首屏主 CTA `#btnStartDeal` 一屏可見。
  - **結算海報修復與原生圖片分享**：`drawResultPoster()` 在超過 10 張牌（11–20 張雙卡模式）自動切換雙欄排版維持 ≥20px 人名字級與 ≥24px 數字字級、補齊 `maxWidth` 防溢位與英文不拆字 `wrapCanvasText()`；`#btnDownloadPoster` 優先呼叫 `navigator.share({ files })` 並退回 PNG 下載。
  - **演算法與流程防呆（R098 / R099）**：`evaluateRevealSequence()` 真正計算最長連續升序段 `maxStreak` 並對齊「最佳連勝」顯示；`#screen-reveal` 未翻牌前提供 `#btnBackToOrder`（「回到排序微調」）；`#btnClearCustom` 補確認防誤刪、`#btnResetAll` 獨立移至危險區；觸控裝置隱藏無效 `.drag-grip` 並更新 `#orderHintText`；討論頁補上捲動吸頂題目條 `#stickyTopicBar`；`#toast` 升級 `popover="manual"`（R098）；清除未使用的 `bustedSoFar` 與孤兒 `UI_TEXT` 鍵。
- `node --test tools/verify.mjs`：25/25 PASS（新增 `maxStreak` 中段恢復連勝測試與 R098/首屏瘦身結構檢查）。
- `node tools/stability-lint.mjs secret-scale`：0 error(s), 0 warn(s)。
- `node tools/stability-smoke.mjs secret-scale`：5/5 gates PASS。
- 實機待測：iOS Safari / Android Chrome 主畫面安裝、原生圖片分享（LINE 群組傳圖）、WebAudio 音量與震動回饋、外部網路開啟正式站確認 HTTP 200。

## 已知限制與下一步
- **CI Workflow 移除備註**：本機 `gh` OAuth Token 目前僅含 `gist, read:org, repo`（缺 `workflow` scope），故首次推送時移除 `.github/workflows/verify.yml`，改由本機完整驗證通過；日後授權 `workflow` scope 後可補回。
- 完整 18 語系題庫與遊戲介面文案將於未來轉正版補齊。
- 待 `webApps` 專屬視窗消化 `directory_queue`（ID `25`）並發布公開目錄。
