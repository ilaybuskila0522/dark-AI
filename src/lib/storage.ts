import type { Conversation, SavedCreation, SavedVideoScene, SlideDeck } from "../types.ts";

const CONVERSATIONS_KEY = "machshava_conversations_v1";
const THEME_KEY = "machshava_theme_v1";
const CREATIONS_KEY = "drak_creations_v1";
const DECKS_KEY = "drak_decks_v1";
const VIDEOS_KEY = "drak_videos_v1";

export function loadConversations(): Conversation[] {
  try {
    const raw = window.localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c): c is Conversation =>
          !!c &&
          typeof c === "object" &&
          typeof c.id === "string" &&
          typeof c.title === "string" &&
          Array.isArray(c.messages),
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    const sanitized = conversations.slice(0, 40).map((conv) => ({
      ...conv,
      messages: conv.messages.map((msg) =>
        msg.attachmentPreview
          ? {
              ...msg,
              attachmentPreview: {
                ...msg.attachmentPreview,
                previewUrl: "",
              },
            }
          : msg,
      ),
    }));
    window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCreations(): SavedCreation[] {
  try {
    const raw = window.localStorage.getItem(CREATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedCreation => !!item && typeof item.id === "string" && typeof item.html === "string")
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch {
    return [];
  }
}

export function saveCreations(items: SavedCreation[]): void {
  try {
    window.localStorage.setItem(CREATIONS_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDecks(): SlideDeck[] {
  try {
    const raw = window.localStorage.getItem(DECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((d): d is SlideDeck => !!d && typeof d.id === "string" && Array.isArray(d.slides))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch {
    return [];
  }
}

export function saveDecks(decks: SlideDeck[]): void {
  try {
    window.localStorage.setItem(DECKS_KEY, JSON.stringify(decks.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadVideoScenes(): SavedVideoScene[] {
  try {
    const raw = window.localStorage.getItem(VIDEOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is SavedVideoScene => !!v && typeof v.id === "string" && typeof v.html === "string")
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch {
    return [];
  }
}

export function saveVideoScenes(items: SavedVideoScene[]): void {
  try {
    window.localStorage.setItem(VIDEOS_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadTheme(): "light" | "dark" {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Ignore storage read errors
  }
  return "light";
}

export function saveTheme(theme: "light" | "dark"): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage write errors
  }
}

export function formatRelativeDate(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "עכשיו";
  if (diffMin < 60) return `לפני ${diffMin} דק׳`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `לפני ${diffHours} שע׳`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "אתמול";
  if (diffDays < 7) return `לפני ${diffDays} ימים`;
  return new Date(timestamp).toLocaleDateString("he-IL", {
    day: "numeric",
    month: "short",
  });
}
