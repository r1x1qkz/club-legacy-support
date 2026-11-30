
const express = require("express");

const app = express();
app.use(express.json());

const TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = String(process.env.ADMIN_ID);
const SECRET = process.env.WEBHOOK_SECRET;
const BASE_URL = process.env.RENDER_EXTERNAL_URL;

const API = `https://api.telegram.org/bot${TOKEN}`;

async function telegram(method, data) {
  const response = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  const result = await response.json();

  if (!result.ok) {
    throw new Error(result.description || "Telegram API error");
  }

  return result.result;
}

app.post("/webhook", async (req, res) => {
  if (req.headers["x-telegram-bot-api-secret-token"] !== SECRET) {
    return res.sendStatus(403);
  }

  res.sendStatus(200);

  try {
    const message = req.body.message;
    if (!message || !message.from || message.from.is_bot) return;

    const chatId = message.chat.id;
    const text = message.text || message.caption || "";

    // Ответ администратора игроку
    if (String(chatId) === ADMIN_ID) {
      if (!message.reply_to_message) return;

      const original = message.reply_to_message.text || "";
      const match = original.match(/ID: (-?\d+)/);

      if (!match) {
        await telegram("sendMessage", {
          chat_id: ADMIN_ID,
          text: "Не удалось определить игрока. Ответь именно на сообщение с обращением."
        });
        return;
      }

      const playerId = Number(match[1]);

      await telegram("sendMessage", {
        chat_id: playerId,
        text: "🛠 Ответ поддержки CLUB LEGACY:\n\n" + text
      });

      await telegram("sendMessage", {
        chat_id: ADMIN_ID,
        text: "✅ Ответ отправлен игроку."
      });

      return;
    }

    // Первое приветствие игрока
    if (text.startsWith("/start")) {
      await telegram("sendMessage", {
        chat_id: chatId,
        text: "👑 Добро пожаловать в CLUB LEGACY SUPPORT!\n\nОпиши свою проблему или предложение. Наш администратор постарается помочь."
      });
      return;
    }

    // Пересылка обращения администратору
    await telegram("sendMessage", {
      chat_id: ADMIN_ID,
      text:
        "📩 НОВОЕ ОБРАЩЕНИЕ\n\n" +
        "Игрок: " + (message.from.username ? "@" + message.from.username : "Без username") +
        "\nID: " + chatId +
        "\n\nСообщение:\n" + (text || "[Игрок отправил вложение]") +
        "\n\nЧтобы ответить, нажми «Ответить» на это сообщение."
    });

    await telegram("sendMessage", {
      chat_id: chatId,
      text: "✅ Обращение отправлено! Ожидай ответа поддержки."
    });

  } catch (error) {
    console.error("Ошибка:", error.message);
  }
});

app.get("/", (req, res) => {
  res.send("CLUB LEGACY SUPPORT is running!");
});

app.listen(process.env.PORT || 3000, async () => {
  console.log("Support bot server started");

  try {
    if (!TOKEN || !ADMIN_ID || !SECRET || !BASE_URL) {
      throw new Error("Не заданы обязательные переменные окружения");
    }

    await telegram("setWebhook", {
      url: BASE_URL + "/webhook",
      secret_token: SECRET
    });

    console.log("Telegram webhook configured");
  } catch (error) {
    console.error("Webhook setup error:", error.message);
  }
});
