export type ScreenId =
  | "home"
  | "chat"
  | "voice"
  | "vision"
  | "coding"
  | "creator"
  | "tools"
  | "memory"
  | "settings";

export type PersonalityMode = "girlfriend" | "assistant" | "jarvis";
export type LanguageCode = "auto" | "en" | "hi" | "or";
export type GeminiModelId = "gemini-helium" | "gemini-3.5-flash-lite";

export type ToolId =
  | "search"
  | "weather"
  | "translate"
  | "youtube"
  | "document"
  | "browser"
  | "calculator"
  | "notes"
  | "reminders"
  | "tasks"
  | "calendar"
  | "email"
  | "whatsapp"
  | "commands"
  | "background"
  | "launcher"
  | "guardian";

export interface SuggestedAction {
  type: "youtube" | "youtube_music" | "note" | "reminder" | "task" | "app_link" | "tool";
  label: string;
  value: string;
  url?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: PersonalityMode;
  autoSwitched?: boolean;
  timestamp: string;
  suggestedActions?: SuggestedAction[];
}

export interface MemoryItem {
  id: string;
  category: "identity" | "preference" | "instruction" | "project" | "conversation" | "personal";
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface ReminderItem {
  id: string;
  text: string;
  dueLabel: string;
  done: boolean;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  priority: "high" | "medium" | "low";
  done: boolean;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  notes: string;
}

export interface CustomVoiceCommand {
  id: string;
  phrase: string;
  actionType: "prompt" | "youtube" | "tool" | "note";
  payload: string;
  protected: boolean;
}

export interface BackgroundJob {
  id: string;
  title: string;
  detail: string;
  status: "queued" | "running" | "completed" | "failed";
  progress: number;
  createdAt: string;
  result?: string;
}

export interface VisionElement {
  label: string;
  kind: string;
  description: string;
  x: number;
  y: number;
}

export interface VisionResult {
  summary: string;
  readableText: string[];
  suggestedAction: string;
  elements: VisionElement[];
}

export interface MoonSettings {
  nickname: string;
  defaultPersonality: PersonalityMode;
  autoSwitchPersonality: boolean;
  language: LanguageCode;
  model: GeminiModelId;
  customPrompt: string;
  voiceName: string;
  useRealisticVoice: boolean;
  ttsVoice: "Kore" | "Zephyr";
  voiceRate: number;
  voicePitch: number;
  autoSpeakReplies: boolean;
  continuousVoiceMode: boolean;
  memoryEnabled: boolean;
  saveHistory: boolean;
  guardianEnabled: boolean;
  guardianPin: string;
  guardianSecurityLevel: "standard" | "strict";
  backgroundNotifications: boolean;
  reducedMotion: boolean;
}

export interface MoonAppData {
  settings: MoonSettings;
  messages: ChatMessage[];
  memories: MemoryItem[];
  notes: NoteItem[];
  reminders: ReminderItem[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  voiceCommands: CustomVoiceCommand[];
  backgroundJobs: BackgroundJob[];
}

export const MOON_AVATAR_URL = "/src/assets/images/moon_avatar_portrait_1798046402248.jpg";
export const MOON_BACKDROP_URL = "/src/assets/images/moon_hero_backdrop_1798046401863.jpg";
export const MOON_VISION_SAMPLE_URL = "/src/assets/images/moon_vision_sample_1798046403451.jpg";
