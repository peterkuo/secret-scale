# secret-scale 專案規則

此為獨立的 GitHub Pages Web App（`C:\projects\webApp\secret-scale`）。先讀 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文（台灣）溝通。

## 本專案特有規格與例外

- **Beta 發表標記**：本版為 `v001 · Beta`（`version.js` 維持標準 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta by TaiOne`）。
- **語言範圍（Beta）**：完整遊戲介面與 90 題雙語題庫支援 `zh-TW` 與 `en`；系統殼（說明、語言、更新、離線下載、歷史版本、署名、`moreApps`）與 `tools/directory-names.json` 覆蓋完整 18 語系。其他 16 語系在遊戲區自動回退至英文。
- **儲存隔離規範**：`app.js` 僅直接呼叫 `localStorage.getItem` / `setItem` / `removeItem`（前綴 `secret-scale.`），以相容 `tools/history.mjs` 的離線歷史版自動隔離規則。
- **視覺品味**：嚴守 `TASTE.md`（實體游標刻度儀器質感、棉紙米白＋森林綠＋黃銅琥珀＋朱紅斷裂印章、等寬不抖動數字、線條感 SVG 圖示、禁用廉價 emoji 當主介面圖示）。

## 常用指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
