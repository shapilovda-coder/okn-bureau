import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = resolve(process.env.PUBLIC_DIR || process.cwd());
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "144216447";
const TELEGRAM_BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || "dmitry_helper_bot";
const MAX_BODY_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 5;

const CONTENT_SECURITY_POLICY_REPORT_ONLY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://mc.yandex.ru https://yastatic.net https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: https://mc.yandex.ru https://*.mc.yandex.ru https://www.google-analytics.com https://*.google-analytics.com",
  "media-src 'self'",
  "connect-src 'self' https://mc.yandex.ru https://*.mc.yandex.ru https://yandex.ru https://*.yandex.ru https://www.google-analytics.com https://*.google-analytics.com https://stats.g.doubleclick.net",
  "frame-src 'self' https://mc.yandex.ru https://yandex.ru",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy-Report-Only": CONTENT_SECURITY_POLICY_REPORT_ONLY,
};

const routeMap = new Map([
  ["/", "index.html"],
  ["/blog", "blog-static.html"],
  ["/blog/vyveska-na-obekte-kulturnogo-naslediya", "blog-vyveska-na-okn.html"],
  ["/blog/zamena-okon-v-obekte-kulturnogo-naslediya", "blog-zamena-okon-okn.html"],
  ["/blog/vhodnaya-gruppa-v-obekte-kulturnogo-naslediya", "blog-vhodnaya-gruppa-okn.html"],
  ["/blog/kondicioner-v-dome-pamyatnike-predpisanie", "blog-kondicioner-predpisanie-okn.html"],
  ["/blog/pereplanirovka-kvartiry-v-okn", "blog-pereplanirovka-kvartiry-okn.html"],
  ["/blog/obespechenie-sohrannosti-okn-pri-provedenii-rabot", "blog-obespechenie-sohrannosti-okn.html"],
  ["/blog/redevelopment-okn", "blog-redevelopment-okn.html"],
  ["/blog/pokupka-obekta-kulturnogo-naslediya", "blog-pokupka-okn.html"],
  ["/blog/zony-ohrany-i-zashchitnye-zony-okn", "blog-zony-ohrany-okn.html"],
  ["/blog/mozhno-li-stroit-v-zashchitnoy-zone-okn", "blog-stroitelstvo-zashchitnaya-zona-okn.html"],
  ["/blog/okn-v-proektah-krt", "blog-okn-krt.html"],
  ["/blog/arendator-obekta-kulturnogo-naslediya", "blog-arendator-okn.html"],
  ["/blog/sobstvennik-obekta-kulturnogo-naslediya-chto-delat", "blog-sobstvennik-okn.html"],
  ["/blog/federalnyy-zakon-180-fz-okn-2027", "blog-180-fz-okn-2027.html"],
  ["/blog/investicii-v-obekty-kulturnogo-naslediya-kak-klass-aktivov", "blog-investicii-okn.html"],
  ["/blog/predpisaniya-i-shtrafy-po-okn-chto-delat-sobstvenniku", "blog-predpisaniya-okn.html"],
  ["/blog/predmet-ohrany-okn", "blog-predmet-ohrany-okn.html"],
  ["/blog/akt-tehnicheskogo-sostoyaniya-okn", "blog-akt-tehsostoyaniya-okn.html"],
  ["/blog/remont-v-obekte-kulturnogo-naslediya", "blog-remont-okn.html"],
  ["/blog/istoriko-kulturnaya-ekspertiza-okn-kogda-nuzhna-gike", "blog-gike-okn.html"],
  ["/blog/zadanie-na-provedenie-rabot-po-sohraneniyu-okn", "blog-zadanie-na-raboty-okn.html"],
  ["/blog/remont-i-restavratsiya-fasada-okn", "blog-fasad-okn.html"],
  ["/cases", "cases-static.html"],
  ["/proverka-okn-pered-pokupkoy", "service-proverka-pered-pokupkoy.html"],
  ["/cases/osokn-demontazh-uzkoe", "case-osokn-uzkoe.html"],
  ["/cases/osokn-seti-suvorovskaya", "case-osokn-suvorovskaya.html"],
  ["/cases/osokn-letnee-kafe-depo", "case-osokn-depo.html"],
  ["/contacts", "contacts-static.html"],
  ["/pereplanirovka-okn", "service-pereplanirovka.html"],
  ["/razdel-obespecheniya-sohrannosti-okn", "service-sohrannost.html"],
  ["/proekt-restavratsii-okn", "service-restavratsiya.html"],
  ["/proekt-prisposobleniya-okn", "service-prisposoblenie.html"],
  ["/soglasovanie-mosgornasledie", "service-soglasovanie.html"],
  ["/ohrannoe-obyazatelstvo-okn", "service-ohrannoe.html"],
  ["/kapitalnyy-remont-okn", "service-kapremont.html"],
  ["/remont-okn", "service-remont.html"],
  ["/remont-fasada-okn", "service-remont-fasada.html"],
  ["/rekonstruktsiya-obekta-kulturnogo-naslediya", "service-rekonstruktsiya.html"],
  ["/obsledovanie-obektov-kulturnogo-naslediya", "service-obsledovanie.html"],
  ["/tehnicheskoe-obsledovanie-zdaniy", "service-technical-survey.html"],
  ["/tehnicheskoe-zaklyuchenie", "service-technical-conclusion.html"],
  ["/lazernoe-skanirovanie-zdaniy", "service-laser-scanning.html"],
  ["/istoriko-kulturnaya-ekspertiza-okn", "service-gike.html"],
  ["/razreshenie-na-provedenie-rabot-po-sohraneniyu-okn", "service-razreshenie-dkn.html"],
  ["/o-kompanii", "about-static.html"]
]);

