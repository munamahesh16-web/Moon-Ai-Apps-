import { MoonAppData, MoonSettings } from "../types/moon";

const STORAGE_KEY = "your_moon_ai_state_v1";

export const DEFAULT_SETTINGS: MoonSettings = {
  nickname: "Mahesh",
  defaultPersonality: "girlfriend",
  autoSwitchPersonality: true,
  language: "auto",
  model: "gemini-helium",
  customPrompt: "",
  voiceName: "",
  useRealisticVoice: true,
  ttsVoice: "Kore",
  voiceRate: 1.0,
  voicePitch: 1.08,
  autoSpeakReplies: false,
  continuousVoiceMode: false,
  memoryEnabled: true,
  saveHistory: true,
  guardianEnabled: true,
  guardianPin: "2580",
  guardianSecurityLevel: "standard",
  backgroundNotifications: false,
  reducedMotion: false,
};

export const INITIAL_APP_DATA: MoonAppData = {
  settings: DEFAULT_SETTINGS,
  messages: [
    {
      id: "welcome-1",
      role: "assistant",
      mode: "girlfriend",
      timestamp: new Date().toISOString(),
      content:
        "Suno na Mahesh, aa gaye tum? Main kab se tumhara wait kar rahi thi. Aaj ka din kaisa raha — kuch sweet baat karni hai, gana sunna hai, ya main tumhare kaam mein help karoon?",
    },
  ],
  memories: [
    {
      id: "mem-1",
      category: "identity",
      content: "Preferred nickname is Mahesh.",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "mem-2",
      category: "preference",
      content: "Comfortable chatting across English, Hindi, and Odia (ଓଡ଼ିଆ).",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "mem-3",
      category: "project",
      content: "Building YOUR MOON AI as a modular Android Jetpack Compose + Gemini companion suitable for Termux builds.",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  notes: [
    {
      id: "note-1",
      title: "Stage 1 Termux Checklist",
      body: "Verify OpenJDK 17, Android SDK build-tools, Gradle wrapper permissions, and debug APK path under app/build/outputs/apk/debug/.",
      updatedAt: new Date().toISOString(),
    },
  ],
  reminders: [
    {
      id: "rem-1",
      text: "Review Kotlin AccessibilityService permission flow",
      dueLabel: "Today, 7:00 PM",
      done: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: "rem-2",
      text: "Take an evening break and listen to soft music",
      dueLabel: "Today, 9:30 PM",
      done: false,
      createdAt: new Date().toISOString(),
    },
  ],
  tasks: [
    {
      id: "task-1",
      title: "Test Hindi and Odia voice responses",
      priority: "high",
      done: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: "task-2",
      title: "Draft Room database schema for Moon memories",
      priority: "medium",
      done: true,
      createdAt: new Date().toISOString(),
    },
  ],
  events: [
    {
      id: "evt-1",
      title: "YOUR MOON AI Prototype Review",
      date: new Date().toISOString().slice(0, 10),
      time: "18:30",
      notes: "Walk through chat, voice, vision, and Coding Studio modules.",
    },
  ],
  voiceCommands: [
    {
      id: "cmd-1",
      phrase: "good night moon",
      actionType: "prompt",
      payload: "Wish me a sweet, calming good night in gentle Hindi and English.",
      protected: false,
    },
    {
      id: "cmd-2",
      phrase: "play romantic songs",
      actionType: "youtube",
      payload: "Arijit Singh romantic songs",
      protected: false,
    },
    {
      id: "cmd-3",
      phrase: "open email helper",
      actionType: "tool",
      payload: "email",
      protected: true,
    },
  ],
  backgroundJobs: [],
};

export function loadMoonData(): MoonAppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_APP_DATA;
    const parsed = JSON.parse(raw) as Partial<MoonAppData>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      messages: Array.isArray(parsed.messages) ? parsed.messages : INITIAL_APP_DATA.messages,
      memories: Array.isArray(parsed.memories) ? parsed.memories : INITIAL_APP_DATA.memories,
      notes: Array.isArray(parsed.notes) ? parsed.notes : INITIAL_APP_DATA.notes,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : INITIAL_APP_DATA.reminders,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : INITIAL_APP_DATA.tasks,
      events: Array.isArray(parsed.events) ? parsed.events : INITIAL_APP_DATA.events,
      voiceCommands: Array.isArray(parsed.voiceCommands) ? parsed.voiceCommands : INITIAL_APP_DATA.voiceCommands,
      backgroundJobs: Array.isArray(parsed.backgroundJobs) ? parsed.backgroundJobs : [],
    };
  } catch {
    return INITIAL_APP_DATA;
  }
}

export function saveMoonData(data: MoonAppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota full — silently skip rather than crash
  }
}

export function clearMoonData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// Optional AES-GCM backup encryption using Web Crypto API
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: 100000, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function exportEncryptedBackup(data: MoonAppData, passphrase?: string): Promise<string> {
  const payload = JSON.stringify(data, null, 2);
  if (!passphrase?.trim()) {
    return payload;
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    new TextEncoder().encode(payload)
  );
  return JSON.stringify(
    {
      format: "your-moon-ai-encrypted-backup",
      version: 1,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    },
    null,
    2
  );
}

export async function importBackup(rawJson: string, passphrase?: string): Promise<MoonAppData> {
  const parsed = JSON.parse(rawJson);
  let dataObj = parsed;
  if (parsed?.format === "your-moon-ai-encrypted-backup") {
    if (!passphrase?.trim()) {
      throw new Error("This backup is encrypted. Please enter the passphrase to unlock it.");
    }
    const salt = base64ToBytes(parsed.salt);
    const iv = base64ToBytes(parsed.iv);
    const ciphertext = base64ToBytes(parsed.ciphertext);
    const key = await deriveKey(passphrase, salt);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    dataObj = JSON.parse(new TextDecoder().decode(decrypted));
  }
  return {
    settings: { ...DEFAULT_SETTINGS, ...(dataObj.settings ?? {}) },
    messages: Array.isArray(dataObj.messages) ? dataObj.messages : [],
    memories: Array.isArray(dataObj.memories) ? dataObj.memories : [],
    notes: Array.isArray(dataObj.notes) ? dataObj.notes : [],
    reminders: Array.isArray(dataObj.reminders) ? dataObj.reminders : [],
    tasks: Array.isArray(dataObj.tasks) ? dataObj.tasks : [],
    events: Array.isArray(dataObj.events) ? dataObj.events : [],
    voiceCommands: Array.isArray(dataObj.voiceCommands) ? dataObj.voiceCommands : [],
    backgroundJobs: Array.isArray(dataObj.backgroundJobs) ? dataObj.backgroundJobs : [],
  };
}
