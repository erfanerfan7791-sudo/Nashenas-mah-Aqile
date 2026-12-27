const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
app.set("trust proxy", 1);
app.use(express.json({limit:"20kb"}));

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "messages.json");
const ALLOWED = new Set(["بشری","سحاب","ساهره","بانوسپاهی","عقیله","آیه"]);
const recent = new Map();

fs.mkdirSync(DATA_DIR, {recursive:true});
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]", "utf8");

function readMessages() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return []; }
}
function writeMessages(rows) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(rows, null, 2), "utf8");
}

app.use(express.static(ROOT, {index:"index.html"}));
app.get("/api/health", (_req,res) => res.json({ok:true}));

app.post("/api/messages", async (req,res) => {
  const recipient = String(req.body?.recipient || "").trim();
  const message = String(req.body?.message || "").trim();
  const ip = req.ip || "unknown";
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const attempts = (recent.get(ip) || []).filter(t => now - t < windowMs);
  if (attempts.length >= 5) return res.status(429).json({error:"تعداد پیام‌ها زیاد است؛ کمی بعد دوباره تلاش کن."});
  if (!ALLOWED.has(recipient)) return res.status(400).json({error:"گیرنده انتخاب‌شده معتبر نیست."});
  if (message.length < 2 || message.length > 1500) return res.status(400).json({error:"متن پیام باید بین ۲ تا ۱۵۰۰ کاراکتر باشد."});
  if (!process.env.EITAA_TOKEN) return res.status(503).json({error:"ارسال پیام هنوز روی سرور تنظیم نشده است."});

  attempts.push(now);
  recent.set(ip, attempts);
  const code = Math.random().toString(36).slice(2,8).toUpperCase();
  const record = {code, recipient, message, createdAt:new Date().toISOString()};
  const rows = readMessages();
  rows.push(record);
  writeMessages(rows);

  const chatId = process.env.EITAA_CHAT_ID || "11346038";
  const text = `📩 پیام ناشناس جدید\n\n👤 گیرنده: ${recipient}\n📝 پیام:\n${message}\n\n🔖 کد پیگیری: ${code}\n#مه_عقیله`;
  try {
    const body = new URLSearchParams({chat_id:chatId, text});
    const response = await fetch(`https://eitaayar.ir/api/${encodeURIComponent(process.env.EITAA_TOKEN)}/sendMessage`, {
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok === false) {
      return res.status(502).json({error:"ارسال به ایتایار ناموفق بود؛ مدیر باید تنظیمات ربات را بررسی کند."});
    }
    return res.json({ok:true, code});
  } catch (error) {
    return res.status(502).json({error:"ارتباط با سرویس ایتایار برقرار نشد."});
  }
});

app.get("*", (req,res) => res.sendFile(path.join(ROOT,"index.html")));
const port = process.env.PORT || 10000;
app.listen(port, () => console.log(`Mah Aqileh listening on ${port}`));
