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

  // Botón "Cotizar": deja elegido el producto en el formulario
  var sel = document.getElementById("ub-prod");
  document.querySelectorAll(".ub-q").forEach(function (b) {
    b.addEventListener("click", function () {
      if (sel) sel.value = b.getAttribute("data-sku");
    });
  });

  // Precios (v2): si el JSON trae precio_clp, se muestra en la tarjeta
  function clp(n) { return "$" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  var ST = { stock: "En stock", pedido: "A pedido", consultar: "Consultar stock" };
  fetch("/data/ubiquiti.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.productos) return;
      d.productos.forEach(function (p) {
        if (p.precio_clp == null) return;
        var el = document.querySelector('[data-price-for="' + p.sku + '"]');
        if (!el) return;
        el.classList.add("has");
        el.textContent = clp(p.precio_clp);
        var em = document.createElement("em");
        em.textContent = "IVA incl." + (p.stock && ST[p.stock] ? " · " + ST[p.stock] : "");
        el.appendChild(em);
      });
    })
    .catch(function () {});
})();
