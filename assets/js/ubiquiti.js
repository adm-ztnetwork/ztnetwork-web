// /ubiquiti: filtro por categoría, "Cotizar" preselecciona el producto en el formulario
// y, desde la versión 2, muestra precio y stock leídos de /data/ubiquiti.json.
(function () {
  // Altura real del encabezado (cambia en móvil) para la barra de filtros fija
  var tb = document.querySelector(".tb");
  function tbh() { if (tb) document.documentElement.style.setProperty("--tbh", tb.offsetHeight + "px"); }
  tbh(); window.addEventListener("resize", tbh);

  // Filtro por categoría
  var chips = document.querySelectorAll(".ub-chip");
  var secs = document.querySelectorAll(".ub-sec");
  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      var f = c.getAttribute("data-f");
      chips.forEach(function (x) { x.classList.toggle("on", x === c); });
      secs.forEach(function (s) { s.classList.toggle("ub-hide", f !== "all" && s.getAttribute("data-cat") !== f); });
      var first = f === "all" ? secs[0] : document.getElementById(f);
      if (first) first.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // Galería del detalle: miniaturas y visor ampliado
  var gal = document.getElementById("ub-gal"), lb = document.getElementById("ub-lb");
  if (gal) {
    var main = gal.querySelector(".ub-main img");
    gal.querySelectorAll(".ub-th").forEach(function (t) {
      t.addEventListener("click", function () {
        gal.querySelectorAll(".ub-th").forEach(function (x) { x.classList.toggle("on", x === t); });
        main.src = t.getAttribute("data-src");
      });
    });
    if (lb) {
      var lbi = lb.querySelector("img");
      gal.querySelector(".ub-main").addEventListener("click", function () { lbi.src = main.src; lb.hidden = false; });
      lb.addEventListener("click", function (ev) { if (ev.target !== lbi) lb.hidden = true; });
      document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") lb.hidden = true; });
    }
  }

  // Precios (v2): si el JSON trae precio_clp, se muestra en la tarjeta
  function clp(n) { return "$" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  var ST = { stock: "En stock", pedido: "A pedido", consultar: "Consultar stock" };
  fetch("/data/ubiquiti.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.productos) return;
      d.productos.forEach(function (p) {
        if (p.precio_clp == null) return;
        document.querySelectorAll('[data-price-for="' + p.sku + '"]').forEach(function (el) {
          el.classList.add("has");
          el.textContent = clp(p.precio_clp);
          var em = document.createElement("em");
          em.textContent = "IVA incl." + (p.stock && ST[p.stock] ? " · " + ST[p.stock] : "");
          el.appendChild(em);
        });
      });
    })
    .catch(function () {});
})();
