import type { Lang, TtsQuality, VoiceSettings } from "../types";

export interface VoiceOption {
  id: string;
  label: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: "Kore", label: "Kore — Aniq va ravon / Чёткий" },
  { id: "Aoede", label: "Aoede — Yumshoq va tabiiy / Мягкий" },
  { id: "Puck", label: "Puck — Jonli va quvnoq / Живой" },
  { id: "Zephyr", label: "Zephyr — Yorqin diktor / Дикторский" },
  { id: "Charon", label: "Charon — Chuqur va vazmin / Глубокий" },
  { id: "Fenrir", label: "Fenrir — Kuchli va ishonchli / Уверенный" },
  { id: "Leda", label: "Leda — Iliq va nafis / Тёплый" },
  { id: "Orus", label: "Orus — Xotirjam va rasmiy / Деловой" },
];

export function detectTextLang(text: string): Lang {
  const clean = String(text || "").trim();
  if (/[а-яА-ЯёЁ]/.test(clean)) return "ru";
  if (
    /[oOgG][ʻʼ'`]/.test(clean) ||
    /\b(salom|assalomu|alaykum|qanday|nima|uchun|bilan|kerak|rahmat|yaxshi|haqida|bo'ladi|ekan|emas|qilib|bering|yordam|men|siz|biz|ular|bu|shu|o'zbek|tilida|javob|savol|iltimos|qilaman|mumkin|kerakli|haqiqatan|boshlaymiz)\b/i.test(
      clean
    )
  ) {
    return "uz";
  }
  return "en";
}

export function cleanTextForSpeech(text: string): string {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[#*_~>\[\]()]/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1800);
}

function splitSegmentsForFastStart(clean: string): string[] {
  if (clean.length <= 160) return [clean];
  const slice = clean.slice(0, 210);
  const sentenceBreak = slice.search(/[.!?…\n]\s+/);
  if (sentenceBreak >= 25) {
    const splitAt = sentenceBreak + 1;
    const first = clean.slice(0, splitAt).trim();
    const rest = clean.slice(splitAt).trim();
    if (first && rest) return [first, rest];
  }
  const clauseMatch = slice.slice(45).search(/[,;:]\s+/);
  if (clauseMatch !== -1) {
    const splitAt = 45 + clauseMatch + 1;
    const first = clean.slice(0, splitAt).trim();
    const rest = clean.slice(splitAt).trim();
    if (first && rest) return [first, rest];
  }
  const wordBoundary = clean.lastIndexOf(" ", 140);
  if (wordBoundary >= 50) {
    const first = clean.slice(0, wordBoundary).trim();
    const rest = clean.slice(wordBoundary).trim();
    if (first && rest) return [first, rest];
  }
  return [clean];
}

function mergeInt16Arrays(chunks: Int16Array[]): Int16Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Int16Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export type SpeakPhase = "idle" | "loading" | "playing";

class StreamingTtsManager {
  private audioCtx: AudioContext | null = null;
  private activeSessionId = 0;
  private abortController: AbortController | null = null;
  private activeSources: AudioBufferSourceNode[] = [];
  private cache = new Map<string, { pcm: Int16Array; sampleRate: number }>();
  private readonly maxCache = 24;
  private activeKey: string | null = null;
  private onStateChange: ((key: string | null, phase: SpeakPhase) => void) | null = null;

  public subscribe(cb: (key: string | null, phase: SpeakPhase) => void) {
    this.onStateChange = cb;
  }

  private emit(key: string | null, phase: SpeakPhase) {
    this.onStateChange?.(key, phase);
  }

  private ensureAudioContext(): AudioContext | null {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.audioCtx || this.audioCtx.state === "closed") {
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public stop() {
    this.activeSessionId += 1;
    if (this.abortController) {
      try {
        this.abortController.abort();
      } catch {
        // ignore
      }
      this.abortController = null;
    }
    for (const src of this.activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeSources = [];
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.activeKey = null;
    this.emit(null, "idle");
  }

  private cachePut(key: string, value: { pcm: Int16Array; sampleRate: number }) {
    if (this.cache.has(key)) this.cache.delete(key);
    else if (this.cache.size >= this.maxCache) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(key, value);
  }

  public async speak(options: {
    itemKey: string;
    rawText: string;
    voiceSettings: VoiceSettings;
    forcedLang?: Lang;
    onError?: (msg: string) => void;
  }) {
    const { itemKey, rawText, voiceSettings, forcedLang, onError } = options;

    if (this.activeKey === itemKey) {
      this.stop();
      return;
    }

    this.stop();
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return;

    const sessionId = this.activeSessionId;
    this.activeKey = itemKey;
    this.emit(itemKey, "loading");

    const audioCtx = this.ensureAudioContext();
    const detected = forcedLang || detectTextLang(clean);
    const defaultVoices: Record<Lang, string> = { ru: "Kore", uz: "Aoede", en: "Puck" };
    const chosenVoice = voiceSettings.perLang[detected] || defaultVoices[detected];
    const playbackRate = Math.min(1.6, Math.max(0.7, Number(voiceSettings.rate) || 1.0));
    const quality: TtsQuality = voiceSettings.quality || "fast";

    if (!audioCtx) {
      this.speakBrowserFallback(clean, detected, playbackRate, sessionId, itemKey);
      return;
    }

    let nextStartTime = audioCtx.currentTime + 0.02;
    let lastSource: AudioBufferSourceNode | null = null;
    let startedPlaying = false;

    const schedulePcm = (pcm: Int16Array, sampleRate: number) => {
      if (sessionId !== this.activeSessionId || pcm.length === 0) return;

      const float32 = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) {
        float32[i] = pcm[i] / 32768;
      }

      const buffer = audioCtx.createBuffer(1, float32.length, sampleRate);
      buffer.getChannelData(0).set(float32);

      const source = audioCtx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;
      source.connect(audioCtx.destination);

      const startAt = Math.max(audioCtx.currentTime + 0.015, nextStartTime);
      source.start(startAt);
      nextStartTime = startAt + buffer.duration / playbackRate;
      this.activeSources.push(source);
      lastSource = source;

      if (!startedPlaying) {
        startedPlaying = true;
        this.emit(itemKey, "playing");
      }
    };

    const cacheKey = `${quality}::${chosenVoice}::${detected}::${clean}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      schedulePcm(cached.pcm, cached.sampleRate);
      if (lastSource) {
        const node: AudioBufferSourceNode = lastSource;
        node.onended = () => {
          if (sessionId === this.activeSessionId) this.stop();
        };
      } else {
        this.stop();
      }
      return;
    }

    const controller = new AbortController();
    this.abortController = controller;
    const segments = splitSegmentsForFastStart(clean);
    const allPcmParts: Int16Array[] = [];
    let finalSampleRate = 24000;

    try {
      // Launch all segment TTS streams in parallel so segment 2+ are ready immediately after segment 1
      const fetchPromises = segments.map((seg) =>
        fetch("/api/tts/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            text: seg,
            voiceName: chosenVoice,
            lang: detected,
            quality,
          }),
        })
      );

      for (let sIdx = 0; sIdx < fetchPromises.length; sIdx++) {
        if (sessionId !== this.activeSessionId) return;
        const res = await fetchPromises[sIdx];
        if (!res.ok || !res.body) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `TTS HTTP ${res.status}`);
        }

        const rateHeader = res.headers.get("X-Audio-Sample-Rate");
        const segRate = rateHeader ? parseInt(rateHeader, 10) || 24000 : 24000;
        finalSampleRate = segRate;

        const reader = res.body.getReader();
        let carryByte: number | null = null;
        const pendingBytes: number[] = [];

        const flushPending = (force: boolean) => {
          const minBytes = force ? 2 : 2400;
          if (pendingBytes.length < minBytes) return;
          const usableLen = pendingBytes.length - (pendingBytes.length % 2);
          if (usableLen <= 0) return;

          const slice = new Uint8Array(pendingBytes.splice(0, usableLen));
          const pcmCopy = new Int16Array(usableLen / 2);
          const view = new DataView(slice.buffer, slice.byteOffset, usableLen);
          for (let i = 0; i < pcmCopy.length; i++) {
            pcmCopy[i] = view.getInt16(i * 2, true);
          }

          allPcmParts.push(pcmCopy);
          schedulePcm(pcmCopy, segRate);
        };

        while (true) {
          if (sessionId !== this.activeSessionId) {
            reader.cancel().catch(() => {});
            return;
          }
          const { value, done } = await reader.read();
          if (done) break;
          if (!value || value.length === 0) continue;

          if (carryByte !== null) {
            pendingBytes.push(carryByte);
            carryByte = null;
          }
          for (let i = 0; i < value.length; i++) {
            pendingBytes.push(value[i]);
          }
          if (pendingBytes.length % 2 === 1) {
            carryByte = pendingBytes.pop() ?? null;
          }
          flushPending(false);
        }

        flushPending(true);
      }

      if (sessionId !== this.activeSessionId) return;

      if (allPcmParts.length > 0) {
        this.cachePut(cacheKey, {
          pcm: mergeInt16Arrays(allPcmParts),
          sampleRate: finalSampleRate,
        });
      } else {
        throw new Error("Empty audio stream returned");
      }

      if (lastSource) {
        const finalNode: AudioBufferSourceNode = lastSource;
        finalNode.onended = () => {
          if (sessionId === this.activeSessionId) this.stop();
        };
      } else {
        this.stop();
      }
    } catch (err) {
      if (sessionId !== this.activeSessionId) return;
      if (err instanceof Error && err.name === "AbortError") return;
      onError?.(err instanceof Error ? err.message : "Voice playback error");
      this.speakBrowserFallback(clean, detected, playbackRate, sessionId, itemKey);
    }
  }

  private speakBrowserFallback(
    clean: string,
    detected: Lang,
    rate: number,
    sessionId: number,
    itemKey: string
  ) {
    if (sessionId !== this.activeSessionId || !("speechSynthesis" in window)) {
      if (sessionId === this.activeSessionId) this.stop();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      const langMap: Record<Lang, string> = { ru: "ru-RU", uz: "uz-UZ", en: "en-US" };
      utter.lang = langMap[detected];
      utter.rate = rate;

      const voices = window.speechSynthesis.getVoices() || [];
      const prefix = detected === "uz" ? "uz" : detected === "en" ? "en" : "ru";
      const match =
        voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith(prefix) &&
            /natural|neural|google|microsoft/i.test(v.name)
        ) || voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (match) {
        utter.voice = match;
        utter.lang = match.lang;
      }

      this.emit(itemKey, "playing");
      utter.onend = () => {
        if (sessionId === this.activeSessionId) this.stop();
      };
      utter.onerror = () => {
        if (sessionId === this.activeSessionId) this.stop();
      };
      window.speechSynthesis.speak(utter);
    } catch {
      if (sessionId === this.activeSessionId) this.stop();
    }
  }
}

export const ttsPlayer = new StreamingTtsManager();
