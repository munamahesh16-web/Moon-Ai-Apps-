import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Copy,
  ExternalLink,
  Heart,
  Loader2,
  Send,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  ChatMessage,
  LanguageCode,
  MemoryItem,
  MoonSettings,
  PersonalityMode,
  ScreenId,
  SuggestedAction,
  ToolId,
} from "../types/moon";
import { speakText, stopSpeaking } from "../utils/speech";
import { MoonAvatar } from "./MoonAvatar";

interface ChatViewProps {
  settings: MoonSettings;
  messages: ChatMessage[];
  memories: MemoryItem[];
  pendingPrompt: string | null;
  onClearPendingPrompt: () => void;
  onMessagesChange: (messages: ChatMessage[]) => void;
  onUpdateSettings: (patch: Partial<MoonSettings>) => void;
  onAddMemory: (content: string, category?: MemoryItem["category"]) => void;
  onAddNote: (title: string, body: string) => void;
  onAddReminder: (text: string, dueLabel?: string) => void;
  onAddTask: (title: string) => void;
  onNavigate: (screen: ScreenId, tool?: ToolId) => void;
  onNotify: (msg: string) => void;
}

const MODE_LABELS: Record<PersonalityMode, string> = {
  girlfriend: "Moon Girlfriend",
  assistant: "Moon Assistant",
  jarvis: "Moon Jarvis",
};

const LANG_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: "auto", label: "Auto" },
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "or", label: "Odia" },
];

