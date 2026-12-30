"use strict";
// After a click on Download: three short steps in a small window. On a Mac or tablet: how to get it onto a PC instead.
(() => {
  const T = {
    en: ["Highkeep is downloading", ["If your browser asks, choose *Keep*.", "Open *HighkeepSetup.exe*.", "If Windows shows a warning, click *More info*, then *Run anyway*."], "Done", "Is it safe?",
      "Highkeep is for Windows PCs", "Open highkeeplabs.com on your PC, or send yourself the link.", "Send it to my PC", "Download anyway"],
    de: ["Highkeep wird heruntergeladen", ["Fragt dein Browser nach, wähle *Beibehalten*.", "Öffne *HighkeepSetup.exe*.", "Zeigt Windows eine Warnung, klicke auf *Weitere Informationen*, dann auf *Trotzdem ausführen*."], "Fertig", "Ist das sicher?",
      "Highkeep ist für Windows-PCs", "Öffne highkeeplabs.com auf deinem PC oder schick dir den Link.", "An meinen PC senden", "Trotzdem herunterladen"],
    fr: ["Téléchargement de Highkeep", ["Si votre navigateur pose la question, choisissez *Conserver*.", "Ouvrez *HighkeepSetup.exe*.", "Si Windows affiche un avertissement, cliquez sur *Informations complémentaires*, puis *Exécuter quand même*."], "OK", "Est-ce sûr ?",
      "Highkeep est fait pour les PC Windows", "Ouvrez highkeeplabs.com sur votre PC, ou envoyez-vous le lien.", "L'envoyer à mon PC", "Télécharger quand même"],
    es: ["Highkeep se está descargando", ["Si tu navegador pregunta, elige *Conservar*.", "Abre *HighkeepSetup.exe*.", "Si Windows muestra un aviso, haz clic en *Más información* y luego en *Ejecutar de todas formas*."], "Listo", "¿Es seguro?",
      "Highkeep es para PC con Windows", "Abre highkeeplabs.com en tu PC o envíate el enlace.", "Enviarlo a mi PC", "Descargar igualmente"],
    it: ["Highkeep è in download", ["Se il browser lo chiede, scegli *Conserva*.", "Apri *HighkeepSetup.exe*.", "Se Windows mostra un avviso, fai clic su *Ulteriori informazioni*, poi su *Esegui comunque*."], "Fatto", "È sicuro?",
      "Highkeep è per PC Windows", "Apri highkeeplabs.com sul tuo PC o inviati il link.", "Invialo al mio PC", "Scarica comunque"],
    pt: ["O Highkeep está sendo baixado", ["Se o navegador perguntar, escolha *Manter*.", "Abra *HighkeepSetup.exe*.", "Se o Windows mostrar um aviso, clique em *Mais informações* e depois em *Executar assim mesmo*."], "Pronto", "É seguro?",
      "O Highkeep é para PCs com Windows", "Abra highkeeplabs.com no seu PC ou envie o link para você.", "Enviar para o meu PC", "Baixar mesmo assim"],
  };
  const t = T[(document.documentElement.lang || "en").slice(0, 2)] || T.en;
  const MAIL = "mailto:?subject=Highkeep&body=https%3A%2F%2Fhighkeeplabs.com";
  const CSS = `
    :host { all: initial; }
    dialog { width: min(440px, calc(100vw - 32px)); box-sizing: border-box; padding: 28px; border: 1px solid rgba(139,92,246,.45); border-radius: 18px;
      background: #15131c; color: #f5f4f9; font: 16px/1.5 "Segoe UI", system-ui, sans-serif; box-shadow: 0 30px 90px rgba(0,0,0,.6); }
    dialog::backdrop { background: rgba(6,4,12,.66); }
    h2 { margin: 0 0 18px; font-size: 22px; line-height: 1.2; }
    p { margin: 0 0 20px; color: #bebace; }
    ol { list-style: none; margin: 0 0 22px; padding: 0; display: grid; gap: 14px; }
    li { display: grid; grid-template-columns: 30px 1fr; gap: 12px; align-items: start; color: #d9d6e6; }
    li i { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; font: 700 15px/1 inherit; font-style: normal; color: #fff; background: #7c3aed; }
    li span { padding-top: 3px; }
    b { color: #fff; font-weight: 600; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
    a { color: #d8ccff; font-size: 14.5px; }
    .btn { font: 600 15.5px/1 "Segoe UI", system-ui, sans-serif; color: #fff; background: #7c3aed; border: 0; border-radius: 10px; padding: 13px 22px; cursor: pointer; text-decoration: none; }
    .btn:hover { background: #8b5cf6; }
    :focus-visible { outline: 2px solid #d946ef; outline-offset: 3px; }`;

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const rich = (text) => { const s = el("span"); text.split("*").forEach((x, i) => s.append(i % 2 ? el("b", "", x) : x)); return s; };
  let host;
  function open(windows, href) {
    if (host) host.remove();
    host = el("highkeep-get");
    const root = host.attachShadow({ mode: "open" });
    const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet];
    const d = el("dialog"), title = el("h2", "", windows ? t[0] : t[4]), row = el("div", "row");
    title.id = "t"; d.setAttribute("aria-labelledby", "t"); d.append(title);
    if (windows) {
      const ol = el("ol");
      t[1].forEach((x, i) => { const li = el("li"); li.append(el("i", "", String(i + 1)), rich(x)); ol.append(li); });
      const safe = el("a", "", t[3]), ok = el("button", "btn", t[2]);
      safe.href = "/guides/is-highkeep-safe/"; safe.target = "_blank"; ok.onclick = () => d.close();
      row.append(safe, ok); d.append(ol, row);
    } else {
      const any = el("a", "", t[7]), send = el("a", "btn", t[6]);
      any.href = href; send.href = MAIL;
      row.append(any, send); d.append(el("p", "", t[5]), row);
    }
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });            // a click beside it closes it
    d.addEventListener("close", () => host.remove());
    root.append(d); document.body.append(host); d.showModal();
    (root.querySelector(".btn")).focus({ focusVisible: false });
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href$="/HighkeepSetup.exe"]');
    if (!a || e.defaultPrevented || !window.HTMLDialogElement) return;
    const windows = /Win/.test(navigator.platform || "") || /Windows/.test(navigator.userAgent);
    if (!windows) e.preventDefault();
    try { open(windows, a.href); } catch { if (!windows) location.href = a.href; }
  });
})();
