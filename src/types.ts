export type WorkspaceView =
  | "chat"
  | "video"
  | "games"
  | "slides"
  | "studio"
  | "write"
  | "analyze"
  | "code"
  | "plans";

export interface ImageAttachmentData {
  mimeType: string;
  data: string; // base64 without data URL prefix
  previewUrl: string;
  fileName: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  attachmentPreview?: {
    mimeType: string;
    previewUrl: string;
    fileName: string;
  };
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  lastInteractionId?: string;
  updatedAt: number;
  mode: WorkspaceView;
}

export type RewriteTone = "formal" | "casual" | "concise" | "persuasive";
export type CodeTask = "explain" | "review" | "refactor";

export interface RewriteResult {
  result: string;
  notes: string[];
}

export interface SummarizeResult {
  headline: string;
  summary: string;
  keyPoints: string[];
  actionItems: string[];
}

export interface CodeToolResult {
  summary: string;
  language: string;
  improvedCode: string;
  notes: string[];
}

export type SlideTheme = "mono" | "dark" | "silver" | "contrast";

export interface SlideItem {
  title: string;
  kicker: string;
  body: string;
  bullets: string[];
  highlightStat?: string;
  layout: "cover" | "points" | "stat" | "closing";
}

export interface SlideDeck {
  id: string;
  deckTitle: string;
  subtitle: string;
  theme: SlideTheme;
  slides: SlideItem[];
  createdAt: number;
}

export type CreationKind = "game" | "website" | "quiz" | "flashcards" | "tool" | "other";

export interface SavedCreation {
  id: string;
  kind: CreationKind;
  title: string;
  prompt: string;
  html: string;
  description: string;
  createdAt: number;
}

export interface VideoEditPreset {
  name: string;
  note: string;
  grayscale: number; // 0..100
  contrast: number; // 50..200
  brightness: number; // 50..160
  saturate: number; // 0..200
  sepia: number; // 0..100
  blur: number; // 0..8
  vignette: number; // 0..100
  speed: number; // 0.5..2
  zoom: number; // 1..1.35
  overlayTitle: string;
  overlaySubtitle: string;
}

export interface SavedVideoScene {
  id: string;
  title: string;
  description: string;
  prompt: string;
  aspect: "16:9" | "9:16";
  html: string;
  createdAt: number;
}
