import { useState } from "react";
import { ArrowRight, Code2, Eye, Heart, Mic, Music, Search, Send, Sparkles, Terminal, Wrench } from "lucide-react";
import {
  MemoryItem,
  MOON_BACKDROP_URL,
  MoonSettings,
  PersonalityMode,
  ReminderItem,
  ScreenId,
  TaskItem,
  ToolId,
} from "../types/moon";
import { MoonAvatar } from "./MoonAvatar";

interface HomeViewProps {
  settings: MoonSettings;
  reminders: ReminderItem[];
  tasks: TaskItem[];
  memories: MemoryItem[];
  onChangeMode: (mode: PersonalityMode) => void;
  onNavigate: (screen: ScreenId, tool?: ToolId) => void;
  onQuickSend: (text: string) => void;
  onToggleReminder: (id: string) => void;
}

const MODE_COPY: Record<
  PersonalityMode,
  { label: string; tagline: string; accent: string; sample: string }
> = {
  girlfriend: {
    label: "Moon Girlfriend",
    tagline: "Warm, caring, playful companion in English, Hindi, and Odia",
    accent: "text-[#F472B6]",
    sample: "Good evening Moon, tell me something sweet in Hindi and English",
  },
  assistant: {
    label: "Moon Assistant",
    tagline: "Focused help for reminders, notes, research, and daily planning",
    accent: "text-[#A78BFA]",
    sample: "Plan a calm 3-hour evening study routine for Kotlin and Compose",
  },
  jarvis: {
    label: "Moon Jarvis",
    tagline: "Voice commands, YouTube music search, and device automation",
    accent: "text-[#7C9CFF]",
    sample: "Moon, Arijit Singh ka romantic gana YouTube par chalao",
  },
};

