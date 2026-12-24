// 新版不使用這個檔案。只有「舊版的離線程式把舊網頁套在新網址上」時才會載入：
// 更新離線程式後重新整理，就會換成正確的新版。
(function () {
  if (!('serviceWorker' in navigator)) return;
  let done = false;
  const go = () => { if (!done) { done = true; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', go);
  navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.update()))).catch(() => {});
})();
