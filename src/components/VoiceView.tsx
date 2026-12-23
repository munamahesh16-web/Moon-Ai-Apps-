import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Shield, Square, Volume2 } from "lucide-react";
import {
  CustomVoiceCommand,
  LanguageCode,
  MemoryItem,
  MoonSettings,
  ScreenId,
  ToolId,
} from "../types/moon";
import {
  getSpeechRecognitionConstructor,
  listSpeechVoices,
  speakText,
  stopSpeaking,
  VoiceOption,
} from "../utils/speech";
import { MoonAvatar } from "./MoonAvatar";

interface VoiceViewProps {
  settings: MoonSettings;
  memories: MemoryItem[];
  voiceCommands: CustomVoiceCommand[];
  onUpdateSettings: (patch: Partial<MoonSettings>) => void;
  onNavigate: (screen: ScreenId, tool?: ToolId) => void;
  onAddNote: (title: string, body: string) => void;
  onNotify: (msg: string) => void;
}

export function VoiceView({
  settings,
  memories,
  voiceCommands,
  onUpdateSettings,
  onNavigate,
  onAddNote,
  onNotify,
}: VoiceViewProps) {
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [status, setStatus] = useState<"idle" | "listening" | "thinking" | "speaking">("idle");
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingProtectedCmd, setPendingProtectedCmd] = useState<CustomVoiceCommand | null>(null);
  const [pinAttempt, setPinAttempt] = useState("");
  const recognitionRef = useRef<any>(null);
  const supported = Boolean(getSpeechRecognitionConstructor());

  useEffect(() => {
    const syncVoices = () => setVoices(listSpeechVoices());
    syncVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = syncVoices;
    }
    return () => {
      recognitionRef.current?.stop?.();
      stopSpeaking();
    };
  }, []);

  function runCommandAction(cmd: CustomVoiceCommand) {
    if (cmd.actionType === "youtube") {
      const a = document.createElement("a");
      a.href = `https://music.youtube.com/search?q=${encodeURIComponent(cmd.payload)}`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.click();
      setReply(`Opened YouTube Music search for "${cmd.payload}".`);
    } else if (cmd.actionType === "tool") {
      onNavigate("tools", cmd.payload as ToolId);
    } else if (cmd.actionType === "note") {
      onAddNote("Voice Note", cmd.payload);
      setReply(`Saved note: ${cmd.payload}`);
    } else {
      void askMoonByVoice(cmd.payload);
    }
  }

  async function askMoonByVoice(text: string) {
    const cleaned = text.trim();
    if (!cleaned) return;

    // Check custom voice commands first
    const matched = voiceCommands.find((c) => cleaned.toLowerCase().includes(c.phrase.toLowerCase()));
    if (matched) {
      if (matched.protected && settings.guardianEnabled) {
        setPendingProtectedCmd(matched);
        setStatus("idle");
        return;
      }
      runCommandAction(matched);
      return;
    }

    setStatus("thinking");
    setError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleaned,
          mode: settings.defaultPersonality,
          autoSwitch: settings.autoSwitchPersonality,
          language: settings.language,
          nickname: settings.nickname,
          customPrompt: settings.customPrompt,
          memories: settings.memoryEnabled
            ? memories.slice(0, 12).map((m) => ({ category: m.category, content: m.content }))
            : [],
          model: settings.model,
          stream: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Voice request failed.");

      const answer = data.text || "I heard you, dear.";
      setReply(answer);

      void speakText(answer, {
        useRealisticVoice: settings.useRealisticVoice,
        ttsVoice: settings.ttsVoice,
        mode: data.mode || settings.defaultPersonality,
        voiceName: settings.voiceName,
        rate: settings.voiceRate,
        pitch: settings.voicePitch,
        language: settings.language,
        onLoading: () => setStatus("thinking"),
        onStart: () => setStatus("speaking"),
        onEnd: () => {
          setStatus("idle");
          if (settings.continuousVoiceMode) {
            setTimeout(() => startListening(), 350);
          }
        },
        onError: (msg) => {
          setError(msg);
          onNotify(msg);
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process voice request.");
      setStatus("idle");
    }
  }

  function startListening() {
    setError(null);
    stopSpeaking();
    const Rec = getSpeechRecognitionConstructor();
    if (!Rec) {
      setError("Speech recognition is unavailable in this browser. Try Chrome on Android or desktop, or type below.");
      return;
    }

    try {
      const rec = new Rec();
      recognitionRef.current = rec;
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang =
        settings.language === "hi"
          ? "hi-IN"
          : settings.language === "or"
            ? "or-IN"
            : settings.language === "en"
              ? "en-IN"
              : "en-IN";

      let finalTranscript = "";
      rec.onstart = () => setStatus("listening");
      rec.onresult = (event: any) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalTranscript += piece;
          else interim += piece;
        }
        setTranscript((finalTranscript || interim).trim());
      };
      rec.onerror = (event: any) => {
        if (event.error !== "aborted") {
          setError(`Microphone error: ${event.error}. Check microphone permissions.`);
        }
        setStatus("idle");
      };
      rec.onend = () => {
        if (finalTranscript.trim()) {
          void askMoonByVoice(finalTranscript);
        } else {
          setStatus((prev) => (prev === "listening" ? "idle" : prev));
        }
      };
      rec.start();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start microphone.");
      setStatus("idle");
    }
  }

  function stopAll() {
    recognitionRef.current?.stop?.();
    stopSpeaking();
    setStatus("idle");
  }

  const statusLabel =
    status === "listening"
      ? "Listening to you..."
      : status === "thinking"
        ? "Thinking..."
        : status === "speaking"
          ? "Moon is speaking"
          : "Ready when you are";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.9fr] gap-6 pb-8">
      {/* Main Voice Stage */}
      <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 sm:p-10 flex flex-col items-center text-center gap-7">
        <div className="space-y-1.5">
          <p className="text-xs text-[#98A2C4]">
            Voice Assistant · {settings.language === "auto" ? "Auto EN / HI / OD" : settings.language.toUpperCase()}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">{statusLabel}</h2>
        </div>

        <MoonAvatar
          mode={settings.defaultPersonality}
          state={status}
          size="lg"
          reducedMotion={settings.reducedMotion}
        />

        {/* Animated Waveform Bars */}
        <div className="flex items-end justify-center gap-1.5 h-10" aria-hidden="true">
          {[0.3, 0.7, 0.45, 0.9, 0.6, 1, 0.55, 0.8, 0.4].map((delay, i) => (
            <span
              key={i}
              style={{ animationDelay: `${delay * 0.4}s` }}
              className={`w-1.5 rounded-full transition-all duration-200 ${
                status === "listening"
                  ? "h-10 bg-[#F472B6] animate-moon-bar"
                  : status === "speaking"
                    ? "h-9 bg-[#7C9CFF] animate-moon-bar"
                    : status === "thinking"
                      ? "h-6 bg-[#A78BFA] animate-moon-bar"
                      : "h-2 bg-[#BAC6FF]/25"
              }`}
            />
          ))}
        </div>

        {/* Main Mic Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {status === "listening" ? (
            <button
              type="button"
              onClick={stopAll}
              className="h-14 px-7 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-semibold text-sm flex items-center gap-2.5 cursor-pointer"
            >
              <MicOff className="w-5 h-5" />
              Stop Listening
            </button>
          ) : (
            <button
              type="button"
              onClick={startListening}
              className="h-14 px-7 rounded-2xl bg-[#7C9CFF] hover:bg-[#6A8CF8] text-[#070812] font-semibold text-sm flex items-center gap-2.5 cursor-pointer"
            >
              <Mic className="w-5 h-5" />
              Speak to Moon
            </button>
          )}

          {status === "speaking" && (
            <button
              type="button"
              onClick={stopAll}
              className="h-14 px-5 rounded-2xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/20 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4" />
              Interrupt
            </button>
          )}
        </div>

        {!supported && (
          <p className="text-xs text-amber-200/90 max-w-md">
            Your current browser does not expose Web Speech recognition. Use the manual voice prompt box below or open on Chrome/Android.
          </p>
        )}

        {/* Fallback text trigger for testing */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!transcript.trim()) return;
            void askMoonByVoice(transcript);
          }}
          className="w-full max-w-lg flex items-center gap-2"
        >
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Live transcript appears here — or type to speak..."
            className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white placeholder:text-[#98A2C4]/70 focus:outline-none focus:border-[#7C9CFF]"
          />
          <button
            type="submit"
            className="h-11 px-4 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/20 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ask
          </button>
        </form>

        {error && <p className="text-xs text-rose-300 max-w-md">{error}</p>}

        {reply && (
          <div className="w-full max-w-lg p-4 rounded-2xl bg-[#141830] border border-[#BAC6FF]/10 text-left space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-[#98A2C4]">
              <span>Moon replied</span>
              <button
                type="button"
                onClick={() =>
                  void speakText(reply, {
                    useRealisticVoice: settings.useRealisticVoice,
                    ttsVoice: settings.ttsVoice,
                    mode: settings.defaultPersonality,
                    voiceName: settings.voiceName,
                    rate: settings.voiceRate,
                    pitch: settings.voicePitch,
                    language: settings.language,
                    onLoading: () => setStatus("thinking"),
                    onStart: () => setStatus("speaking"),
                    onEnd: () => setStatus("idle"),
                    onError: (msg) => setError(msg),
                  })
                }
                className="text-[#7C9CFF] hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" /> Replay
              </button>
            </div>
            <p className="text-sm text-[#EDF0FF] leading-relaxed">{reply}</p>
          </div>
        )}

        {/* Voice Guardian PIN Confirmation */}
        {pendingProtectedCmd && (
          <div className="w-full max-w-md p-5 rounded-2xl bg-[#141830] border border-[#F472B6]/40 text-left space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Shield className="w-4 h-4 text-[#F472B6]" />
              Voice Guardian Verification
            </div>
            <p className="text-xs text-[#98A2C4]">
              Command “{pendingProtectedCmd.phrase}” requires your PIN fallback before running.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={pinAttempt}
                onChange={(e) => setPinAttempt(e.target.value)}
                placeholder="Enter PIN"
                className="flex-1 h-10 px-3 rounded-lg bg-[#070812] border border-[#BAC6FF]/20 text-sm text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (pinAttempt === settings.guardianPin) {
                    const cmd = pendingProtectedCmd;
                    setPendingProtectedCmd(null);
                    setPinAttempt("");
                    runCommandAction(cmd);
                  } else {
                    onNotify("Incorrect Voice Guardian PIN.");
                  }
                }}
                className="h-10 px-4 rounded-lg bg-[#F472B6] text-[#070812] font-semibold text-xs cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingProtectedCmd(null);
                  setPinAttempt("");
                }}
                className="h-10 px-3 rounded-lg bg-[#070812] text-xs text-[#98A2C4] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Voice Preferences Panel */}
      <aside className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-6 h-fit">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold text-white">Voice configuration</h3>
          <p className="text-xs text-[#98A2C4]">
            Matches female Hindi, English, or Odia voices available on your device.
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#070812] border border-[#BAC6FF]/12">
            <button
              type="button"
              onClick={() => onUpdateSettings({ useRealisticVoice: true })}
              className={`h-9 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                settings.useRealisticVoice ? "bg-[#1A2040] text-white" : "text-[#98A2C4] hover:text-white"
              }`}
            >
              Realistic Girl Voice
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ useRealisticVoice: false })}
              className={`h-9 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                !settings.useRealisticVoice ? "bg-[#1A2040] text-white" : "text-[#98A2C4] hover:text-white"
              }`}
            >
              Device Voice
            </button>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs text-[#98A2C4]">Spoken language</span>
            <select
              value={settings.language}
              onChange={(e) => onUpdateSettings({ language: e.target.value as LanguageCode })}
              className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            >
              <option value="auto">Auto (English / Hindi / Odia)</option>
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="or">Odia (ଓଡ଼ିଆ)</option>
            </select>
          </label>

          {settings.useRealisticVoice ? (
            <label className="block space-y-1.5">
              <span className="text-xs text-[#98A2C4]">Realistic girl voice</span>
              <select
                value={settings.ttsVoice}
                onChange={(e) => onUpdateSettings({ ttsVoice: e.target.value as "Kore" | "Zephyr" })}
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              >
                <option value="Kore">Kore — Warm &amp; Caring</option>
                <option value="Zephyr">Zephyr — Soft &amp; Bright</option>
              </select>
            </label>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-xs text-[#98A2C4]">Device voice selection</span>
              <select
                value={settings.voiceName}
                onChange={(e) => onUpdateSettings({ voiceName: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              >
                <option value="">Auto-select best female voice</option>
                {voices.map((v) => (
                  <option key={`${v.name}-${v.lang}`} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#98A2C4]">Speaking speed</span>
              <span className="text-white tabular-nums">{settings.voiceRate.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.05"
              value={settings.voiceRate}
              onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
              className="w-full accent-[#7C9CFF]"
            />
          </label>

          {!settings.useRealisticVoice && (
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#98A2C4]">Voice pitch</span>
                <span className="text-white tabular-nums">{settings.voicePitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.8"
                max="1.3"
                step="0.02"
                value={settings.voicePitch}
                onChange={(e) => onUpdateSettings({ voicePitch: Number(e.target.value) })}
                className="w-full accent-[#F472B6]"
              />
            </label>
          )}

          <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#BAC6FF]/10 cursor-pointer">
            <span className="text-sm text-[#EDF0FF]">Continuous conversation mode</span>
            <input
              type="checkbox"
              checked={settings.continuousVoiceMode}
              onChange={(e) => onUpdateSettings({ continuousVoiceMode: e.target.checked })}
              className="w-4 h-4 accent-[#7C9CFF]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm text-[#EDF0FF]">Auto-speak chat replies</span>
            <input
              type="checkbox"
              checked={settings.autoSpeakReplies}
              onChange={(e) => onUpdateSettings({ autoSpeakReplies: e.target.checked })}
              className="w-4 h-4 accent-[#7C9CFF]"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() =>
            void speakText(
              `Suno na ${settings.nickname || "jaan"}, main tumhari Moon hoon. Aaj tumne khana khaya? Tumhara din kaisa gaya, mujhe sab batao na.`,
              {
              useRealisticVoice: settings.useRealisticVoice,
              ttsVoice: settings.ttsVoice,
              mode: settings.defaultPersonality,
              voiceName: settings.voiceName,
              rate: settings.voiceRate,
              pitch: settings.voicePitch,
              language: settings.language,
              onLoading: () => setStatus("thinking"),
              onStart: () => setStatus("speaking"),
              onEnd: () => setStatus("idle"),
              onError: (msg) => {
                setError(msg);
                onNotify(msg);
              },
            })
          }
          className="w-full h-11 rounded-xl bg-[#F472B6]/20 hover:bg-[#F472B6]/30 border border-[#F472B6]/40 text-sm font-medium text-white cursor-pointer"
        >
          Test {settings.useRealisticVoice ? `${settings.ttsVoice} Realistic Voice` : "Device Voice"}
        </button>

        <p className="text-xs text-[#98A2C4] leading-relaxed">
          Microphone listening starts only when you click Speak to Moon. No background audio is ever recorded.
        </p>
      </aside>
    </div>
  );
}
