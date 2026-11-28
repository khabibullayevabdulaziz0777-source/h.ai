import React, { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Download,
  Globe,
  MapPin,
  Play,
  Sparkles,
  Square,
  Sun,
  Trash2,
  User,
  Volume2,
  X,
} from "lucide-react";
import type { TranslationPack } from "../i18n";
import type {
  AiPrefs,
  ChatSession,
  Lang,
  ResponseStyle,
  Theme,
  TtsQuality,
  UserAccount,
  VoiceSettings,
} from "../types";
import { VOICE_OPTIONS, ttsPlayer, type SpeakPhase } from "../utils/ttsPlayer";

type SubView = "main" | "limits" | "plus" | "personal" | "voice" | "theme" | "location" | "history";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  t: TranslationPack;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  theme: Theme;
  onChangeTheme: (theme: Theme) => void;
  aiPrefs: AiPrefs;
  onUpdateAiPrefs: (patch: Partial<AiPrefs>) => void;
  voiceSettings: VoiceSettings;
  onUpdateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  account: UserAccount | null;
  chats: ChatSession[];
  onClearHistory: () => void;
  onExportChats: () => void;
  speakingKey: string | null;
  speakingPhase: SpeakPhase;
}

const VOICE_TEST_SAMPLES: Array<{ code: Lang; title: string; sample: string }> = [
  {
    code: "uz",
    title: "O'zbekcha ovoz",
    sample: "Assalomu alaykum! Men Abdulaziz AI, sof o'zbek tilida aniq va ravon gapiraman.",
  },
  {
    code: "ru",
    title: "Русский голос",
    sample: "Привет! Я Abdulaziz AI, говорю на чистом русском языке быстро и выразительно.",
  },
  {
    code: "en",
    title: "English voice",
    sample: "Hello! I am Abdulaziz AI, speaking clear, natural English with smooth pacing.",
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  t,
  lang,
  onChangeLang,
  theme,
  onChangeTheme,
  aiPrefs,
  onUpdateAiPrefs,
  voiceSettings,
  onUpdateVoiceSettings,
  account,
  chats,
  onClearHistory,
  onExportChats,
  speakingKey,
  speakingPhase,
}) => {
  const [subView, setSubView] = useState<SubView>("main");

  if (!isOpen) return null;

  const s = t.settingsLabels;
  const totalMsgs = chats.reduce((acc, c) => acc + c.messages.length, 0);

  const handleClose = () => {
    ttsPlayer.stop();
    setSubView("main");
    onClose();
  };

  const renderHeaderTitle = () => {
    switch (subView) {
      case "limits":
        return s.limits;
      case "plus":
        return s.plus;
      case "personal":
        return s.personalAi;
      case "voice":
        return s.voiceAndLang;
      case "theme":
        return s.themeAndLang;
      case "location":
        return s.location;
      case "history":
        return s.history;
      default:
        return t.settings;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[460px] max-h-[88dvh] flex flex-col rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            {subView !== "main" && (
              <button
                type="button"
                onClick={() => {
                  ttsPlayer.stop();
                  setSubView("main");
                }}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                aria-label={s.back}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {renderHeaderTitle()}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 custom-scroll">
          {subView === "main" && (
            <>
              <div className="px-2 pt-1 text-xs font-medium text-[var(--text-secondary)]">
                {s.accountGroup}
              </div>
              <button
                type="button"
                onClick={() => setSubView("limits")}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.limits}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>
              <button
                type="button"
                onClick={() => setSubView("plus")}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.plus}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>

              <div className="px-2 pt-2 text-xs font-medium text-[var(--text-secondary)]">
                {s.prefsGroup}
              </div>
              <button
                type="button"
                onClick={() => setSubView("personal")}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <User className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.personalAi}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>
              <button
                type="button"
                onClick={() => setSubView("voice")}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Volume2 className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.voiceAndLang}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>
              <button
                type="button"
                onClick={() => setSubView("theme")}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Sun className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.themeAndLang}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>

              <div className="px-2 pt-2 text-xs font-medium text-[var(--text-secondary)]">
                {s.dataGroup}
              </div>
              <button
                type="button"
                onClick={onExportChats}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Download className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.exportChats}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSubView("location")}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.location}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>
              <button
                type="button"
                onClick={() => setSubView("history")}
                className="w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm hover:bg-[var(--bg-hover)] transition-colors"
              >
                <span className="flex items-center gap-3">
                  <Trash2 className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>{s.history}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>
            </>
          )}

          {subView === "limits" && (
            <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
              <div className="font-semibold text-sm">
                {account ? account.name || account.email : t.guest}
              </div>
              <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                Chatlar: {chats.length} · Xabarlar: {totalMsgs}
              </div>
            </div>
          )}

          {subView === "plus" && (
            <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2 text-sm">
              <div className="font-semibold">Abdulaziz AI (Gemini 4 Hydrogen + 3.8 TTS)</div>
              <ul className="text-xs text-[var(--text-secondary)] space-y-1.5 list-disc pl-4">
                <li>Tezkor va chuqur fikrlash rejimlari (Fast / Smart / Deep)</li>
                <li>O'zbek, rus va ingliz tillarida jonli oqimli ovoz (Streaming PCM TTS)</li>
                <li>Google Qidiruv integratsiyasi va rasm tahlili</li>
                <li>Gemini 3.5 Transcribe orqali aniq ovozli kiritish</li>
              </ul>
            </div>
          )}

          {subView === "personal" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {s.styleLabel}
                </label>
                <select
                  value={aiPrefs.style}
                  onChange={(e) =>
                    onUpdateAiPrefs({ style: e.target.value as ResponseStyle })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
                >
                  <option value="balanced">{s.styleBalanced}</option>
                  <option value="concise">{s.styleConcise}</option>
                  <option value="detailed">{s.styleDetailed}</option>
                  <option value="coder">{s.styleCoder}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {s.customInstrLabel}
                </label>
                <textarea
                  rows={4}
                  value={aiPrefs.customInstructions}
                  onChange={(e) => onUpdateAiPrefs({ customInstructions: e.target.value })}
                  placeholder={s.customInstrPlaceholder}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none resize-none"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Globe className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                  <div>
                    <div className="text-sm font-medium">{s.searchTitle}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{s.searchDesc}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateAiPrefs({ useGoogleSearch: !aiPrefs.useGoogleSearch })}
                  className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${
                    aiPrefs.useGoogleSearch
                      ? "bg-[var(--text-primary)]"
                      : "bg-neutral-500/40"
                  }`}
                  aria-pressed={aiPrefs.useGoogleSearch}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full transition-transform ${
                      aiPrefs.useGoogleSearch
                        ? "translate-x-5 bg-[var(--bg-app)]"
                        : "bg-white"
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {subView === "voice" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {s.voiceQuality}
                </label>
                <select
                  value={voiceSettings.quality}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ quality: e.target.value as TtsQuality })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
                >
                  <option value="fast">{s.voiceFast}</option>
                  <option value="studio">{s.voiceStudio}</option>
                </select>
              </div>

              {VOICE_TEST_SAMPLES.map((item) => {
                const testKey = `voice-test-${item.code}`;
                const isTesting = speakingKey === testKey;
                return (
                  <div key={item.code} className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      {item.title}
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={voiceSettings.perLang[item.code] || "Kore"}
                        onChange={(e) =>
                          onUpdateVoiceSettings({
                            perLang: {
                              ...voiceSettings.perLang,
                              [item.code]: e.target.value,
                            },
                          })
                        }
                        className="flex-1 px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
                      >
                        {VOICE_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          ttsPlayer.speak({
                            itemKey: testKey,
                            rawText: item.sample,
                            voiceSettings,
                            forcedLang: item.code,
                          })
                        }
                        className="h-10 px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 text-xs font-medium shrink-0"
                        title={s.testVoice}
                      >
                        {isTesting ? (
                          speakingPhase === "loading" ? (
                            <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                          ) : (
                            <Square className="w-3.5 h-3.5 fill-current" />
                          )
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)]">
                  <span>{s.speechRate}</span>
                  <span className="tabular-nums">{voiceSettings.rate.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  value={voiceSettings.rate}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ rate: parseFloat(e.target.value) })
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">{s.autoSpeakLabel}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{s.autoSpeakDesc}</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateVoiceSettings({ autoSpeak: !voiceSettings.autoSpeak })
                  }
                  className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${
                    voiceSettings.autoSpeak
                      ? "bg-[var(--text-primary)]"
                      : "bg-neutral-500/40"
                  }`}
                  aria-pressed={voiceSettings.autoSpeak}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full transition-transform ${
                      voiceSettings.autoSpeak
                        ? "translate-x-5 bg-[var(--bg-app)]"
                        : "bg-white"
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {subView === "theme" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {s.themeLabel}
                </label>
                <select
                  value={theme}
                  onChange={(e) => onChangeTheme(e.target.value as Theme)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
                >
                  <option value="dark">{s.themeDark}</option>
                  <option value="light">{s.themeLight}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {s.uiLangLabel}
                </label>
                <select
                  value={lang}
                  onChange={(e) => onChangeLang(e.target.value as Lang)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
                >
                  <option value="uz">O'zbekcha</option>
                  <option value="ru">Русский</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)]">
                  <span>{s.fontSizeLabel}</span>
                  <span className="tabular-nums">{aiPrefs.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={13}
                  max={18}
                  step={1}
                  value={aiPrefs.fontSize}
                  onChange={(e) => onUpdateAiPrefs({ fontSize: parseInt(e.target.value, 10) })}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
            </div>
          )}

          {subView === "location" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                {s.locationLabel}
              </label>
              <input
                type="text"
                value={aiPrefs.location}
                onChange={(e) => onUpdateAiPrefs({ location: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
              />
            </div>
          )}

          {subView === "history" && (
            <button
              type="button"
              onClick={() => {
                onClearHistory();
                handleClose();
              }}
              className="w-full h-11 rounded-xl bg-[var(--danger-bg)] text-[var(--danger)] text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              {s.clearHistory}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
