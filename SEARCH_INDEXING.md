# 搜尋索引維護（個人版 v171.6.201）

正式網址：https://myself.liviayeh.dev/

## 這次修正

2026-11-30 核對 Google Search Console 後，確認 6 個帶 .html 的舊網址會正常轉到可用頁面；待辦篩選網址沒有宣告標準網址；另一筆未索引資料是公開版的 vocabulary-reference-manifest.json。兩站的 robots.txt 與 sitemap.xml 當時都回傳首頁 HTML，並非正確的文字或 XML。

本版在建置時寫入固定正式來源的標準網址，與執行中的日期、帳號及查詢參數分開。每個主要頁面有自己的標準網址；舊教材入口對應教材進度。原本的法律說明及中英文切換保留。只有 10 個正式網址列入 sitemap，不虛構 lastmod。

技術 JSON 使用 X-Robots-Tag: noindex；robots.txt 仍允許 Google 抓取，讓搜尋引擎能讀到不索引標記。使用者查字、離線準備與版本檢查仍可讀取同一份 JSON，不會刪除詞庫或紀錄。

Cloudflare 的 html_handling 保留 auto-trailing-slash，.html 舊連結仍轉向去副檔名的網址，並保留日期及篩選參數。此站是多個實際 HTML 頁面，遺失檔案改用 404-page，避免不存在的網址回傳 200 首頁。

## 發布後操作

1. 發布完整建置結果與本版 wrangler.jsonc，使用原有 Cloudflare 部署流程；單獨上傳 HTML 不會套用完整設定。
2. 執行 `npm run check:app` 核對建置，再執行 `npm run check:search:live -- https://myself.liviayeh.dev/` 核對正式主機。後者只讀取公開頁面，確認正確 MIME、標準網址、轉址參數、JSON noindex 與真實 404，不讀取帳號紀錄。
3. 在 Google Search Console 的網域資源 liviayeh.dev 開啟 Sitemap，提交 `https://myself.liviayeh.dev/sitemap.xml`。
4. 用網址檢查工具檢查 `https://myself.liviayeh.dev/todo`，測試線上網址後，可對這個標準網址要求建立索引。不要要求 Google 為每個教材、日期或期間參數頁分別建立索引。
5. Google 抓到新版後再檢查重複頁分類；6 個正常轉址及技術 JSON 不必強求變成已索引。這次不會讓報表的灰色數字立即歸零，Google 也不保證每頁都建立索引。

此變更不改 Google 登入回傳設定、Supabase 專案、資料庫或 Edge Function。帳號紀錄、日期與篩選 URL 保留。原生 App 的打包模式不加入網站 sitemap 或正式網站 canonical；404 頁不屬於離線 App 的正式入口。

## 來源

- [Google：合併重複網址與指定標準網址](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Google：robots 與 X-Robots-Tag](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag)
- [Google：網頁索引報表](https://support.google.com/webmasters/answer/7440203?hl=zh-Hant)
- [Cloudflare：靜態多頁與 404](https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/)
