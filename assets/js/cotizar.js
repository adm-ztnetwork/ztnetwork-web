// Formulario de cotización (/adobe, /teamviewer).
// Envía a /api/cotizar (Odoo CRM + aviso a contacto@ztnetwork.cl).
// Si el servicio no responde, abre el correo del visitante como respaldo.
(function () {
  function mailto(form, brand) {
    var d = new FormData(form), body = "Solicitud de cotización " + brand + "\r\n\r\n";
    d.forEach(function (v, k) {
      if (v && k !== "website") body += k.charAt(0).toUpperCase() + k.slice(1) + ": " + v + "\r\n";
    });
    location.href = "mailto:contacto@ztnetwork.cl?subject=" +
      encodeURIComponent("Cotización " + brand + " – " + (d.get("empresa") || "")) +
      "&body=" + encodeURIComponent(body);
  }

  function status(form, cls, text) {
    var p = form.querySelector(".qf-st");
    p.className = "qf-st " + cls;
    p.textContent = text;
  }

  document.querySelectorAll("form.qf").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var brand = form.getAttribute("data-brand");
      var btn = form.querySelector("button[type=submit]");
      var d = new FormData(form), payload = { marca: brand, acepta: form.querySelector("[name=acepta]").checked };
      d.forEach(function (v, k) { if (k !== "acepta") payload[k] = v; });

      btn.disabled = true;
      btn.textContent = "Enviando…";
      fetch("/api/cotizar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
        .then(function (x) {
          if (x.r.ok && x.j.ok) {
            form.reset();
            btn.textContent = "Solicitud enviada ✓";
            status(form, "ok", "¡Gracias! Recibimos tu solicitud y te responderemos en 24 horas hábiles.");
          } else if (x.r.status === 400) {
            btn.disabled = false;
            btn.textContent = "Enviar solicitud de cotización";
            status(form, "err", "Revisa los datos del formulario: hay un campo incompleto o el correo no es válido.");
          } else {
            throw new Error("servicio");
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = "Enviar solicitud de cotización";
          status(form, "err", "No pudimos enviarla en este momento. Se abrirá tu correo con la solicitud lista para enviar a contacto@ztnetwork.cl.");
          setTimeout(function () { mailto(form, brand); }, 1200);
        });
    });
  });
})();
