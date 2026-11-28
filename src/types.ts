export type Lang = "uz" | "ru" | "en";
export type Theme = "dark" | "light";
export type ThinkingMode = "fast" | "balanced" | "deep";
export type TtsQuality = "fast" | "studio";
export type ResponseStyle = "balanced" | "concise" | "detailed" | "coder";

export interface AttachedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  thought?: string;
  images?: AttachedImage[];
  sources?: GroundingSource[];
  isStreaming?: boolean;
  isThinking?: boolean;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  title: string;
  pinned: boolean;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface NoteItem {
  id: string;
  text: string;
  createdAt: number;
}

export interface UserAccount {
  name: string;
  email: string;
  photoUrl?: string;
  backupEmail?: string;
}

export interface VoiceSettings {
  perLang: Record<Lang, string>;
  rate: number;
  quality: TtsQuality;
  autoSpeak: boolean;
}

export interface AiPrefs {
  style: ResponseStyle;
  customInstructions: string;
  useGoogleSearch: boolean;
  thinkingMode: ThinkingMode;
  fontSize: number;
  location: string;
}
