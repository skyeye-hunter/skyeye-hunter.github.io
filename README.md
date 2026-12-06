# 天眼獵手 Web V0.1.1｜Desktop V0.2.9 Rev1 核心移植

離線研究用 PWA。Windows Go 原版五路、牌路策略、自訂序列/局部圖形/整盤、13 種籌碼結算及金額顯示透過 WebAssembly 共用。瀏覽器 UI 按原版重建，未宣稱像素完全一致。無真實金錢或平台連線。

部署：本目錄全部檔案置於 skyeye-hunter/skyeye-hunter.github.io 的 main 根目錄。請一次提交，避免舊新版資源混合。已啟用 Pages 即可建置。不要將 ZIP 本身放到網站根目錄。

資料：瀏覽器 localStorage；可匯入 Windows settings.json、session.json，亦可匯出 Web 備份。初次從 V0.1.0 遷移時保留舊牌局、皮膚、封存牌靴，改採 Windows 預設策略及籌碼設定，原 V0.1.0 本機資料仍保留。資料不會上傳 GitHub。

驗證：原始 Go 測試 90 通過、WebAssembly 23 項斷言、模擬 DOM 28 項操作斷言。JS 語法通過。實際 Chromium 被環境管理設定阻止存取本機網址，未完成瀏覽器排版、Service Worker 離線與 iOS/Android 實機驗收。
