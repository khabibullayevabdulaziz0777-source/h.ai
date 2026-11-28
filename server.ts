import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, type Content, type Part } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const VALID_VOICES = new Set([
  "Kore",
  "Aoede",
  "Puck",
  "Charon",
  "Fenrir",
  "Zephyr",
  "Leda",
  "Orus",
]);

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error(
      "API_KEY_MISSING: GEMINI_API_KEY is not configured in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || "Unknown error");
  if (raw.includes("API_KEY_MISSING")) {
    return {
      status: 400,
      message:
        "API key is not configured. Please add GEMINI_API_KEY in the Settings > Secrets panel.",
    };
  }
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message:
        "Your Gemini API key appears invalid or lacks permission. Please verify it in the Settings > Secrets panel.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached (429). Please wait a moment or check your API key quota in Settings > Secrets.",
    };
  }
  return { status: 500, message: raw };
}

function resolveThinkingLevel(mode?: string): ThinkingLevel {
  if (mode === "deep") return ThinkingLevel.HIGH;
  if (mode === "fast") return ThinkingLevel.LOW;
  return ThinkingLevel.MEDIUM;
}

function resolveVoiceName(voiceName?: string, lang?: string): string {
  if (voiceName && VALID_VOICES.has(voiceName)) {
    return voiceName;
  }
  if (lang === "uz") return "Aoede";
  if (lang === "en") return "Puck";
  return "Kore";
}

function buildSpeechStyle(lang?: string): string {
  if (lang === "uz") {
    return "Natural, warm, crystal-clear native Uzbek speaker (O'zbek adabiy tili), accurate pronunciation of o', g', sh, ch, q, x, smooth engaging cadence, zero foreign accent";
  }
  if (lang === "en") {
    return "Natural, warm, crystal-clear native English speaker, articulate studio delivery, smooth natural pacing";
  }
  return "Natural, warm, crystal-clear native Russian speaker, expressive natural intonation, smooth pacing, zero accent";
}

