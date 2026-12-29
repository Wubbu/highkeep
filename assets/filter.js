// The search box on /is-it-safe/. ?q=name fills it in.
const q = document.getElementById("q"), none = document.getElementById("none");
function filter() {
  const w = q.value.toLowerCase().trim();
  let any = false;
  document.querySelectorAll(".is-g").forEach(g => {
    let shown = 0;
    g.querySelectorAll("li").forEach(li => { li.hidden = !li.textContent.toLowerCase().includes(w); shown += !li.hidden; });
    g.hidden = !shown;
    any = any || shown > 0;
  });
  none.hidden = any;
}
q.value = new URLSearchParams(location.search).get("q") || "";
q.addEventListener("input", filter);
filter();
