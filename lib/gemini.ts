import { GoogleGenAI, ThinkingLevel, type Content, type Part } from "@google/genai";

export const VALID_VOICES = new Set([
  "Kore",
  "Aoede",
  "Puck",
  "Charon",
  "Fenrir",
  "Zephyr",
  "Leda",
  "Orus",
]);

export interface NodeLikeResponse {
  headersSent: boolean;
  writableEnded?: boolean;
  statusCode: number;
  setHeader(name: string, value: string): void;
  flushHeaders?: () => void;
  write(chunk: string | Buffer): boolean;
  end(data?: string | Buffer): void;
}

export function getGeminiClient(): GoogleGenAI {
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

export function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || "Unknown error");
  if (raw.includes("API_KEY_MISSING")) {
    return {
      status: 400,
      message:
        "API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets (or Vercel Environment Variables).",
    };
  }
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message:
        "Your Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached (429). Please wait a moment or check your API key quota.",
    };
  }
  return { status: 500, message: raw };
}

function sendJson(res: NodeLikeResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function resolveThinkingLevel(mode?: string): ThinkingLevel {
  if (mode === "deep") return ThinkingLevel.HIGH;
  if (mode === "fast") return ThinkingLevel.LOW;
  return ThinkingLevel.MEDIUM;
}

function resolveVoiceName(voiceName?: string, lang?: string): string {
  if (voiceName && VALID_VOICES.has(voiceName)) return voiceName;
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

export async function handleChatStream(
  body: Record<string, unknown>,
  res: NodeLikeResponse,
  isClosed: () => boolean
) {
  try {
    const ai = getGeminiClient();
    const {
      messages = [],
      systemInstruction = "",
      useGoogleSearch = true,
      thinkingMode = "balanced",
    } = body as {
      messages?: Array<{
        role?: string;
        text?: string;
        images?: Array<{ base64?: string; mimeType?: string }>;
      }>;
      systemInstruction?: string;
      useGoogleSearch?: boolean;
      thinkingMode?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      sendJson(res, 400, { error: "Messages array is required." });
      return;
    }

    const recent = messages.slice(-12);
    const contents: Content[] = recent.map((m, idx) => {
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
    });

    res.statusCode = 200;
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

    const runStream = async (withSearch: boolean, withThoughts: boolean) => {
      const config: {
        systemInstruction?: string;
        thinkingConfig: { thinkingLevel: ThinkingLevel; includeThoughts?: boolean };
        tools?: Array<{ googleSearch: Record<string, never> }>;
      } = {
        systemInstruction: fullSystemInstruction || undefined,
        thinkingConfig: withThoughts
          ? { thinkingLevel, includeThoughts: true }
          : { thinkingLevel },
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
        if (isClosed()) break;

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
      await runStream(Boolean(useGoogleSearch), true);
    } catch (firstErr) {
      const errMsg = firstErr instanceof Error ? firstErr.message : String(firstErr || "");
      const isAuthOrQuota = /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|RESOURCE_EXHAUSTED|403|429|API_KEY_MISSING/i.test(
        errMsg
      );
      if (isAuthOrQuota || isClosed()) {
        throw firstErr;
      }
      // Fallback: retry without Google Search or without includeThoughts if unsupported
      try {
        await runStream(false, true);
      } catch (secondErr) {
        if (isClosed()) throw secondErr;
        await runStream(false, false);
      }
    }

    if (!isClosed() && !res.writableEnded) {
      res.write("data: [DONE]\n\n");
      res.end();
    } else if (!res.writableEnded) {
      res.end();
    }
  } catch (err) {
    const { status, message } = formatApiError(err);
    if (!res.headersSent) {
      sendJson(res, status, { error: message });
    } else if (!res.writableEnded) {
      if (!isClosed()) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.write("data: [DONE]\n\n");
      }
      res.end();
    }
  }
}

export async function handleTtsStream(
  body: Record<string, unknown>,
  res: NodeLikeResponse,
  isClosed: () => boolean
) {
  try {
    const ai = getGeminiClient();
    const {
      text = "",
      voiceName = "Kore",
      lang = "ru",
      quality = "fast",
    } = body as {
      text?: string;
      voiceName?: string;
      lang?: string;
      quality?: string;
    };

    const cleanText = String(text || "").trim().slice(0, 1800);
    if (!cleanText) {
      sendJson(res, 400, { error: "Text is required for speech synthesis." });
      return;
    }

    const resolvedVoice = resolveVoiceName(voiceName, lang);
    const speechStyle = buildSpeechStyle(lang);
    const model =
      quality === "studio" ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";

    res.statusCode = 200;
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
        if (isClosed()) break;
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
      if (bytesSent === 0 && !isClosed()) {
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

        const b64 = unary.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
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

    if (!isClosed()) {
      res.end();
    }
  } catch (err) {
    const { status, message } = formatApiError(err);
    if (!res.headersSent) {
      sendJson(res, status, { error: message });
    } else if (!isClosed()) {
      res.end();
    }
  }
}

export async function handleTranscribe(
  body: Record<string, unknown>,
  res: NodeLikeResponse
) {
  try {
    const ai = getGeminiClient();
    const {
      audioBase64,
      mimeType = "audio/webm",
      lang = "ru",
    } = body as {
      audioBase64?: string;
      mimeType?: string;
      lang?: string;
    };

    if (!audioBase64) {
      sendJson(res, 400, { error: "audioBase64 is required." });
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

    sendJson(res, 200, { text: (response.text || "").trim() });
  } catch (err) {
    const { status, message } = formatApiError(err);
    sendJson(res, status, { error: message });
  }
}