function stripWavHeader(buf: Buffer): Buffer {
  if (
    buf.length > 44 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WAVE"
  ) {
    return buf.subarray(44);
  }
  return buf;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean((process.env.GEMINI_API_KEY || "").trim()),
    });
  });

  // Streaming Chat Endpoint (SSE) using gemini-4-hydrogen
  app.post("/api/chat/stream", async (req, res) => {
    let clientClosed = false;
    req.on("close", () => {
      clientClosed = true;
    });

    try {
      const ai = getGeminiClient();
      const {
        messages = [],
        systemInstruction = "",
        useGoogleSearch = true,
        thinkingMode = "balanced",
      } = req.body || {};

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "Messages array is required." });
        return;
      }

      const recent = messages.slice(-12);
      const contents: Content[] = recent.map(
        (
          m: {
            role?: string;
            text?: string;
            images?: Array<{ base64?: string; mimeType?: string }>;
          },
          idx: number
        ) => {
          const parts: Part[] = [];
          const isRecentWithMedia = idx >= recent.length - 3;
          if (isRecentWithMedia && Array.isArray(m.images)) {
            for (const img of m.images) {
              if (img?.base64 && img?.mimeType) {
                parts.push({
                  inlineData: {
                    mimeType: img.mimeType,
                    data: img.base64,
                  },
                });
              }
            }
          }
          if (m.text && m.text.trim()) {
            parts.push({ text: m.text.slice(0, 12000) });
          } else if (parts.length > 0) {
            parts.push({ text: "Analyze this image carefully." });
          } else {
            parts.push({ text: " " });
          }
          return {
            role: m.role === "assistant" ? "model" : "user",
            parts,
          };
        }
      );

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      const thinkingLevel = resolveThinkingLevel(thinkingMode);
      const todayIso = new Date().toISOString().split("T")[0];
      const fullSystemInstruction = [
        systemInstruction,
        `Current real-world date: ${todayIso}. When Google Search is available, use it for recent news, prices, weather, events, or facts.`,
      ]
        .filter(Boolean)
        .join("\n");

      const runStream = async (withSearch: boolean) => {
        const config: {
          systemInstruction?: string;
          thinkingConfig: { thinkingLevel: ThinkingLevel; includeThoughts: boolean };
          tools?: Array<{ googleSearch: Record<string, never> }>;
        } = {
          systemInstruction: fullSystemInstruction || undefined,
          thinkingConfig: {
            thinkingLevel,
            includeThoughts: true,
          },
        };
        if (withSearch) {
          config.tools = [{ googleSearch: {} }];
        }

        const stream = await ai.models.generateContentStream({
          model: "gemini-4-hydrogen",
          contents,
          config,
        });

        const sourcesMap = new Map<string, { uri: string; title: string }>();

        for await (const chunk of stream) {
          if (clientClosed) break;

          const parts = chunk.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            const p = part as { text?: string; thought?: boolean };
            if (!p.text) continue;
            if (p.thought) {
              res.write(`data: ${JSON.stringify({ thought: p.text, thinking: true })}\n\n`);
            } else {
              res.write(`data: ${JSON.stringify({ text: p.text })}\n\n`);
            }
          }

          const groundingChunks =
            chunk.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          let addedSource = false;
          for (const g of groundingChunks) {
            if (g.web?.uri && !sourcesMap.has(g.web.uri)) {
              sourcesMap.set(g.web.uri, {
                uri: g.web.uri,
                title: g.web.title || g.web.uri,
              });
              addedSource = true;
            }
          }
          if (addedSource) {
            res.write(
              `data: ${JSON.stringify({ sources: Array.from(sourcesMap.values()) })}\n\n`
            );
          }
        }
      };

      try {
        await runStream(Boolean(useGoogleSearch));
      } catch (searchErr) {
        if (useGoogleSearch && !clientClosed) {
          // Graceful fallback without Search Grounding if tool call fails
          await runStream(false);
        } else {
          throw searchErr;
        }
      }

      if (!clientClosed) {
        res.write("data: [DONE]\n\n");
        res.end();
      }
    } catch (err) {
      const { status, message } = formatApiError(err);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
      }
    }
  });

  // Streaming TTS Endpoint (raw PCM L16 24kHz mono) using gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts
  app.post("/api/tts/stream", async (req, res) => {
    let clientClosed = false;
    req.on("close", () => {
      clientClosed = true;
    });

    try {
      const ai = getGeminiClient();
      const {
        text = "",
        voiceName = "Kore",
        lang = "ru",
        quality = "fast",
      } = req.body || {};

      const cleanText = String(text || "").trim().slice(0, 1800);
      if (!cleanText) {
        res.status(400).json({ error: "Text is required for speech synthesis." });
        return;
      }

      const resolvedVoice = resolveVoiceName(voiceName, lang);
      const speechStyle = buildSpeechStyle(lang);
      const model =
        quality === "studio" ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";

      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Audio-Sample-Rate", "24000");
      res.flushHeaders?.();

      let bytesSent = 0;

      try {
        const ttsStream = await ai.models.generateContentStream({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: cleanText,
                  speechMetadata: { style: speechStyle },
                } as Part,
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: resolvedVoice },
              },
            },
          },
        });

        for await (const chunk of ttsStream) {
          if (clientClosed) break;
          const parts = chunk.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            const b64 = part.inlineData?.data;
            if (b64) {
              const pcmChunk = stripWavHeader(Buffer.from(b64, "base64"));
              if (pcmChunk.length > 0) {
                bytesSent += pcmChunk.length;
                res.write(pcmChunk);
              }
            }
          }
        }
      } catch (streamErr) {
        if (bytesSent === 0 && !clientClosed) {
          // Unary fallback (returns WAV; strip 44-byte RIFF header to output raw PCM)
          const unary = await ai.models.generateContent({
            model: "gemini-3.8-flash-lite-tts",
            contents: [
              {
                role: "user",
                parts: [{ text: cleanText }],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: resolvedVoice },
                },
              },
            },
          });

          const b64 =
            unary.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (b64) {
            const pcmBuf = stripWavHeader(Buffer.from(b64, "base64"));
            if (pcmBuf.length > 0) {
              bytesSent += pcmBuf.length;
              res.write(pcmBuf);
            }
          } else {
            throw streamErr;
          }
        } else {
          throw streamErr;
        }
      }

      if (!clientClosed) {
        res.end();
      }
    } catch (err) {
      const { status, message } = formatApiError(err);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else if (!clientClosed) {
        res.end();
      }
    }
  });

  // Audio Transcription Endpoint using gemini-3.5-transcribe
  app.post("/api/transcribe", async (req, res) => {
    try {
      const ai = getGeminiClient();
      const { audioBase64, mimeType = "audio/webm", lang = "uz" } = req.body || {};

      if (!audioBase64) {
        res.status(400).json({ error: "audioBase64 is required." });
        return;
      }

      const langHint =
        lang === "uz"
          ? "Uzbek (O'zbekcha), Russian, or English"
          : lang === "en"
            ? "English, Russian, or Uzbek"
            : "Russian, Uzbek, or English";

      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: `Transcribe this spoken audio accurately in its original language (${langHint}). Return ONLY the transcribed text with no commentary or quotes.`,
            },
          ],
        },
      });

      res.json({ text: (response.text || "").trim() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Vite / Static serving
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
