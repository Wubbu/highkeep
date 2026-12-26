"use strict";
(() => {
  // the code is behind the # in the link, so it's never sent to the website
  const m = decodeURIComponent(location.hash.slice(1)).toUpperCase().match(/^([0-9A-Z]{5})-?([0-9A-Z]{5})$/);
  if (!m) return;
  const code = m[1] + "-" + m[2], box = document.getElementById("invCode"), b = document.getElementById("invCopy");
  document.getElementById("invText").textContent = code;
  box.hidden = false;
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(code); b.textContent = "Copied"; } catch { getSelection().selectAllChildren(document.getElementById("invText")); }
    setTimeout(() => { b.textContent = "Copy"; }, 1600);
  });
})();
