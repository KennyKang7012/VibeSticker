# 開發過程 Prompt 紀錄 (Prompt Collection)

本專案由 Antigravity AI 與使用者協作完成，以下是推動開發的關鍵 Prompt 邏輯點：

## 1. 核心畫布與互動 (Initial UI & Canvas)
- **需求**：建立一個帶有 Fabric.js 的 Chrome 擴充功能，支援圖片上傳、點擊添加文字，並具有深色模式設計感。
- **關鍵點**：確保 Manifest V3 相容性，並採用 `IText` 實作可編輯文字。

## 2. 區域選取與清除優化 (ROI & Visual Blending)
- **需求**：我想要像畫圖一樣框出一段區域，按下按鈕就把那邊的文字清掉，並自動吸取附近的顏色填滿。
- **關鍵點**：實作自定義的拖曳 `fabric.Rect` 邏輯，並利用 `Shadow` 達成邊緣羽化 (Feathering) 效果。

## 3. 高清解析度與導航 (HD Export & Navigation)
- **需求**：匯出的圖片變得很模糊。且大圖縮放後手掌工具會跑不動，圖片會失蹤。
- **關鍵點**：
  - 核心變革：將 Canvas 內部寬高設為圖片原始解析度 (1:1)，而非螢幕顯示尺寸。
  - 實作 `viewportTransform` 座標轉換，確保平移縮放時的位移運算與原始解析度掛鉤。

## 4. 三位一體顏色與字型風格 (Color System & Fonts)
- **需求**：新打的字跟原本的貼圖太違和了。原本的有白邊框，且字型很圓。希望能同步採樣邊框色，並能選字型。
- **關鍵點**：
  - **三採樣邏輯**：分別對選區中心（Fill）、1/4 處（Stroke）、邊界外（Background）進行像素嗅探。
  - **Google Fonts 整合**：導入 Web Fonts 注入 HTML 並實作 `font-family` 動態切換與 Undo 復原棧。

## 5. 穩定性與持久化 (Persistence & Stabilizing)
- **需求**：一離開瀏覽器視窗工具就消失了。且功能有時候會崩潰。
- **關鍵點**：
  - **獨立標籤頁模式**：使用 `chrome.tabs.create` 將 Popup 轉為 Tab。
  - **防錯編碼**：對所有 DOM 元素建立引用檢查，避免因 UI 更新延遲導致的 Null 錯誤。

## 6. 品質修正與現代瀏覽器相容性 (Quality & Modern Browser Fixes)
- **需求**：圖標在 Chrome 管理頁面報錯，且控制台出現效能警告與文字底線錯誤。
- **關鍵點**：
  - **圖標標準化**：發現產出的圖片實質為 JPEG，使用 `sips` 強制轉回 PNG 並縮小至 16/48/128px 以符合 Manifest 規範。
  - **Canvas 深度優化**：在 `getContext('2d')` 加入 `willReadFrequently: true`，大幅提升頻繁像素讀取（吸色）的效能。
  - **庫程式碼修補 (Library Patching)**：修正 Fabric.js 原始碼中的拼寫錯誤 (`alphabetical` -> `alphabetic`)，消除 Chrome 的 Enum 驗證報錯。
