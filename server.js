require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "12kb" }));
app.use(express.static(__dirname, { index: "index.html" }));

const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "messages.db"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

const members = ["بشری", "سحاب", "ساهره", "بانوسپاهی", "عقیله", "آیه"];
const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { ok: false, error: "لطفاً کمی صبر کن و بعد دوباره پیام بفرست." }
});

function cleanText(value) {
  return String(value || "").replace(/\u0000/g, "").trim();
}

async function sendToEitaa(text) {
  const token = process.env.EITAAYAR_TOKEN;
  const chatId = process.env.EITAA_CHAT_ID || "11346038";
  if (!token || token === "put_your_token_here") {
    throw new Error("EITAAYAR_TOKEN تنظیم نشده است.");
  }

  const endpoint = `https://eitaayar.ir/api/${encodeURIComponent(token)}/sendMessage`;
  const body = new URLSearchParams({ chat_id: chatId, text });

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(15000)
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok === false) {
    throw new Error("ارسال پیام به ایتا ناموفق بود.");
  }
  return result;
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.post("/api/messages", limiter, async (req, res) => {
  const member = cleanText(req.body?.member);
  const message = cleanText(req.body?.message);
  const website = cleanText(req.body?.website); // honeypot

  if (website) return res.json({ ok: true });
  if (!members.includes(member)) {
    return res.status(400).json({ ok: false, error: "لطفاً یکی از اعضا را انتخاب کن." });
  }
  if (message.length < 2) {
    return res.status(400).json({ ok: false, error: "پیامت خیلی کوتاهه." });
  }
  if (message.length > 1000) {
    return res.status(400).json({ ok: false, error: "پیام نباید بیشتر از ۱۰۰۰ نویسه باشه." });
  }

  const insert = db.prepare(
    "INSERT INTO messages (member, message, status) VALUES (?, ?, 'sending')"
  ).run(member, message);
  const id = Number(insert.lastInsertRowid);
  const outgoing =
    `📩 پیام ناشناس جدید\n` +
    `👤 گیرنده: ${member}\n` +
    `🆔 کد پیگیری: MA-${id}\n\n` +
    `${message}\n\n` +
    `#مه_عقیله`;

  try {
    await sendToEitaa(outgoing);
    db.prepare("UPDATE messages SET status = 'sent' WHERE id = ?").run(id);
    return res.json({ ok: true, message: "پیامت با موفقیت ارسال شد ❤️" });
  } catch (error) {
    console.error("Eitaa send failed:", error.message);
    db.prepare("UPDATE messages SET status = 'failed' WHERE id = ?").run(id);
    return res.status(502).json({
      ok: false,
      error: "پیام ثبت شد، اما ارسال به کانال انجام نشد. لطفاً بعداً دوباره تلاش کن."
    });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

const port = Number(process.env.PORT || 10000);
app.listen(port, () => console.log(`Mah Aqileh is running on ${port}`));