const canonicalByFile = new Map([...routeMap].map(([route, file]) => [`/${file}`, route]));

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

const rateStore = new Map();
function sendJson(res, status, payload) {
  res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload));
}
function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}
function isRateLimited(ip) {
  const now = Date.now();
  const hits = (rateStore.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
  hits.push(now);
  rateStore.set(ip, hits);
  return hits.length > RATE_LIMIT;
}
function sanitize(value, maxLength = 1000) { return String(value || "").replace(/[<>]/g, "").trim().slice(0, maxLength); }
function validateLead(data) {
  const name = sanitize(data.name, 120);
  const phone = sanitize(data.phone, 80);
  const service = sanitize(data.service, 160);
  const description = sanitize(data.description, 1200);
  const websiteUrl = sanitize(data.website_url, 200);
  if (websiteUrl) return { ok: false, bot: true };
  if (!name) return { ok: false, error: "Укажите имя" };
  if (!/^[\d\s()+-]{7,}$/.test(phone)) return { ok: false, error: "Укажите корректный телефон" };
  return { ok: true, lead: { name, phone, service, description } };
}
function formatTelegramMessage(lead, ip) {
  return ["Новая заявка с oknproekt.ru","",`Имя: ${lead.name}`,`Телефон: ${lead.phone}`,`Задача: ${lead.service || "не указана"}`,"",`Описание: ${lead.description || "не указано"}`,"",`IP: ${ip}`,`Бот: @${TELEGRAM_BOT_USERNAME}`].join("\n");
}
async function sendToTelegram(text) {
  if (!TELEGRAM_BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({chat_id: TELEGRAM_CHAT_ID, text, disable_web_page_preview: true})});
  if (!response.ok) throw new Error(`Telegram API error: ${response.status} ${await response.text()}`);
}
async function readJsonBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY_BYTES) throw new Error("Request body is too large");
  }
  return JSON.parse(body || "{}");
}
async function handleLead(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  const ip = getClientIp(req);
  if (isRateLimited(ip)) return sendJson(res, 429, { ok: false, error: "Too many requests" });
  try {
    const data = await readJsonBody(req);
    const validation = validateLead(data);
    if (validation.bot) return sendJson(res, 200, { ok: true });
    if (!validation.ok) return sendJson(res, 400, { ok: false, error: validation.error });
    await sendToTelegram(formatTelegramMessage(validation.lead, ip));
    sendJson(res, 200, { ok: true });
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { ok: false, error: "Lead delivery failed" });
  }
}
function resolveStaticPath(pathname) {
  const normalizedPathname = pathname !== "/" ? pathname.replace(/\/+$/, "") || "/" : "/";
  const mapped = routeMap.get(normalizedPathname);
  if (mapped) return join(PUBLIC_DIR, mapped);
  const safePath = normalize(pathname).replace(/^([.][.][/\\])+/, "");
  return safePath === "/" ? join(PUBLIC_DIR, "index.html") : join(PUBLIC_DIR, safePath);
}
async function serveStatic(req, res) {
  let url;
  let pathname;
  try {
    url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    pathname = decodeURIComponent(url.pathname);
    if (pathname.includes("\0")) throw new URIError("Null byte in URL");
  } catch {
    res.writeHead(400, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    res.end("Bad Request");
    return;
  }
  const normalizedPathname = pathname.replace(/\/+$/, "") || "/";
  const canonical = canonicalByFile.get(normalizedPathname)
    || (routeMap.has(normalizedPathname) ? normalizedPathname : null);
  // Old GET forms produced URLs containing contact details. Clean them before serving HTML.
  const keys = [...url.searchParams.keys()];
  const hasLeadData = keys.some(key => /^(name|phone|description|website|website_url)$/i.test(key));
  if (canonical && (hasLeadData || url.pathname !== canonical)) {
    if (hasLeadData) {
      for (const key of keys) {
        if (/^(name|phone|description|website|website_url|service)$/i.test(key)) url.searchParams.delete(key);
      }
    }
    res.writeHead(301, {
      ...SECURITY_HEADERS,
      Location: canonical + url.search,
      "Cache-Control": hasLeadData ? "no-store" : "no-cache",
      ...(hasLeadData ? { "Referrer-Policy": "no-referrer" } : {}),
    });
    res.end();
    return;
  }
  const filePath = resolveStaticPath(pathname);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + sep)) { res.writeHead(403); res.end("Forbidden"); return; }
  try {
    const file = await readFile(filePath);
    const ext = extname(filePath).toLowerCase();
    const cacheControl = [".html", ".xml", ".txt"].includes(ext) ? "no-cache" : "public, max-age=31536000, immutable";
    res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": contentTypes[ext] || "application/octet-stream", "Cache-Control": cacheControl });
    res.end(file);
  } catch {
    try {
      const fallback404 = await readFile(join(PUBLIC_DIR, "404.html"));
      res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": contentTypes[".html"], "Cache-Control": "no-cache" });
      res.end(fallback404);
    } catch {
      res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" });
      res.end("Not Found");
    }
  }
}
const server = createServer(async (req, res) => {
  if ((req.url || "").startsWith("/api/lead")) return handleLead(req, res);
  await serveStatic(req, res);
});
server.listen(PORT, HOST, () => { console.log(`ОКН.Проект server listening on http://${HOST}:${server.address().port}`); });
