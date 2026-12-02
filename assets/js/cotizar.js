// Formulario de cotización (/adobe, /teamviewer, /microsoft).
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


  // RUT chileno: formato automático (12.345.678-5) y validación del dígito verificador (módulo 11).
  function rutClean(v) { return String(v || "").replace(/[^0-9kK]/g, "").toUpperCase(); }
  function rutDv(num) {
    var sum = 0, mul = 2;
    for (var i = num.length - 1; i >= 0; i--) { sum += +num[i] * mul; mul = mul === 7 ? 2 : mul + 1; }
    var r = 11 - (sum % 11);
    return r === 11 ? "0" : r === 10 ? "K" : String(r);
  }
  function rutFormat(v) {
    var c = rutClean(v);
    if (c.length < 2) return c;
    var num = c.slice(0, -1).replace(/^0+/, ""), dv = c.slice(-1);
    return num.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + dv;
  }
  function rutValid(v) {
    var c = rutClean(v);
    if (c.length < 8 || c.length > 9) return false;
    var num = c.slice(0, -1);
    return /^\d+$/.test(num) && rutDv(num) === c.slice(-1);
  }
  function rutCheck(input, show) {
    var ok = rutValid(input.value);
    input.setCustomValidity(ok ? "" : "RUT inválido. Revisa el número y el dígito verificador (ej.: 76.123.456-0).");
    input.classList.toggle("qf-bad", !ok && show && input.value !== "");
    var msg = input.parentNode.querySelector(".qf-hint");
    if (msg) msg.textContent = (!ok && show && input.value) ? "RUT inválido: revisa el dígito verificador." : "";
    return ok;
  }
  function rutSetup(form) {
    var input = form.querySelector("[name=rut]");
    if (!input) return;
    input.setAttribute("inputmode", "text");
    input.setAttribute("maxlength", "12");
    input.setAttribute("autocomplete", "off");
    var hint = document.createElement("span");
    hint.className = "qf-hint"; hint.setAttribute("aria-live", "polite");
    input.parentNode.appendChild(hint);
    input.addEventListener("input", function () {
      var end = input.selectionEnd === input.value.length;
      input.value = rutFormat(input.value);
      if (end) input.setSelectionRange(input.value.length, input.value.length);
      rutCheck(input, input.classList.contains("qf-bad"));
    });
    input.addEventListener("blur", function () { rutCheck(input, true); });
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
    rutSetup(form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var rutIn = form.querySelector("[name=rut]");
      if (rutIn) { rutIn.value = rutFormat(rutIn.value); if (!rutCheck(rutIn, true)) { rutIn.reportValidity(); rutIn.focus(); return; } }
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
