// Cloudflare Pages Function: POST /api/cotizar
// Recibe el formulario de cotización de /adobe y /teamviewer y:
//   1) crea una oportunidad en el CRM de Odoo (ops.ztnetwork.cl)
//   2) envía un aviso por correo a contacto@ztnetwork.cl vía la API de Zoho Mail
// Basta con que uno de los dos funcione para responder OK; si ambos fallan,
// el navegador abre el correo del visitante como respaldo (mailto).
//
// Variables de entorno (Cloudflare Pages > Settings > Variables and Secrets):
//   ODOO_URL            https://ops.ztnetwork.cl
//   ODOO_DB             ztnetwork
//   ODOO_API_KEY        (secreto) API key del usuario de Odoo "Formulario Web"
//   ODOO_USER_ID        5   (vendedor asignado: Roberto)
//   ODOO_TEAM_ID        1   (equipo Ventas)
//   ODOO_TAG_ID         19  (etiqueta "Canal: Formulario web")
//   ZOHO_DC             com (dominio de Zoho: com, eu, in...)
//   ZOHO_CLIENT_ID      (secreto)
//   ZOHO_CLIENT_SECRET  (secreto)
//   ZOHO_REFRESH_TOKEN  (secreto) scope ZohoMail.messages.CREATE
//   ZOHO_ACCOUNT_ID     id de la cuenta Zoho que envía el aviso
//   ZOHO_FROM           correo de esa cuenta (ej. roberto@ztnetwork.cl)
//   NOTIFY_TO           contacto@ztnetwork.cl

const BRANDS = ["Adobe", "TeamViewer"];
const FIELDS = {
  empresa: 120, rut: 20, nombre: 120, correo: 120,
  producto: 80, cantidad: 30, tipo: 30, msg: 2000,
};
const LABELS = {
  empresa: "Empresa", rut: "RUT", nombre: "Nombre y cargo", correo: "Correo",
  producto: "Producto", cantidad: "Cantidad", tipo: "Tipo", msg: "Comentario",
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function onRequestPost({ request, env }) {
  // Solo aceptar envíos desde nuestro propio sitio
  const origin = request.headers.get("origin") || "";
  if (origin && !/^https:\/\/([a-z0-9-]+\.)?(ztnetwork\.cl|ztnetwork\.pages\.dev)$/.test(origin)) {
    return json({ ok: false, error: "origen" }, 403);
  }

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, error: "formato" }, 400);
  }

  // Trampa para robots: campo oculto que una persona nunca llena
  if (data.website) return json({ ok: true });

  const brand = BRANDS.includes(data.marca) ? data.marca : null;
  if (!brand) return json({ ok: false, error: "marca" }, 400);
  if (data.acepta !== true) return json({ ok: false, error: "consentimiento" }, 400);

  const f = {};
  for (const [k, max] of Object.entries(FIELDS)) {
    f[k] = String(data[k] ?? "").trim().slice(0, max);
  }
  for (const k of ["empresa", "rut", "nombre", "correo"]) {
    if (!f[k]) return json({ ok: false, error: "faltan datos" }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.correo)) {
    return json({ ok: false, error: "correo" }, 400);
  }

  const title = `Web · ${brand} — ${f.empresa}`;
  const rows = Object.keys(FIELDS)
    .filter((k) => f[k])
    .map((k) => `<tr><td style="padding:4px 12px 4px 0;color:#555"><b>${LABELS[k]}</b></td><td style="padding:4px 0">${esc(f[k]).replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  const when = new Date().toLocaleString("es-CL", { timeZone: "America/Santiago" });
  const html = `<p>Nueva solicitud de cotización <b>${brand}</b> desde el sitio web (${esc(when)}).</p>
<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">${rows}</table>
<p style="color:#777;font-size:12px">El visitante aceptó la política de privacidad y que sus datos se compartan con el fabricante y su distribuidor autorizado para cotizar.</p>`;

  const [odoo, mail] = await Promise.allSettled([
    createLead(env, title, f, html),
    sendMail(env, title, html),
  ]);

  const okOdoo = odoo.status === "fulfilled";
  const okMail = mail.status === "fulfilled";
  if (!okOdoo) console.error("odoo", odoo.reason?.message || odoo.reason);
  if (!okMail) console.error("zoho", mail.reason?.message || mail.reason);

  if (okOdoo || okMail) return json({ ok: true });
  return json({ ok: false, error: "servicio" }, 502);
}

export function onRequest() {
  return json({ ok: false, error: "método" }, 405);
}

async function createLead(env, title, f, html) {
  if (!env.ODOO_URL || !env.ODOO_API_KEY) throw new Error("Odoo sin configurar");
  const vals = {
    name: title,
    type: "opportunity",
    partner_name: f.empresa,
    contact_name: f.nombre,
    email_from: f.correo,
    description: html,
    user_id: Number(env.ODOO_USER_ID || 5),
    team_id: Number(env.ODOO_TEAM_ID || 1),
    tag_ids: [[4, Number(env.ODOO_TAG_ID || 19)]],
  };
  const r = await fetch(`${env.ODOO_URL.replace(/\/$/, "")}/json/2/crm.lead/create`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `bearer ${env.ODOO_API_KEY}`,
      "x-odoo-database": env.ODOO_DB || "ztnetwork",
    },
    body: JSON.stringify({ vals_list: [vals] }),
  });
  if (!r.ok) throw new Error(`Odoo HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

async function sendMail(env, title, html) {
  if (!env.ZOHO_REFRESH_TOKEN || !env.ZOHO_ACCOUNT_ID) throw new Error("Zoho sin configurar");
  const dc = env.ZOHO_DC || "com";
  const tk = await fetch(`https://accounts.zoho.${dc}/oauth/v2/token`, {
    method: "POST",
    body: new URLSearchParams({
      refresh_token: env.ZOHO_REFRESH_TOKEN,
      client_id: env.ZOHO_CLIENT_ID,
      client_secret: env.ZOHO_CLIENT_SECRET,
      grant_type: "refresh_token",
    }),
  }).then((r) => r.json());
  if (!tk.access_token) throw new Error(`Zoho token: ${JSON.stringify(tk).slice(0, 200)}`);

  const r = await fetch(`https://mail.zoho.${dc}/api/accounts/${env.ZOHO_ACCOUNT_ID}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Zoho-oauthtoken ${tk.access_token}` },
    body: JSON.stringify({
      fromAddress: env.ZOHO_FROM,
      toAddress: env.NOTIFY_TO || "contacto@ztnetwork.cl",
      subject: title,
      content: html,
      mailFormat: "html",
    }),
  });
  if (!r.ok) throw new Error(`Zoho HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return true;
}
