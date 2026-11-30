# 最新更新

版本：v171.6.201（個人版）

## 搜尋索引修正

- 為正式 HTML 建立各自的標準網址，待辦期間、教材篩選、日期及登入參數不納入搜尋網址。
- 建置時產生正確的 robots.txt 與 sitemap.xml；sitemap 只列 10 個正式頁面，不含舊教材入口、查詢參數或 JSON。
- 詞庫清單、字典、離線頁面副本及版本 JSON 宣告 noindex，檔案仍可正常下載使用，未以 robots.txt 阻止 Google 讀取此標記。
- 保留 Cloudflare 的 .html 轉址及參數；不存在的網址回 404，避免首頁被當成遺失網址的成功回應。
- 原有安全標頭、登入、日期、篩選、資料保存及離線更新流程不變；發布檢查新增標準網址、sitemap、JSON 標記與 404 核對。

## 套用與後續

以 v171.6.200 為基礎合併必要覆蓋檔案，執行原有測試與建置，發布完整 dist 及 wrangler.jsonc 的設定。部署後執行 npm run check:search:live -- https://myself.liviayeh.dev/，再於 Search Console 提交 https://myself.liviayeh.dev/sitemap.xml。

重新導向的舊網址及技術 JSON 可合理維持未索引。Google 重新檢索後才會更新狀態，不保證立即新增索引。詳見 SEARCH_INDEXING.md。
