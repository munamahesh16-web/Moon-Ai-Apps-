import { LanguageCode, PersonalityMode } from "../types/moon";

export interface VoiceOption {
  name: string;
  lang: string;
  localService: boolean;
}

const FEMALE_HINTS = [
  "female", "woman", "samantha", "karen", "moira", "tessa", "veena", "lekha",
  "kalpana", "heera", "swara", "neerja", "aditi", "raveena", "aria", "jenny",
  "sonia", "zira", "susan", "hazel", "victoria", "fiona", "serena", "google हिन्दी",
  "google uk english female", "google us english", "microsoft",
];

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 20;

export function listSpeechVoices(): VoiceOption[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices().map((v) => ({
    name: v.name,
    lang: v.lang,
    localService: v.localService,
  }));
}

export function detectTextLanguage(text: string): "hi" | "or" | "en" {
  if (/[\u0B00-\u0B7F]/.test(text)) return "or";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return "en";
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  preferredName: string,
  lang: LanguageCode,
  text: string
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (preferredName) {
    const exact = voices.find((v) => v.name === preferredName);
    if (exact) return exact;
  }

  const effectiveLang = lang === "auto" ? detectTextLanguage(text) : lang;
  const langPrefixes =
    effectiveLang === "or"
      ? ["or-IN", "or", "hi-IN", "en-IN"]
      : effectiveLang === "hi"
        ? ["hi-IN", "hi", "en-IN"]
        : ["en-IN", "en-US", "en-GB", "en"];

  for (const prefix of langPrefixes) {
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix.toLowerCase()));
    if (matching.length > 0) {
      const female = matching.find((v) => FEMALE_HINTS.some((h) => v.name.toLowerCase().includes(h)));
      return female || matching[0];
    }
  }

  return (
    voices.find((v) => FEMALE_HINTS.some((h) => v.name.toLowerCase().includes(h))) || voices[0]
  );
}

function cleanSpeechText(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, "code block omitted")
    .replace(/[*_`#>~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function stopSpeaking(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakBrowserText(
  text: string,
  options: {
    voiceName?: string;
    rate?: number;
    pitch?: number;
    language?: LanguageCode;
    onStart?: () => void;
    onEnd?: () => void;
  } = {}
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  stopSpeaking();

  const clean = cleanSpeechText(text);
  if (!clean) return;

  const utterance = new SpeechSynthesisUtterance(clean);
  const voices = window.speechSynthesis.getVoices();
  const chosen = pickBestVoice(voices, options.voiceName || "", options.language || "auto", clean);
  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang;
  } else {
    const detected = options.language === "auto" ? detectTextLanguage(clean) : options.language;
    utterance.lang = detected === "hi" ? "hi-IN" : detected === "or" ? "or-IN" : "en-IN";
  }

  utterance.rate = Math.min(1.6, Math.max(0.65, options.rate ?? 1));
  utterance.pitch = Math.min(1.4, Math.max(0.75, options.pitch ?? 1.08));
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onEnd?.();
  window.speechSynthesis.speak(utterance);
}

function base64ToBlobUrl(b64: string, mimeType: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

export async function speakText(
  text: string,
  options: {
    useRealisticVoice?: boolean;
    ttsVoice?: "Kore" | "Zephyr";
    mode?: PersonalityMode;
    voiceName?: string;
    rate?: number;
    pitch?: number;
    language?: LanguageCode;
    onLoading?: () => void;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (message: string) => void;
  } = {}
): Promise<void> {
  if (typeof window === "undefined") return;
  stopSpeaking();

  const clean = cleanSpeechText(text);
  if (!clean) return;

  // Use browser voice only when user opted out of Gemini neural realistic voice
  if (options.useRealisticVoice === false) {
    speakBrowserText(clean, options);
    return;
  }

  const voice = options.ttsVoice === "Zephyr" ? "Zephyr" : "Kore";
  const mode = options.mode || "girlfriend";
  const cacheKey = `${voice}|${mode}|${options.language || "auto"}|${clean.slice(0, 1200)}`;

  try {
    let base64 = ttsCache.get(cacheKey);
    let mimeType = "audio/wav";

    if (!base64) {
      options.onLoading?.();
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: clean.slice(0, 1200),
          voice,
          mode,
          language: options.language || "auto",
        }),
      });
      const data = await res.json().catch(() => ({ error: "Could not synthesize voice." }));
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || "Realistic voice generation failed.");
      }
      base64 = data.audioBase64 as string;
      mimeType = (data.mimeType as string) || "audio/wav";

      if (ttsCache.size >= MAX_TTS_CACHE) {
        const oldest = ttsCache.keys().next().value;
        if (oldest) ttsCache.delete(oldest);
      }
      ttsCache.set(cacheKey, base64);
    }

    const url = base64ToBlobUrl(base64, mimeType);
    const audio = new Audio(url);
    audio.playbackRate = Math.min(1.5, Math.max(0.7, options.rate ?? 1));
    activeAudio = audio;
    activeObjectUrl = url;

    audio.onplay = () => options.onStart?.();
    audio.onended = () => {
      if (activeAudio === audio) stopSpeaking();
      options.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio === audio) stopSpeaking();
      options.onError?.("Could not play audio clip.");
      options.onEnd?.();
    };

    await audio.play();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Realistic voice failed.";
    options.onError?.(msg);
    options.onEnd?.();
  }
}

export function getSpeechRecognitionConstructor(): (new () => any) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

// Safe arithmetic expression evaluator without eval()
export function safeEvaluateMath(expr: string): string {
  const sanitized = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/\^/g, "**").trim();
  if (!sanitized || !/^[0-9+\-*/().%\s^]+$/.test(sanitized)) {
    throw new Error("Only numbers and basic operators (+, -, *, /, %, ^, parentheses) are allowed.");
  }

  let pos = 0;
  const str = sanitized.replace(/\s+/g, "");

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < str.length && (str[pos] === "+" || str[pos] === "-")) {
      const op = str[pos++];
      const right = parseTerm();
      val = op === "+" ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (pos < str.length && (str[pos] === "*" || str[pos] === "/" || str[pos] === "%")) {
      if (str[pos] === "*" && str[pos + 1] === "*") break;
      const op = str[pos++];
      const right = parsePower();
      if (op === "*") val *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        val /= right;
      } else val %= right;
    }
    return val;
  }

  function parsePower(): number {
    let val = parseUnary();
    if (str[pos] === "*" && str[pos + 1] === "*") {
      pos += 2;
      const exp = parsePower();
      val = Math.pow(val, exp);
    }
    return val;
  }

  function parseUnary(): number {
    if (str[pos] === "-") {
      pos++;
      return -parseUnary();
    }
    if (str[pos] === "+") {
      pos++;
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (str[pos] === "(") {
      pos++;
      const val = parseExpression();
      if (str[pos] !== ")") throw new Error("Missing closing parenthesis");
      pos++;
      return val;
    }
    const start = pos;
    while (pos < str.length && /[0-9.]/.test(str[pos])) pos++;
    if (start === pos) throw new Error("Unexpected syntax");
    const num = Number(str.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error("Invalid number");
    return num;
  }

  const result = parseExpression();
  if (pos !== str.length || !Number.isFinite(result)) {
    throw new Error("Could not evaluate expression");
  }
  return Number.isInteger(result) ? String(result) : String(Number(result.toFixed(8)));
}
