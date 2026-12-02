// Franja de avisos (lee /assets/data/avisos.json). Sin JS en línea por la CSP.
(function () {
  var box = document.getElementById("avisos");
  if (!box) return;
  var KEY = "zt-avisos-cerrados";
  function closed() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function today() {
    var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }

  fetch("/assets/data/avisos.json", { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(function (cfg) {
      var t = today(), hide = closed();
      var list = (cfg.avisos || []).filter(function (a) {
        return (!a.desde || a.desde <= t) && (!a.hasta || a.hasta >= t) && hide.indexOf(a.id) < 0;
      });
      if (!list.length) return;

      var inner = el("div", "wrap av-in");
      var slot = el("div", "av-slot");
      var dots = el("div", "av-dots");
      var x = el("button", "av-x", "×");
      x.type = "button"; x.setAttribute("aria-label", "Cerrar aviso");
      inner.appendChild(slot); if (list.length > 1) inner.appendChild(dots); inner.appendChild(x);
      box.appendChild(inner);

      var i = 0, timer = null;
      function show(n) {
        i = (n + list.length) % list.length;
        var a = list[i];
        box.className = "av av-" + a.tipo;
        slot.innerHTML = "";
        var link = el("a", "av-msg"); link.href = a.href;
        if (/^https?:/.test(a.href)) { link.target = "_blank"; link.rel = "noopener"; }
        link.appendChild(el("span", "av-tag", a.etiqueta));
        link.appendChild(el("span", "av-txt", a.texto));
        link.appendChild(el("span", "av-cta", a.cta + " →"));
        slot.appendChild(link);
        Array.prototype.forEach.call(dots.children, function (d, k) { d.className = "av-dot" + (k === i ? " on" : ""); });
      }
      list.forEach(function (a, k) {
        var d = el("button", "av-dot"); d.type = "button"; d.setAttribute("aria-label", "Aviso " + (k + 1));
        d.addEventListener("click", function () { show(k); restart(); });
        dots.appendChild(d);
      });
      function restart() {
        clearInterval(timer);
        if (list.length > 1) timer = setInterval(function () { show(i + 1); }, (cfg.rotacion_segundos || 7) * 1000);
      }
      box.addEventListener("mouseenter", function () { clearInterval(timer); });
      box.addEventListener("mouseleave", restart);
      x.addEventListener("click", function () {
        var h = closed(); h.push(list[i].id);
        try { localStorage.setItem(KEY, JSON.stringify(h)); } catch (e) {}
        list.splice(i, 1);
        if (!list.length) { box.hidden = true; clearInterval(timer); return; }
        if (dots.children[i]) dots.removeChild(dots.children[i]);
        show(i); restart();
      });
      show(0); restart(); box.hidden = false;
    })
    .catch(function () {});
})();
