import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import {
  handleChatStream,
  handleTranscribe,
  handleTtsStream,
} from "./lib/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean((process.env.GEMINI_API_KEY || "").trim()),
    });
  });

  app.post("/api/chat/stream", async (req, res) => {
    let closed = false;
    res.on("close", () => {
      if (!res.writableFinished) closed = true;
    });
    await handleChatStream(req.body || {}, res, () => closed);
  });

  app.post("/api/tts/stream", async (req, res) => {
    let closed = false;
    res.on("close", () => {
      if (!res.writableFinished) closed = true;
    });
    await handleTtsStream(req.body || {}, res, () => closed);
  });

  app.post("/api/transcribe", async (req, res) => {
    await handleTranscribe(req.body || {}, res);
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Abdulaziz AI server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
