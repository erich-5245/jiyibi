# 記一筆

聊天式記帳網頁 App：打一句「午餐 120」就記好，可加到手機主畫面，離線也能用。
帳目只存在使用者自己的裝置，不會上傳。

網址：https://erich-5245.github.io/jiyibi/

- `jiyibi/`：App 本體，推到 `main` 會自動測試並上線
- `tests/`：`node --test tests/logic.test.js`

改了 App 的檔案時，把 `jiyibi/sw.js` 的 `CACHE` 版本號加一，手機才會更新。
