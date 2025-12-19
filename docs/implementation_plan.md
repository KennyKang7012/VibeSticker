# Fabric.js 圖片/文字編輯器 Chrome 擴充功能

此專案旨在建立一個 Chrome 擴充功能，允許使用者上傳圖片、使用 Fabric.js 新增樣式文字並下載結果。UI 將採用現代深色主題與圓角設計。

## 提議的變更

### 擴充功能中繼資料
#### [NEW] [manifest.json](file:///Users/kennykang/Desktop/VibeProj/Anti/Chrome_Extention_Color_Picker/manifest.json)
- Manifest V3 設定。
- 定義 popup 頁面。

### 使用者介面
#### [MODIFY] [popup.html](file:///Users/kennykang/Desktop/VibeProj/Anti/Chrome_Extention_Color_Picker/popup.html)
- **字型選單**：在「顏色與樣式」分組中加入 `<select>` 元素，預設包含幾個適合插畫的字型。
- **復原按鈕**：在編輯區域或底部加入「↩ 復原上一步」按鈕。

#### [MODIFY] [style.css](file:///Users/kennykang/Desktop/VibeProj/Anti/Chrome_Extention_Color_Picker/style.css)
- 導入 Google Fonts (如 ZCOOL KuaiLe 或 Noto Sans TC) 以提供更多選擇。
- 調整 UI 佈局以容納新控制項。

### 邏輯
#### [MODIFY] [popup.js](file:///Users/kennykang/Desktop/VibeProj/Anti/Chrome_Extention_Color_Picker/popup.js)
- **歷史紀錄系統 (Undo)**：實作一個簡單的 `historyStack`，在每次「清除內容」或「應用文字」後存儲畫布狀態。
- **動態字型應用**：監聽字型選單變化，即時更新選取文字的 `fontFamily`。
- **字型風格預判**：在採樣時，根據選區高寬比或邊框特徵，嘗試給出字型大小與權重的建議。
- **效能優化 (Perf)**：在 Canvas 採樣時開啟 `willReadFrequently: true` 以消除瀏覽器警告。
- **庫相容性修正**：修正 Fabric.js 內部的 `alphabetical` 拼寫錯誤，解決 Chrome 報錯問題。

## 驗證流程

### 手動驗證
1. **上傳圖片**：確認圖片正常載入。
2. **拖曳選框**：在圖片上拖曳滑鼠，確認出現黃色/半透明選框。
3. **清除文字**：點擊「清除文字」，確認選框區域被填滿（遮蓋原文字）。
4. **應用新文字**：輸入文字並點擊應用，確認文字出現在選框位置。
5. **最終匯出**：確認 PNG 下載結果符合編輯預期。