export function HomeView({
  settings,
  reminders,
  tasks,
  memories,
  onChangeMode,
  onNavigate,
  onQuickSend,
  onToggleReminder,
}: HomeViewProps) {
  const [draft, setDraft] = useState("");
  const [backdropFailed, setBackdropFailed] = useState(false);

  const active = MODE_COPY[settings.defaultPersonality];
  const pendingReminders = reminders.filter((r) => !r.done);
  const pendingTasks = tasks.filter((t) => !t.done);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onQuickSend(draft.trim());
    setDraft("");
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Lunar Hero Surface */}
      <section className="relative overflow-hidden rounded-3xl border border-[#BAC6FF]/12 bg-[#0E1122]">
        {!backdropFailed && (
          <img
            src={MOON_BACKDROP_URL}
            alt="Moonlight over calm dark water"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#070812]/92 via-[#070812]/72 to-[#0E1122]/45 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1.25fr_auto] items-center gap-8 p-6 sm:p-10 lg:p-12">
          <div className="space-y-6 max-w-2xl">
            <div className="space-y-2">
              <p className="text-sm text-[#98A2C4]">
                Welcome back, {settings.nickname || "dear"} · {active.label}
                {settings.autoSwitchPersonality ? " · Auto-switch on" : ""}
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#EDF0FF] leading-[1.08] [text-wrap:balance]">
                Your moonlit companion and personal assistant
              </h1>
              <p className="text-base text-[#BAC6FF]/85 leading-relaxed max-w-xl">
                {active.tagline}. Talk naturally, analyze screenshots, build code and websites, or manage your day from one quiet space.
              </p>
            </div>

            {/* Personality Segmented Selector */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#070812]/70 border border-[#BAC6FF]/15">
              {(["girlfriend", "assistant", "jarvis"] as PersonalityMode[]).map((m) => {
                const isActive = settings.defaultPersonality === m;
                const Icon = m === "girlfriend" ? Heart : m === "jarvis" ? Terminal : Sparkles;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeMode(m)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? "bg-[#1A2040] text-white"
                        : "text-[#98A2C4] hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {MODE_COPY[m].label}
                  </button>
                );
              })}
            </div>

            {/* Quick message input */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2 max-w-xl">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Message Moon in English, Hindi, or Odia..."
                className="flex-1 min-w-0 h-12 px-4 rounded-xl bg-[#070812]/80 border border-[#BAC6FF]/20 text-sm text-white placeholder:text-[#98A2C4]/70 focus:outline-none focus:border-[#7C9CFF]"
              />
              <button
                type="submit"
                aria-label="Send message to chat"
                className="h-12 px-4 rounded-xl bg-[#7C9CFF] hover:bg-[#6A8CF8] text-[#070812] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("voice")}
                aria-label="Start voice assistant"
                className="h-12 w-12 rounded-xl bg-[#F472B6]/18 hover:bg-[#F472B6]/28 border border-[#F472B6]/40 text-[#F9A8D4] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Mic className="w-5 h-5" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#98A2C4]">
              <button
                type="button"
                onClick={() => onQuickSend(active.sample)}
                className="hover:text-white underline underline-offset-4 decoration-[#BAC6FF]/30 transition-colors cursor-pointer text-left"
              >
                Try: “{active.sample}”
              </button>
            </div>
          </div>

          {/* Animated Female AI Avatar */}
          <div className="flex flex-col items-center gap-4 mx-auto lg:mx-0">
            <MoonAvatar
              mode={settings.defaultPersonality}
              size="lg"
              reducedMotion={settings.reducedMotion}
            />
            <button
              type="button"
              onClick={() => onNavigate("voice")}
              className="px-4 py-2 rounded-xl bg-[#141830]/90 hover:bg-[#1E2447] border border-[#BAC6FF]/20 text-sm font-medium text-[#EDF0FF] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4 text-[#F472B6]" />
              Talk with Moon
            </button>
          </div>
        </div>
      </section>

      {/* Primary Workspace Shortcuts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-[#EDF0FF]">Quick workspaces</h2>
          <button
            type="button"
            onClick={() => onNavigate("tools")}
            className="text-sm text-[#7C9CFF] hover:text-[#A5B8FF] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            All tools <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              title: "Screen Vision",
              desc: "Upload or share a screen to inspect buttons, text, and tap guides.",
              icon: Eye,
              action: () => onNavigate("vision"),
              meta: "Multimodal",
            },
            {
              title: "Coding Studio",
              desc: "Write Kotlin, Python, or web apps plus Termux Android blueprint files.",
              icon: Code2,
              action: () => onNavigate("coding"),
              meta: "6 stages",
            },
            {
              title: "YouTube & Music",
              desc: "Search tracks in English, Hindi, or Odia and open supported music links.",
              icon: Music,
              action: () => onNavigate("tools", "youtube"),
              meta: "Voice ready",
            },
            {
              title: "Web Search",
              desc: "Get grounded live answers with source citations and summaries.",
              icon: Search,
              action: () => onNavigate("tools", "search"),
              meta: "Grounded",
            },
          ].map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={card.action}
              className="text-left p-5 rounded-2xl bg-[#0E1122] hover:bg-[#141830] border border-[#BAC6FF]/11 transition-colors flex flex-col justify-between gap-5 cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-3">
                <card.icon className="w-5 h-5 text-[#7C9CFF] group-hover:text-[#F472B6] transition-colors" />
                <span className="text-xs text-[#98A2C4]">{card.meta}</span>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-semibold text-[#EDF0FF]">{card.title}</h3>
                <p className="text-sm text-[#98A2C4] leading-relaxed">{card.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Today's Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="p-6 rounded-2xl bg-[#0E1122] border border-[#BAC6FF]/11 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#EDF0FF]">Upcoming reminders</h2>
            <span className="text-xs text-[#98A2C4] tabular-nums">{pendingReminders.length} open</span>
          </div>
          {pendingReminders.length === 0 ? (
            <p className="text-sm text-[#98A2C4]">All caught up for now.</p>
          ) : (
            <ul className="divide-y divide-[#BAC6FF]/10">
              {pendingReminders.slice(0, 3).map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => onToggleReminder(item.id)}
                    className="mt-1 w-4 h-4 accent-[#7C9CFF] cursor-pointer"
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-[#EDF0FF] leading-snug">{item.text}</p>
                    <p className="text-xs text-[#98A2C4] mt-0.5 tabular-nums">{item.dueLabel}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => onNavigate("tools", "reminders")}
            className="text-xs font-medium text-[#7C9CFF] hover:text-white transition-colors cursor-pointer"
          >
            Manage reminders
          </button>
        </div>

        <div className="p-6 rounded-2xl bg-[#0E1122] border border-[#BAC6FF]/11 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#EDF0FF]">Saved memories</h2>
            <span className="text-xs text-[#98A2C4] tabular-nums">{memories.length} stored</span>
          </div>
          <ul className="divide-y divide-[#BAC6FF]/10">
            {memories.slice(0, 3).map((m) => (
              <li key={m.id} className="py-3 first:pt-0 last:pb-0">
                <p className="text-xs text-[#A78BFA] capitalize">{m.category}</p>
                <p className="text-sm text-[#EDF0FF]/90 mt-0.5 leading-snug">{m.content}</p>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onNavigate("memory")}
            className="text-xs font-medium text-[#7C9CFF] hover:text-white transition-colors cursor-pointer"
          >
            Open Memory Manager
          </button>
        </div>

        <div className="p-6 rounded-2xl bg-[#0E1122] border border-[#BAC6FF]/11 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#EDF0FF]">Daily tasks &amp; tools</h2>
            <span className="text-xs text-[#98A2C4] tabular-nums">{pendingTasks.length} pending</span>
          </div>
          <div className="space-y-3">
            {pendingTasks.slice(0, 2).map((task) => (
              <div key={task.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-[#EDF0FF] truncate">{task.title}</span>
                <span className="text-xs text-[#98A2C4] capitalize shrink-0">{task.priority}</span>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-[#BAC6FF]/10 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate("creator")}
              className="px-3 py-2 rounded-lg bg-[#141830] hover:bg-[#1D2345] text-xs font-medium text-[#EDF0FF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Creator Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate("tools", "whatsapp")}
              className="px-3 py-2 rounded-lg bg-[#141830] hover:bg-[#1D2345] text-xs font-medium text-[#EDF0FF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              WhatsApp Draft
            </button>
            <button
              type="button"
              onClick={() => onNavigate("tools", "tasks")}
              className="px-3 py-2 rounded-lg bg-[#141830] hover:bg-[#1D2345] text-xs font-medium text-[#EDF0FF] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              Tasks
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
