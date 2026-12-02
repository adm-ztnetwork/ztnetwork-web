// Formulario de cotización (/adobe, /teamviewer).
// Envía la solicitud por Web3Forms a contacto@ztnetwork.cl.
// Si no hay access key o el servicio falla, abre el correo del visitante como respaldo.
(function () {
  var LABELS = { empresa: "Empresa", rut: "RUT", nombre: "Nombre y cargo", correo: "Correo",
    producto: "Producto", cantidad: "Cantidad", tipo: "Tipo", msg: "Comentario" };

  function fields(form) {
    var d = new FormData(form), out = {};
    Object.keys(LABELS).forEach(function (k) { var v = d.get(k); if (v) out[k] = String(v).trim(); });
    return out;
  }

  function mailto(form, brand) {
    var f = fields(form), body = "Solicitud de cotización " + brand + "\r\n\r\n";
    Object.keys(f).forEach(function (k) { body += LABELS[k] + ": " + f[k] + "\r\n"; });
    location.href = "mailto:contacto@ztnetwork.cl?subject=" +
      encodeURIComponent("Cotización " + brand + " – " + (f.empresa || "")) +
      "&body=" + encodeURIComponent(body);
  }

  function status(form, cls, text) {
    var p = form.querySelector(".qf-st");
    p.className = "qf-st " + cls;
    p.textContent = text;
  }

  function fallback(form, brand, btn) {
    btn.disabled = false;
    btn.textContent = "Enviar solicitud de cotización";
    status(form, "err", "No pudimos enviarla en este momento. Se abrirá tu correo con la solicitud lista para enviar a contacto@ztnetwork.cl.");
    setTimeout(function () { mailto(form, brand); }, 1200);
  }

  document.querySelectorAll("form.qf").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var brand = form.getAttribute("data-brand");
      var key = form.getAttribute("data-key");
      var btn = form.querySelector("button[type=submit]");
      if (form.querySelector("[name=botcheck]").checked) return; // robot

      if (!key) { mailto(form, brand); return; }

      var f = fields(form), payload = {
        access_key: key,
        subject: "Web · " + brand + " — " + (f.empresa || ""),
        from_name: "Sitio ztnetwork.cl",
        replyto: f.correo,
        botcheck: false,
        "Marca": brand
      };
      Object.keys(f).forEach(function (k) { payload[LABELS[k]] = f[k]; });
      payload["Consentimiento"] = "Aceptó la política de privacidad y compartir datos con fabricante/distribuidor para cotizar";

      btn.disabled = true;
      btn.textContent = "Enviando…";
      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.success) throw new Error("web3forms");
          form.reset();
          btn.textContent = "Solicitud enviada ✓";
          status(form, "ok", "¡Gracias! Recibimos tu solicitud y te responderemos en 24 horas hábiles.");
        })
        .catch(function () { fallback(form, brand, btn); });
    });
  });
})();
