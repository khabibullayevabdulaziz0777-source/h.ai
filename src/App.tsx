import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Filter,
  Globe,
  Menu,
  Mic,
  PanelLeftClose,
  PenSquare,
  Pin,
  Plus,
  RotateCw,
  Search,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AccountModal } from "./components/AccountModal";
import { MarkdownView } from "./components/MarkdownView";
import { NotesModal } from "./components/NotesModal";
import { SettingsModal } from "./components/SettingsModal";
import { I18N } from "./i18n";
import type {
  AiPrefs,
  AttachedImage,
  ChatMessage,
  ChatSession,
  GroundingSource,
  Lang,
  NoteItem,
  Theme,
  ThinkingMode,
  UserAccount,
  VoiceSettings,
} from "./types";
import { ttsPlayer, type SpeakPhase } from "./utils/ttsPlayer";

const STORAGE_KEYS = {
  chats: "abdulaziz_ai_chats_v4",
  activeChat: "abdulaziz_ai_active_v4",
  lang: "abdulaziz_ai_lang_v4",
  theme: "abdulaziz_ai_theme_v4",
  account: "abdulaziz_ai_account_v4",
  accountsList: "abdulaziz_ai_accounts_list_v4",
  voice: "abdulaziz_ai_voice_v4",
  aiPrefs: "abdulaziz_ai_ai_prefs_v4",
  notes: "abdulaziz_ai_notes_v4",
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function genId(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function getSystemInstruction(prefs: AiPrefs): string {
  const styleMap: Record<AiPrefs["style"], string> = {
    balanced: "Provide clear, accurate, well-structured, and deeply helpful answers.",
    concise: "Be concise and straight to the point without unnecessary filler.",
    detailed: "Provide thorough explanations with clear step-by-step examples.",
    coder: "Focus on clean, production-ready code, edge cases, and technical accuracy.",
  };

  return [
    "You are Abdulaziz AI, an intelligent, fast, and highly accurate AI assistant.",
    "STRICT LANGUAGE MATCHING RULE: Automatically detect the exact language of the user's latest message (Russian, Uzbek, English, or any other language) and ALWAYS respond strictly in that exact same language unless the user explicitly asks to translate.",
    "If the user writes in Uzbek (Latin or Cyrillic), respond in clean, natural, modern Uzbek matching their script (defaulting to clean Latin O'zbekcha with accurate o', g', sh, ch, q, x).",
    "If the user writes in Russian, respond in natural, articulate Russian.",
    "If the user writes in English, respond in natural, clear English.",
    "Always prioritize up-to-date, verified facts. When Google Search results are available, incorporate the latest information naturally and accurately.",
    styleMap[prefs.style] || styleMap.balanced,
    prefs.location.trim() ? `User location context: ${prefs.location.trim()}.` : "",
    prefs.customInstructions.trim()
      ? `User custom instructions: ${prefs.customInstructions.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function shouldTriggerWebSearch(text: string, userEnabledSearch: boolean): boolean {
  if (!userEnabledSearch) return false;
  const q = text.trim();
  return q.length >= 4;
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.lang);
    return saved === "ru" || saved === "en" || saved === "uz" ? saved : "ru";
  });
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    return saved === "light" ? "light" : "dark";
  });

  const [chats, setChats] = useState<ChatSession[]>(() => loadJSON(STORAGE_KEYS.chats, []));
  const [activeChatId, setActiveChatId] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEYS.activeChat)
  );
  const [account, setAccount] = useState<UserAccount | null>(() =>
    loadJSON(STORAGE_KEYS.account, null)
  );
  const [savedAccounts, setSavedAccounts] = useState<UserAccount[]>(() =>
    loadJSON(STORAGE_KEYS.accountsList, [])
  );
  const [notes, setNotes] = useState<NoteItem[]>(() => loadJSON(STORAGE_KEYS.notes, []));

  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => {
    const loaded = loadJSON<Partial<VoiceSettings>>(STORAGE_KEYS.voice, {});
    return {
      perLang: {
        uz: loaded.perLang?.uz || "Aoede",
        ru: loaded.perLang?.ru || "Kore",
        en: loaded.perLang?.en || "Puck",
      },
      rate: typeof loaded.rate === "number" ? loaded.rate : 1.0,
      quality: loaded.quality === "studio" ? "studio" : "fast",
      autoSpeak: Boolean(loaded.autoSpeak),
    };
  });

  const [aiPrefs, setAiPrefs] = useState<AiPrefs>(() => {
    const loaded = loadJSON<Partial<AiPrefs>>(STORAGE_KEYS.aiPrefs, {});
    return {
      style: loaded.style || "balanced",
      customInstructions: loaded.customInstructions || "",
      useGoogleSearch: loaded.useGoogleSearch !== undefined ? Boolean(loaded.useGoogleSearch) : true,
      thinkingMode: loaded.thinkingMode || "balanced",
      fontSize: typeof loaded.fontSize === "number" ? loaded.fontSize : 15,
      location: loaded.location || "Самарканд, Узбекистан",
    };
  });
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterPinnedOnly, setFilterPinnedOnly] = useState(false);

  const [promptInput, setPromptInput] = useState("");
  const [pendingImages, setPendingImages] = useState<AttachedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [deleteTargetChat, setDeleteTargetChat] = useState<ChatSession | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [speakingPhase, setSpeakingPhase] = useState<SpeakPhase>("idle");

  const abortRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stickToBottomRef = useRef(true);

  const t = I18N[lang];

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  // Subscribe to TTS player state
  useEffect(() => {
    ttsPlayer.subscribe((key, phase) => {
      setSpeakingKey(key);
      setSpeakingPhase(phase);
    });
    return () => {
      ttsPlayer.stop();
    };
  }, []);

  // Sync theme, font size, and document lang
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = lang;
    root.style.setProperty("--chat-font-size", `${aiPrefs.fontSize}px`);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    localStorage.setItem(STORAGE_KEYS.lang, lang);
  }, [theme, lang, aiPrefs.fontSize]);

  // Persist state
  useEffect(() => {
    saveJSON(STORAGE_KEYS.chats, chats);
  }, [chats]);

  useEffect(() => {
    if (activeChatId) localStorage.setItem(STORAGE_KEYS.activeChat, activeChatId);
    else localStorage.removeItem(STORAGE_KEYS.activeChat);
  }, [activeChatId]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.voice, voiceSettings);
  }, [voiceSettings]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.aiPrefs, aiPrefs);
  }, [aiPrefs]);

  useEffect(() => {
    saveJSON(STORAGE_KEYS.notes, notes);
  }, [notes]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId]
  );

  const visibleChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...chats]
      .sort((a, b) => {
        if (b.pinned !== a.pinned) return b.pinned ? 1 : -1;
        return b.updatedAt - a.updatedAt;
      })
      .filter((c) => {
        if (filterPinnedOnly && !c.pinned) return false;
        if (q && !c.title.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [chats, searchQuery, filterPinnedOnly]);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  }, []);

  const handleScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distance < 90;
    setShowScrollBottom(distance > 160);
  };

  const resizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const handleImageFiles = (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, Math.max(0, 4 - pendingImages.length));
    list.forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const base64 = dataUrl.split(",")[1] || "";
        if (!base64) return;
        setPendingImages((prev) =>
          prev.length >= 4
            ? prev
            : [...prev, { dataUrl, base64, mimeType: file.type || "image/png" }]
        );
      };
      reader.readAsDataURL(file);
    });
  };

  const startNewChat = () => {
    if (isGenerating && abortRef.current) {
      abortRef.current.abort();
    }
    ttsPlayer.stop();
    setActiveChatId(null);
    setPendingImages([]);
    setMobileSidebarOpen(false);
    setTimeout(() => textareaRef.current?.focus(), 40);
  };

  const streamCompletion = async (
    targetChatId: string,
    historyForApi: ChatMessage[],
    assistantMsgId: string
  ) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    stickToBottomRef.current = true;

    const lastUserText =
      [...historyForApi].reverse().find((m) => m.role === "user")?.text || "";
    const enableSearch = shouldTriggerWebSearch(lastUserText, aiPrefs.useGoogleSearch);

    let fullText = "";
    let fullThought = "";
    let collectedSources: GroundingSource[] = [];

    try {
      const res = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyForApi.map((m) => ({
            role: m.role,
            text: m.text,
            images: m.images?.map((img) => ({
              base64: img.base64,
              mimeType: img.mimeType,
            })),
          })),
          systemInstruction: getSystemInstruction(aiPrefs),
          useGoogleSearch: enableSearch,
          thinkingMode: aiPrefs.thinkingMode,
        }),
      });

      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let sseBuffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const lines = sseBuffer.split(/\r?\n/);
        sseBuffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;

          let parsed: {
            text?: string;
            thought?: string;
            thinking?: boolean;
            sources?: GroundingSource[];
            error?: string;
          };
          try {
            parsed = JSON.parse(payload);
          } catch {
            continue;
          }

          if (parsed.error) throw new Error(parsed.error);

          let changed = false;
          if (parsed.thought) {
            fullThought += parsed.thought;
            changed = true;
          }
          if (parsed.text) {
            fullText += parsed.text;
            changed = true;
          }
          if (Array.isArray(parsed.sources)) {
            collectedSources = parsed.sources;
            changed = true;
          }

          if (changed || parsed.thinking) {
            setChats((prev) =>
              prev.map((c) =>
                c.id !== targetChatId
                  ? c
                  : {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id !== assistantMsgId
                          ? m
                          : {
                              ...m,
                              text: fullText,
                              thought: fullThought,
                              sources: collectedSources,
                              isThinking: (Boolean(parsed.thinking) || Boolean(fullThought)) && !fullText,
                            }
                      ),
                    }
              )
            );
            if (stickToBottomRef.current) {
              requestAnimationFrame(() => scrollToBottom(false));
            }
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        if (!fullText) fullText = "—";
      } else {
        const errMsg = err instanceof Error ? err.message : "Error";
        fullText = fullText ? `${fullText}\n\n⚠️ ${errMsg}` : `⚠️ ${errMsg}`;
      }
    } finally {
      setChats((prev) =>
        prev.map((c) =>
          c.id !== targetChatId
            ? c
            : {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) =>
                  m.id !== assistantMsgId
                    ? m
                    : {
                        ...m,
                        text: fullText || "—",
                        sources: collectedSources,
                        isStreaming: false,
                        isThinking: false,
                      }
                ),
              }
        )
      );
      setIsGenerating(false);
      abortRef.current = null;

      if (voiceSettings.autoSpeak && fullText && !fullText.startsWith("⚠️") && fullText !== "—") {
        ttsPlayer.speak({
          itemKey: assistantMsgId,
          rawText: fullText,
          voiceSettings,
          onError: showToast,
        });
      }
    }
  };

  const handleSend = async (overrideText?: string) => {
    if (isGenerating) {
      abortRef.current?.abort();
      return;
    }

    const text = (typeof overrideText === "string" ? overrideText : promptInput).trim();
    const imagesToSend = typeof overrideText === "string" ? [] : pendingImages;
    if (!text && imagesToSend.length === 0) return;

    ttsPlayer.stop();

    const userMsg: ChatMessage = {
      id: genId("msg"),
      role: "user",
      text,
      images: imagesToSend.length ? imagesToSend : undefined,
      createdAt: Date.now(),
    };

    const assistantMsg: ChatMessage = {
      id: genId("msg"),
      role: "assistant",
      text: "",
      thought: "",
      sources: [],
      isStreaming: true,
      isThinking: true,
      createdAt: Date.now(),
    };

    let targetChatId = activeChatId;
    let historyForApi: ChatMessage[] = [];

    if (!targetChatId || !activeChat) {
      const newChat: ChatSession = {
        id: genId("chat"),
        title: (text || "Rasm").slice(0, 46),
        pinned: false,
        updatedAt: Date.now(),
        messages: [userMsg, assistantMsg],
      };
      targetChatId = newChat.id;
      historyForApi = [userMsg];
      setChats((prev) => [newChat, ...prev]);
      setActiveChatId(newChat.id);
    } else {
      historyForApi = [...activeChat.messages, userMsg];
      setChats((prev) =>
        prev.map((c) =>
          c.id !== targetChatId
            ? c
            : {
                ...c,
                updatedAt: Date.now(),
                messages: [...c.messages, userMsg, assistantMsg],
              }
        )
      );
    }

    if (typeof overrideText !== "string") {
      setPromptInput("");
      setPendingImages([]);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    }

    requestAnimationFrame(() => scrollToBottom(true));
    await streamCompletion(targetChatId, historyForApi, assistantMsg.id);
  };

  const handleRegenerate = async (assistantIndex: number) => {
    if (isGenerating || !activeChat) return;
    ttsPlayer.stop();

    const truncated = activeChat.messages.slice(0, assistantIndex);
    const hasUser = truncated.some((m) => m.role === "user");
    if (!hasUser) return;

    const assistantMsg: ChatMessage = {
      id: genId("msg"),
      role: "assistant",
      text: "",
      thought: "",
      sources: [],
      isStreaming: true,
      isThinking: true,
      createdAt: Date.now(),
    };

    setChats((prev) =>
      prev.map((c) =>
        c.id !== activeChat.id
          ? c
          : {
              ...c,
              updatedAt: Date.now(),
              messages: [...truncated, assistantMsg],
            }
      )
    );

    await streamCompletion(activeChat.id, truncated, assistantMsg.id);
  };

  const toggleVoiceRecording = async () => {
    if (isTranscribing) return;

    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      showToast("Brauzerda mikrofon qo'llab-quvvatlanmaydi");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/webm";

      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      recordedChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(recordedChunksRef.current, { type: preferredMime });
        if (blob.size < 400) return;

        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result || "");
              resolve(res.split(",")[1] || "");
            };
            reader.onerror = () => reject(new Error("Read error"));
            reader.readAsDataURL(blob);
          });

          const resp = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: preferredMime.split(";")[0],
              lang,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || "Transcription failed");
          if (data.text) {
            setPromptInput((prev) => {
              const next = prev ? `${prev} ${data.text}` : data.text;
              setTimeout(() => resizeTextarea(textareaRef.current), 10);
              return next;
            });
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Ovozni tanib bo'lmadi");
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      showToast("Mikrofonga ruxsat berilmadi");
      setIsRecording(false);
    }
  };

  const handleCopy = (text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(t.copied);
  };

  const handleSelectAccount = (acc: UserAccount) => {
    setAccount(acc);
    saveJSON(STORAGE_KEYS.account, acc);
    if (acc.email || acc.name) {
      const updated = [
        acc,
        ...savedAccounts.filter((x) => x.email !== acc.email || x.name !== acc.name),
      ].slice(0, 5);
      setSavedAccounts(updated);
      saveJSON(STORAGE_KEYS.accountsList, updated);
    }
  };

  const handleExportChats = () => {
    const blob = new Blob([JSON.stringify(chats, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "abdulaziz-ai-chats.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.settingsLabels.exportedToast);
  };

  const hasPromptContent = promptInput.trim().length > 0 || pendingImages.length > 0;

  return (
    <div className="flex w-full h-[100dvh] overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/55 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Sidebar"
        className={`fixed md:static inset-y-0 left-0 z-40 flex flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] transition-all duration-200 ${
          mobileSidebarOpen ? "translate-x-0 w-[276px]" : "-translate-x-full md:translate-x-0"
        } ${sidebarCollapsed ? "md:w-0 md:overflow-hidden md:border-r-0" : "md:w-[276px]"} shrink-0`}
      >
        <div className="p-3.5 pb-2 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5 font-semibold text-[15px] tracking-tight whitespace-nowrap shrink-0">
              <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4285f4] via-[#9b72cb] to-[#d96570] text-white inline-flex items-center justify-center shadow-sm">
                <Sparkles className="w-4 h-4" />
              </span>
              <span>Abdulaziz AI</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowSearchBar((v) => !v);
                  if (showSearchBar) setSearchQuery("");
                }}
                title={t.searchPlaceholder}
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 768) setMobileSidebarOpen(false);
                  else setSidebarCollapsed(true);
                }}
                title="Collapse"
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          </div>

          <nav className="space-y-0.5">
            <button
              type="button"
              onClick={startNewChat}
              className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap"
            >
              <PenSquare className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <span>{t.newChat}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                setNotesOpen(true);
              }}
              className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <span>{t.notes}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                setSettingsOpen(true);
              }}
              className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <span>{t.settings}</span>
            </button>
          </nav>
        </div>

        {showSearchBar && (
          <div className="px-3.5 pb-2">
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs outline-none focus:border-[var(--text-secondary)]"
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 py-2 custom-scroll">
          <div className="flex items-center justify-between px-2 pb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <span>{filterPinnedOnly ? t.pinnedOnly : t.all}</span>
            <button
              type="button"
              onClick={() => setFilterPinnedOnly((v) => !v)}
              title={t.pinnedOnly}
              className={`w-6 h-6 rounded-md inline-flex items-center justify-center transition-colors ${
                filterPinnedOnly
                  ? "text-[var(--text-primary)] bg-[var(--bg-hover)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
            </button>
          </div>

          {visibleChats.length === 0 ? (
            <div className="px-3 py-3 text-xs text-[var(--text-secondary)]">{t.noChats}</div>
          ) : (
            <div className="space-y-0.5">
              {visibleChats.map((chat) => {
                const isActive = chat.id === activeChatId;
                return (
                  <div
                    key={chat.id}
                    onClick={() => {
                      setActiveChatId(chat.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`group flex items-center justify-between gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl text-[13.5px] cursor-pointer border transition-colors ${
                      isActive
                        ? "bg-[var(--bg-elevated)] border-[var(--border-subtle)] font-medium"
                        : "border-transparent hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <span className="truncate flex-1">
                      {chat.pinned ? "• " : ""}
                      {chat.title || t.newChat}
                    </span>
                    <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setChats((prev) =>
                            prev.map((c) =>
                              c.id === chat.id ? { ...c, pinned: !c.pinned } : c
                            )
                          );
                        }}
                        title={chat.pinned ? t.unpin : t.pin}
                        className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-black/10 dark:hover:bg-white/10 hover:text-[var(--text-primary)]"
                      >
                        <Pin
                          className={`w-3.5 h-3.5 ${chat.pinned ? "fill-current" : ""}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTargetChat(chat);
                        }}
                        title={t.deleteBtn}
                        className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Language Switcher */}
        <div className="px-3 py-2 border-t border-[var(--border-subtle)]">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            {(
              [
                { code: "ru", label: "Рус" },
                { code: "uz", label: "O'zb" },
                { code: "en", label: "Eng" },
              ] as Array<{ code: Lang; label: string }>
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`h-7 rounded-lg text-xs font-medium transition-colors ${
                  lang === item.code
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Account Footer */}
        <div className="p-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMobileSidebarOpen(false);
              setAccountOpen(true);
            }}
            className="flex-1 min-w-0 h-11 px-2.5 rounded-xl flex items-center gap-2.5 hover:bg-[var(--bg-hover)] transition-colors text-left"
          >
            <span className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center justify-center overflow-hidden shrink-0">
              {account?.photoUrl ? (
                <img
                  src={account.photoUrl}
                  alt={account.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                (account?.name || account?.email || t.guest).charAt(0).toUpperCase()
              )}
            </span>
            <span className="min-w-0 flex flex-col">
              <span className="text-xs font-semibold truncate">
                {account ? account.name || account.email : t.guest}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] truncate">
                {account ? account.email || "Abdulaziz AI" : t.signInSub}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileSidebarOpen(false);
              setSettingsOpen(true);
            }}
            title={t.settings}
            className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Stage */}
      <main className="flex-1 min-w-0 h-full flex flex-col relative bg-[var(--bg-app)]">
        {/* Top Bar: 3 clean zones */}
        <header className="h-14 px-4 flex items-center justify-between gap-4 shrink-0 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) setMobileSidebarOpen(true);
                else setSidebarCollapsed((v) => !v);
              }}
              title="Menu"
              className={`w-9 h-9 rounded-xl inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] ${
                !sidebarCollapsed ? "md:hidden" : ""
              }`}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-base font-semibold tracking-tight whitespace-nowrap shrink-0">
              Abdulaziz AI
            </span>
          </div>

          {/* Thinking Mode Segmented Control */}
          <div
            role="group"
            aria-label="Thinking Mode"
            className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0"
          >
            {(
              [
                { id: "fast", label: t.modeFast },
                { id: "balanced", label: t.modeBalanced },
                { id: "deep", label: t.modeDeep },
              ] as Array<{ id: ThinkingMode; label: string }>
            ).map((opt) => {
              const active = aiPrefs.thinkingMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAiPrefs((p) => ({ ...p, thinkingMode: opt.id }))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                    active
                      ? "bg-[var(--bg-app)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.id === "deep" && <Brain className="w-3 h-3" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Empty Welcome Screen or Messages */}
        {!activeChat || activeChat.messages.length === 0 ? (
          <section className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-5 py-8 custom-scroll">
            <div className="max-w-[680px] w-full text-center">
              <h1 className="text-[clamp(1.9rem,4.4vw,2.85rem)] font-semibold tracking-tight text-balance bg-gradient-to-r from-[#8ab4f8] via-[#c58af9] to-[#f28b82] bg-clip-text text-transparent">
                {t.welcome}
              </h1>
            </div>
          </section>
        ) : (
          <section
            ref={messagesScrollRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto px-4 py-5 custom-scroll"
          >
            <div className="max-w-[780px] mx-auto space-y-6">
              {activeChat.messages.map((msg, idx) =>
                msg.role === "user" ? (
                  <div key={msg.id} className="flex flex-col items-end">
                    <div className="max-w-[85%] sm:max-w-[600px] px-4 py-3 rounded-2xl bg-[var(--bg-user-msg)] text-[var(--text-primary)] space-y-2">
                      {msg.images && msg.images.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.images.map((im, i) => (
                            <img
                              key={i}
                              src={im.dataUrl}
                              alt="attachment"
                              className="max-w-[210px] max-h-[210px] rounded-xl object-cover border border-[var(--border-subtle)]"
                            />
                          ))}
                        </div>
                      )}
                      {msg.text && (
                        <div className="whitespace-pre-wrap break-words text-[var(--chat-font-size)]">
                          {msg.text}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4285f4] via-[#9b72cb] to-[#d96570] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      {(msg.thought || (msg.isStreaming && !msg.text)) && (
                        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedThoughts((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
                          >
                            <span className="inline-flex items-center gap-2 font-medium">
                              <Brain
                                className={`w-3.5 h-3.5 ${
                                  msg.isStreaming && !msg.text ? "animate-pulse text-[var(--accent)]" : ""
                                }`}
                              />
                              <span>
                                {msg.isStreaming && !msg.text ? t.thinkingStatus : t.thoughtTitle}
                              </span>
                            </span>
                            {msg.thought && (
                              expandedThoughts[msg.id] ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )
                            )}
                          </button>
                          {msg.thought && (expandedThoughts[msg.id] || (msg.isStreaming && !msg.text)) && (
                            <div className="px-3 pb-2.5 pt-1 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto custom-scroll">
                              {msg.thought}
                            </div>
                          )}
                        </div>
                      )}

                      {msg.text ? (
                        <MarkdownView
                          text={msg.text}
                          copyLabel={t.copy}
                          copiedLabel={t.copied}
                        />
                      ) : null}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-[var(--text-secondary)]">
                          {msg.sources.slice(0, 4).map((src, sIdx) => (
                            <a
                              key={sIdx}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] underline underline-offset-2"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[200px]">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      )}

                      {!msg.isStreaming && msg.text && (
                        <div className="flex items-center gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              ttsPlayer.speak({
                                itemKey: msg.id,
                                rawText: msg.text,
                                voiceSettings,
                                onError: showToast,
                              })
                            }
                            className={`h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs transition-colors ${
                              speakingKey === msg.id
                                ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {speakingKey === msg.id ? (
                              speakingPhase === "loading" ? (
                                <>
                                  <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                                  <span>{t.loadingVoice}</span>
                                </>
                              ) : (
                                <>
                                  <Square className="w-3 h-3 fill-current" />
                                  <span>{t.stop}</span>
                                </>
                              )
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>{t.listen}</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopy(msg.text)}
                            className="h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{t.copy}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRegenerate(idx)}
                            className="h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            <span>{t.retry}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          </section>
        )}

        {/* Scroll to Bottom Button */}
        {showScrollBottom && activeChat && activeChat.messages.length > 0 && (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            aria-label="Scroll to bottom"
            className="absolute right-5 bottom-28 z-20 w-9 h-9 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-lg inline-flex items-center justify-center hover:bg-[var(--bg-hover)]"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        )}

        {/* Composer */}
        <footer className="px-4 pt-2 pb-3 bg-[var(--bg-app)] shrink-0">
          <div className="max-w-[780px] mx-auto rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 pl-3.5 shadow-lg focus-within:border-[var(--text-secondary)] transition-colors space-y-2">
            {pendingImages.length > 0 && (
              <div className="flex flex-wrap gap-2 px-1 pt-1">
                {pendingImages.map((img, i) => (
                  <div
                    key={i}
                    className="relative w-14 h-14 rounded-xl overflow-hidden border border-[var(--border-subtle)]"
                  >
                    <img
                      src={img.dataUrl}
                      alt="pending"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPendingImages((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/75 text-white text-xs flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  if (e.target.files) handleImageFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={t.attachImage}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] shrink-0"
              >
                <Plus className="w-5 h-5" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={promptInput}
                onChange={(e) => {
                  setPromptInput(e.target.value);
                  resizeTextarea(e.target);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                onPaste={(e) => {
                  const files: File[] = [];
                  for (const it of Array.from(e.clipboardData?.items || [])) {
                    if (it.kind === "file" && it.type.startsWith("image/")) {
                      const f = it.getAsFile();
                      if (f) files.push(f);
                    }
                  }
                  if (files.length) handleImageFiles(files);
                }}
                placeholder={isTranscribing ? t.transcribingStatus : t.inputPlaceholder}
                className="flex-1 min-h-[38px] max-h-[180px] py-2 px-1 bg-transparent outline-none resize-none text-[15px] leading-snug text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
              />

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setAiPrefs((p) => ({ ...p, useGoogleSearch: !p.useGoogleSearch }))
                  }
                  title={t.webSearch}
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                    aiPrefs.useGoogleSearch
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Globe className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setVoiceSettings((v) => ({ ...v, autoSpeak: !v.autoSpeak }))
                  }
                  title={t.autoVoice}
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                    voiceSettings.autoSpeak
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {voiceSettings.autoSpeak ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  disabled={isTranscribing}
                  title={t.voiceInput}
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                    isRecording
                      ? "bg-[var(--danger-bg)] text-[var(--danger)] animate-pulse"
                      : isTranscribing
                        ? "opacity-60 text-[var(--text-secondary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!isGenerating && !hasPromptContent}
                  title={isGenerating ? t.stop : t.send}
                  className="w-10 h-10 rounded-full bg-[var(--text-primary)] text-[var(--bg-app)] inline-flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-opacity"
                >
                  {isGenerating ? (
                    <Square className="w-4 h-4 fill-current" />
                  ) : (
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  )}
                </button>
              </div>
            </div>
          </div>
          <div className="max-w-[780px] mx-auto mt-1.5 text-center text-[11.5px] text-[var(--text-secondary)]">
            {t.disclaimer}
          </div>
        </footer>
      </main>

      {/* Modals */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        t={t}
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onChangeTheme={setTheme}
        aiPrefs={aiPrefs}
        onUpdateAiPrefs={(patch) => setAiPrefs((p) => ({ ...p, ...patch }))}
        voiceSettings={voiceSettings}
        onUpdateVoiceSettings={(patch) => setVoiceSettings((v) => ({ ...v, ...patch }))}
        account={account}
        chats={chats}
        onClearHistory={() => {
          setChats([]);
          setActiveChatId(null);
          showToast(t.settingsLabels.historyCleared);
        }}
        onExportChats={handleExportChats}
        speakingKey={speakingKey}
        speakingPhase={speakingPhase}
      />

      <AccountModal
        isOpen={accountOpen}
        onClose={() => setAccountOpen(false)}
        t={t}
        account={account}
        savedAccounts={savedAccounts}
        onSelectAccount={handleSelectAccount}
        onSignOut={() => {
          setAccount(null);
          localStorage.removeItem(STORAGE_KEYS.account);
        }}
        onToast={showToast}
      />

      <NotesModal
        isOpen={notesOpen}
        onClose={() => setNotesOpen(false)}
        t={t}
        notes={notes}
        onAddNote={(txt) =>
          setNotes((prev) => [{ id: genId("note"), text: txt, createdAt: Date.now() }, ...prev])
        }
        onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
        onSendToChat={(txt) => handleSend(txt)}
      />

      {/* Delete Chat Confirm Modal */}
      {deleteTargetChat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTargetChat(null);
          }}
        >
          <div className="w-full max-w-[400px] rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 shadow-2xl space-y-4">
            <div className="text-base font-semibold">{t.deleteBtn}</div>
            <p className="text-sm text-[var(--text-secondary)]">
              {t.deleteConfirm} («{deleteTargetChat.title}»)
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTargetChat(null)}
                className="h-10 px-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm font-medium"
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  const delId = deleteTargetChat.id;
                  setChats((prev) => {
                    const remaining = prev.filter((c) => c.id !== delId);
                    if (activeChatId === delId) {
                      setActiveChatId(remaining.length ? remaining[0].id : null);
                    }
                    return remaining;
                  });
                  setDeleteTargetChat(null);
                }}
                className="h-10 px-4 rounded-xl bg-[var(--danger-bg)] text-[var(--danger)] text-sm font-semibold"
              >
                {t.deleteBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium shadow-xl pointer-events-none">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
