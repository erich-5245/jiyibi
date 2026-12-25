# 記一筆

聊天式記帳網頁 App：打一句「午餐 120」就記好，可加到手機主畫面，離線也能用。
帳目只存在使用者自己的裝置，不會上傳。

網址：https://erich-5245.github.io/jiyibi/
試用版：https://erich-5245.github.io/jiyibi/preview/（`feature/v2-ios` 分支，帳本和正式版分開）

- `jiyibi/`：App 本體，推到 `main` 會自動測試並上線
- `tests/`：`node --test tests/logic.test.js`

改了 App 的檔案時，把 `jiyibi/sw.js` 的 `VERSION` 加一，手機才會更新。

`calendar.html` 是「加到行事曆」在 Safari 開的小頁面，訂閱資料放在網址 `#` 後面，不會傳到網站。
`cal-sw.js` 負責在手機裡把行事曆檔用正常網址（`ics/…`）交給 Safari，因為 iPhone 的 Safari 不讓網頁直接打開 `data:` 網址。
