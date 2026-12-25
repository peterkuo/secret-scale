# secret-scale 專案交接

## 目標與使用情境
**秘密刻度（Secret Scale）** 是一款一機傳玩、100% 離線、零酒精、跨世代的多人合作吹牛排座位派對 Web App（ITO 靈魂）。適用家庭聚會、露營、過年親戚、公司團建與朋友小聚。

## 使用者已確認的偏好、專案例外及原因
- 使用者明確授權本對話全自動完成設計、實作、驗證、`git`、`gh`、Pages 發布、投遞目錄佇列、收尾與自我封存。
- 本版標記為 **`v001 · Beta`**：遊戲 UI 與 90 題雙語題庫完整支援 `zh-TW` / `en`，系統殼與 `tools/directory-names.json` 覆蓋 18 語系。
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
- 待完成發布與投遞後回填。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預計：`https://github.com/peterkuo/secret-scale`（公開、`main` 根目錄 GitHub Pages）
- 預計正式網址：`https://peterkuo.github.io/secret-scale/`

## 如何查核線上版本與本機待發布內容
- 施工驗證中，待上線後補填提交雜湊與 Pages 驗證結果。

## 統計、搜尋驗證及索引狀態
- GoatCounter 僅限正式站 `https://peterkuo.github.io/secret-scale/` 連線載入，固定路徑 `/secret-scale/`。

## 已測項目與結果、實機待測項目
- 待跑 `tools/verify.mjs`、`stability-lint.mjs`、`stability-smoke.mjs` 與產品流程無頭測試。
- 實機待測：iOS Safari / Android Chrome 主畫面安裝與實機觸控拖曳手感。

## 已知限制與下一步
- 完整 18 語系題庫與遊戲介面文案將於未來轉正版補齊。