export function ChatView({
  settings,
  messages,
  memories,
  pendingPrompt,
  onClearPendingPrompt,
  onMessagesChange,
  onUpdateSettings,
  onAddMemory,
  onAddNote,
  onAddReminder,
  onAddTask,
  onNavigate,
  onNotify,
}: ChatViewProps) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingVoiceId, setLoadingVoiceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sentPendingRef = useRef<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  useEffect(() => {
    if (pendingPrompt && sentPendingRef.current !== pendingPrompt && !sending) {
      sentPendingRef.current = pendingPrompt;
      onClearPendingPrompt();
      void sendMessage(pendingPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || sending) return;
    setError(null);
    setSending(true);
    setInput("");

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      mode: settings.defaultPersonality,
      timestamp: new Date().toISOString(),
    };

    const assistantId = `a-${Date.now() + 1}`;
    const placeholder: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      mode: settings.defaultPersonality,
      timestamp: new Date().toISOString(),
    };

    const updatedHistory = [...messages, userMsg];
    onMessagesChange([...updatedHistory, placeholder]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: updatedHistory.slice(-14).map((m) => ({ role: m.role, content: m.content })),
          mode: settings.defaultPersonality,
          autoSwitch: settings.autoSwitchPersonality,
          language: settings.language,
          nickname: settings.nickname,
          customPrompt: settings.customPrompt,
          memories: settings.memoryEnabled
            ? memories.slice(0, 15).map((m) => ({ category: m.category, content: m.content }))
            : [],
          model: settings.model,
          stream: true,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({ error: "Unable to reach Moon server." }));
        throw new Error(errData.error || "Chat request failed.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let activeMode: PersonalityMode = settings.defaultPersonality;
      let autoSwitched = false;
      let suggestedActions: SuggestedAction[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const eventMatch = chunk.match(/^event:\s*(.+)$/m);
          const dataMatch = chunk.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;
          const eventName = eventMatch[1].trim();
          const data = JSON.parse(dataMatch[1]);

          if (eventName === "meta") {
            activeMode = data.mode || settings.defaultPersonality;
            autoSwitched = Boolean(data.autoSwitched);
            suggestedActions = Array.isArray(data.suggestedActions) ? data.suggestedActions : [];
            onMessagesChange([
              ...updatedHistory,
              {
                ...placeholder,
                mode: activeMode,
                autoSwitched,
                suggestedActions,
                content: accumulated,
              },
            ]);
          } else if (eventName === "delta" && typeof data.text === "string") {
            accumulated += data.text;
            onMessagesChange([
              ...updatedHistory,
              {
                ...placeholder,
                mode: activeMode,
                autoSwitched,
                suggestedActions,
                content: accumulated,
              },
            ]);
          } else if (eventName === "error") {
            throw new Error(data.error || "Streaming error.");
          }
        }
      }

      const finalText = accumulated.trim() || "I'm here with you. What would you like to do next?";
      onMessagesChange([
        ...updatedHistory,
        {
          ...placeholder,
          mode: activeMode,
          autoSwitched,
          suggestedActions,
          content: finalText,
        },
      ]);

      if (settings.autoSpeakReplies) {
        void speakText(finalText, {
          useRealisticVoice: settings.useRealisticVoice,
          ttsVoice: settings.ttsVoice,
          mode: activeMode,
          voiceName: settings.voiceName,
          rate: settings.voiceRate,
          pitch: settings.voicePitch,
          language: settings.language,
          onLoading: () => setLoadingVoiceId(assistantId),
          onStart: () => {
            setLoadingVoiceId(null);
            setSpeakingId(assistantId);
          },
          onEnd: () => {
            setLoadingVoiceId(null);
            setSpeakingId(null);
          },
          onError: (errMsg) => onNotify(errMsg),
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to send message.";
      setError(msg);
      onMessagesChange(updatedHistory);
    } finally {
      setSending(false);
    }
  }

  function handleActionClick(action: SuggestedAction) {
    if ((action.type === "youtube" || action.type === "youtube_music" || action.type === "app_link") && action.url) {
      const link = document.createElement("a");
      link.href = action.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
      onNotify(`Opened ${action.label}`);
      return;
    }
    if (action.type === "reminder") {
      onAddReminder(action.value, "Scheduled from chat");
      onNotify("Reminder saved to your local list.");
      return;
    }
    if (action.type === "note") {
      onAddNote("Note from Moon Chat", action.value);
      onNotify("Note saved to Notes Manager.");
      return;
    }
    if (action.type === "task") {
      onAddTask(action.value);
      onNotify("Daily task added.");
      return;
    }
    if (action.type === "tool") {
      onNavigate("tools", action.value as ToolId);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-11rem)] sm:h-[calc(100vh-7.5rem)] max-h-[880px] rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#BAC6FF]/10">
        <div className="flex items-center gap-3 min-w-0">
          <MoonAvatar
            mode={settings.defaultPersonality}
            state={sending ? "thinking" : speakingId ? "speaking" : "idle"}
            size="sm"
            reducedMotion={settings.reducedMotion}
          />
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#EDF0FF] truncate">
              {MODE_LABELS[settings.defaultPersonality]}
            </h2>
            <p className="text-xs text-[#98A2C4] truncate">
              Gemini · {settings.autoSwitchPersonality ? "Auto-switch enabled" : "Manual mode"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[#070812] border border-[#BAC6FF]/12">
            {(["girlfriend", "assistant", "jarvis"] as PersonalityMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateSettings({ defaultPersonality: m })}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                  settings.defaultPersonality === m ? "bg-[#1A2040] text-white" : "text-[#98A2C4] hover:text-white"
                }`}
              >
                {m === "girlfriend" ? (
                  <Heart className="w-3.5 h-3.5 text-[#F472B6]" />
                ) : m === "jarvis" ? (
                  <Terminal className="w-3.5 h-3.5 text-[#7C9CFF]" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                )}
                <span className="hidden sm:inline capitalize">{m}</span>
              </button>
            ))}
          </div>

          <select
            aria-label="Conversation language"
            value={settings.language}
            onChange={(e) => onUpdateSettings({ language: e.target.value as LanguageCode })}
            className="h-8 px-2.5 rounded-lg bg-[#070812] border border-[#BAC6FF]/12 text-xs text-[#EDF0FF] focus:outline-none focus:border-[#7C9CFF]"
          >
            {LANG_OPTIONS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onMessagesChange([]);
              onNotify("Conversation cleared.");
            }}
            aria-label="Clear conversation"
            className="h-8 px-2.5 rounded-lg bg-[#070812] hover:bg-[#191E3A] border border-[#BAC6FF]/12 text-[#98A2C4] hover:text-white flex items-center gap-1 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto gap-4">
            <MoonAvatar mode={settings.defaultPersonality} size="md" reducedMotion={settings.reducedMotion} />
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-white">Start a fresh conversation</h3>
              <p className="text-sm text-[#98A2C4]">
                Ask in English, Hindi, or Odia — Moon can chat romantically, help with tasks, or queue quick commands.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {[
                "How are you today Moon?",
                "Arijit Singh ka gana chalao",
                "Remind me to call home at 8 PM",
                "ଓଡ଼ିଆରେ ଗୋଟିଏ ସୁନ୍ଦର ଶୁଭେଚ୍ଛା କୁହ",
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="px-3 py-2 rounded-xl bg-[#141830] hover:bg-[#1E2447] text-xs text-[#EDF0FF] border border-[#BAC6FF]/12 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] sm:max-w-[78%] space-y-2 ${isUser ? "items-end" : "items-start"} flex flex-col`}>
                  {!isUser && (
                    <div className="flex items-center gap-2 text-xs text-[#98A2C4] px-1">
                      <span className="font-medium text-[#EDF0FF]">{MODE_LABELS[msg.mode]}</span>
                      {msg.autoSwitched && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Auto-switched for context</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  )}

                  <div
                    className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? "bg-[#232A52] text-white rounded-br-md"
                        : "bg-[#141830] border border-[#BAC6FF]/10 text-[#EDF0FF] rounded-bl-md"
                    }`}
                  >
                    {msg.content || (sending ? "Thinking..." : "")}
                  </div>

                  {/* Action cards returned by Jarvis intent detection */}
                  {!isUser && msg.suggestedActions && msg.suggestedActions.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {msg.suggestedActions.map((act, idx) => (
                        <button
                          key={`${act.type}-${idx}`}
                          type="button"
                          onClick={() => handleActionClick(act)}
                          className="px-3 py-2 rounded-xl bg-[#070812] hover:bg-[#192042] border border-[#7C9CFF]/30 text-xs font-medium text-[#A5B8FF] flex items-center gap-1.5 cursor-pointer"
                        >
                          {act.url && <ExternalLink className="w-3.5 h-3.5" />}
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Per-message controls */}
                  {!isUser && msg.content && (
                    <div className="flex items-center gap-3 px-1 text-xs text-[#98A2C4]">
                      <button
                        type="button"
                        onClick={() => {
                          if (speakingId === msg.id || loadingVoiceId === msg.id) {
                            stopSpeaking();
                            setSpeakingId(null);
                            setLoadingVoiceId(null);
                          } else {
                            void speakText(msg.content, {
                              useRealisticVoice: settings.useRealisticVoice,
                              ttsVoice: settings.ttsVoice,
                              mode: msg.mode,
                              voiceName: settings.voiceName,
                              rate: settings.voiceRate,
                              pitch: settings.voicePitch,
                              language: settings.language,
                              onLoading: () => setLoadingVoiceId(msg.id),
                              onStart: () => {
                                setLoadingVoiceId(null);
                                setSpeakingId(msg.id);
                              },
                              onEnd: () => {
                                setLoadingVoiceId(null);
                                setSpeakingId(null);
                              },
                              onError: (errMsg) => onNotify(errMsg),
                            });
                          }
                        }}
                        className="hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        {loadingVoiceId === msg.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : speakingId === msg.id ? (
                          <Square className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                        {loadingVoiceId === msg.id ? "Loading..." : speakingId === msg.id ? "Stop" : "Speak"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(msg.content);
                          onNotify("Copied reply.");
                        }}
                        className="hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onAddMemory(msg.content.slice(0, 220), "conversation");
                          onNotify("Saved snippet to Memory.");
                        }}
                        className="hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        Remember
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="mx-5 mb-3 px-4 py-2.5 rounded-xl bg-rose-500/12 border border-rose-400/30 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-4 border-t border-[#BAC6FF]/10 bg-[#0A0D1C] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Moon anything in English, Hindi, or Odia..."
          disabled={sending}
          className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/18 text-sm text-white placeholder:text-[#98A2C4]/70 focus:outline-none focus:border-[#7C9CFF] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="h-11 px-4 rounded-xl bg-[#7C9CFF] hover:bg-[#6A8CF8] disabled:opacity-50 text-[#070812] font-semibold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
