import { useEffect, useState } from "react";
import {
  Brain,
  Code2,
  Eye,
  Home,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Settings,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { ChatView } from "./components/ChatView";
import { CodingStudioView } from "./components/CodingStudioView";
import { CreatorStudioView } from "./components/CreatorStudioView";
import { HomeView } from "./components/HomeView";
import { MemoryView } from "./components/MemoryView";
import { SettingsView } from "./components/SettingsView";
import { ToolsView } from "./components/ToolsView";
import { VisionView } from "./components/VisionView";
import { VoiceView } from "./components/VoiceView";
import {
  BackgroundJob,
  MemoryItem,
  MoonAppData,
  MoonSettings,
  ScreenId,
  ToolId,
} from "./types/moon";
import { clearMoonData, INITIAL_APP_DATA, loadMoonData, saveMoonData } from "./utils/storage";

const NAV_ITEMS: Array<{ id: ScreenId; label: string; icon: any }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "chat", label: "AI Chat", icon: MessageSquare },
  { id: "voice", label: "Voice", icon: Mic },
  { id: "vision", label: "Vision", icon: Eye },
  { id: "coding", label: "Coding Studio", icon: Code2 },
  { id: "creator", label: "Creator", icon: Sparkles },
  { id: "tools", label: "AI Tools", icon: Wrench },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "settings", label: "Settings", icon: Settings },
];

const MOBILE_PRIMARY: ScreenId[] = ["home", "chat", "voice", "tools"];

export default function App() {
  const [appData, setAppData] = useState<MoonAppData>(() => loadMoonData());
  const [activeScreen, setActiveScreen] = useState<ScreenId>("home");
  const [activeTool, setActiveTool] = useState<ToolId>("search");
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveMoonData(appData);
  }, [appData]);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function updateSettings(patch: Partial<MoonSettings>) {
    setAppData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }

  function navigate(screen: ScreenId, tool?: ToolId) {
    setActiveScreen(screen);
    if (tool) setActiveTool(tool);
    setMobileMenuOpen(false);
  }

  function addMemory(content: string, category: MemoryItem["category"] = "personal") {
    const now = new Date().toISOString();
    setAppData((prev) => ({
      ...prev,
      memories: [{ id: `mem-${Date.now()}`, category, content, createdAt: now, updatedAt: now }, ...prev.memories],
    }));
  }

  function updateMemory(id: string, content: string, category: MemoryItem["category"]) {
    const now = new Date().toISOString();
    setAppData((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === id ? { ...m, content, category, updatedAt: now } : m)),
    }));
  }

  function deleteMemory(id: string) {
    setAppData((prev) => ({ ...prev, memories: prev.memories.filter((m) => m.id !== id) }));
  }

  function addNote(title: string, body: string) {
    setAppData((prev) => ({
      ...prev,
      notes: [{ id: `note-${Date.now()}`, title, body, updatedAt: new Date().toISOString() }, ...prev.notes],
    }));
  }

  function addReminder(text: string, dueLabel = "Today") {
    setAppData((prev) => ({
      ...prev,
      reminders: [
        { id: `rem-${Date.now()}`, text, dueLabel, done: false, createdAt: new Date().toISOString() },
        ...prev.reminders,
      ],
    }));
  }

  function addTask(title: string) {
    setAppData((prev) => ({
      ...prev,
      tasks: [
        { id: `task-${Date.now()}`, title, priority: "medium", done: false, createdAt: new Date().toISOString() },
        ...prev.tasks,
      ],
    }));
  }

  async function runBackgroundJob(title: string, detail: string) {
    const id = `job-${Date.now()}`;
    const newJob: BackgroundJob = {
      id,
      title,
      detail,
      status: "running",
      progress: 25,
      createdAt: new Date().toISOString(),
    };
    setAppData((prev) => ({ ...prev, backgroundJobs: [newJob, ...prev.backgroundJobs] }));
    notify(`Started task: ${title}`);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Background task "${title}": ${detail}`,
          mode: "assistant",
          autoSwitch: false,
          language: appData.settings.language,
          nickname: appData.settings.nickname,
          model: appData.settings.model,
          stream: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Task failed");

      setAppData((prev) => ({
        ...prev,
        backgroundJobs: prev.backgroundJobs.map((j) =>
          j.id === id ? { ...j, status: "completed", progress: 100, result: data.text } : j
        ),
      }));
      notify(`Completed: ${title}`);
      if (appData.settings.backgroundNotifications && typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification("YOUR MOON AI task complete", { body: title });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Task failed";
      setAppData((prev) => ({
        ...prev,
        backgroundJobs: prev.backgroundJobs.map((j) =>
          j.id === id ? { ...j, status: "failed", progress: 100, result: msg } : j
        ),
      }));
      notify(`Task failed: ${title}`);
    }
  }

  return (
    <div className="min-h-screen bg-[#070812] text-[#EDF0FF] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-[#BAC6FF]/10 bg-[#090B17] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#BAC6FF]/10">
          <Moon className="w-5 h-5 text-[#A78BFA] shrink-0" />
          <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            YOUR MOON AI
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#151A36] text-white"
                    : "text-[#98A2C4] hover:bg-[#101428] hover:text-white"
                }`}
              >
                <item.icon className={`w-4 h-4 shrink-0 ${active ? "text-[#F472B6]" : "text-[#7C9CFF]"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#BAC6FF]/10 text-xs text-[#98A2C4] space-y-1">
          <p className="text-[#EDF0FF] font-medium capitalize">{appData.settings.defaultPersonality} mode</p>
          <p>English · Hindi · Odia</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile compact header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between gap-4 bg-[#070812]/90 backdrop-blur-md border-b border-[#BAC6FF]/10">
          <button
            type="button"
            onClick={() => navigate("home")}
            className="flex items-center gap-2 font-display text-base font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Moon className="w-5 h-5 text-[#A78BFA]" />
            YOUR MOON AI
          </button>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="w-10 h-10 rounded-xl bg-[#0E1122] border border-[#BAC6FF]/15 flex items-center justify-center text-white cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {/* Mobile drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-x-0 top-14 z-40 bg-[#090B17] border-b border-[#BAC6FF]/15 p-3 grid grid-cols-2 gap-1.5 shadow-2xl">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex items-center gap-2.5 px-3 py-3 rounded-xl text-sm font-medium cursor-pointer ${
                  activeScreen === item.id ? "bg-[#151A36] text-white" : "text-[#98A2C4]"
                }`}
              >
                <item.icon className="w-4 h-4 text-[#7C9CFF]" />
                {item.label}
              </button>
            ))}
          </div>
        )}

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-8">
          {activeScreen === "home" && (
            <HomeView
              settings={appData.settings}
              reminders={appData.reminders}
              tasks={appData.tasks}
              memories={appData.memories}
              onChangeMode={(mode) => updateSettings({ defaultPersonality: mode })}
              onNavigate={navigate}
              onQuickSend={(text) => {
                setPendingPrompt(text);
                setActiveScreen("chat");
              }}
              onToggleReminder={(id) =>
                setAppData((prev) => ({
                  ...prev,
                  reminders: prev.reminders.map((r) => (r.id === id ? { ...r, done: !r.done } : r)),
                }))
              }
            />
          )}

          {activeScreen === "chat" && (
            <ChatView
              settings={appData.settings}
              messages={appData.messages}
              memories={appData.memories}
              pendingPrompt={pendingPrompt}
              onClearPendingPrompt={() => setPendingPrompt(null)}
              onMessagesChange={(messages) => setAppData((prev) => ({ ...prev, messages }))}
              onUpdateSettings={updateSettings}
              onAddMemory={addMemory}
              onAddNote={addNote}
              onAddReminder={addReminder}
              onAddTask={addTask}
              onNavigate={navigate}
              onNotify={notify}
            />
          )}

          {activeScreen === "voice" && (
            <VoiceView
              settings={appData.settings}
              memories={appData.memories}
              voiceCommands={appData.voiceCommands}
              onUpdateSettings={updateSettings}
              onNavigate={navigate}
              onAddNote={addNote}
              onNotify={notify}
            />
          )}

          {activeScreen === "vision" && (
            <VisionView settings={appData.settings} onNotify={notify} />
          )}

          {activeScreen === "coding" && (
            <CodingStudioView settings={appData.settings} onNotify={notify} />
          )}

          {activeScreen === "creator" && (
            <CreatorStudioView settings={appData.settings} onNotify={notify} />
          )}

          {activeScreen === "tools" && (
            <ToolsView
              settings={appData.settings}
              activeTool={activeTool}
              notes={appData.notes}
              reminders={appData.reminders}
              tasks={appData.tasks}
              events={appData.events}
              voiceCommands={appData.voiceCommands}
              backgroundJobs={appData.backgroundJobs}
              onSelectTool={setActiveTool}
              onNotesChange={(notes) => setAppData((prev) => ({ ...prev, notes }))}
              onRemindersChange={(reminders) => setAppData((prev) => ({ ...prev, reminders }))}
              onTasksChange={(tasks) => setAppData((prev) => ({ ...prev, tasks }))}
              onEventsChange={(events) => setAppData((prev) => ({ ...prev, events }))}
              onVoiceCommandsChange={(voiceCommands) => setAppData((prev) => ({ ...prev, voiceCommands }))}
              onRunBackgroundJob={runBackgroundJob}
              onClearCompletedJobs={() =>
                setAppData((prev) => ({
                  ...prev,
                  backgroundJobs: prev.backgroundJobs.filter((j) => j.status !== "completed"),
                }))
              }
              onNotify={notify}
            />
          )}

          {activeScreen === "memory" && (
            <MemoryView
              appData={appData}
              onAddMemory={addMemory}
              onUpdateMemory={updateMemory}
              onDeleteMemory={deleteMemory}
              onImportData={(restored) => setAppData(restored)}
              onNotify={notify}
            />
          )}

          {activeScreen === "settings" && (
            <SettingsView
              settings={appData.settings}
              onUpdateSettings={updateSettings}
              onResetAll={() => {
                clearMoonData();
                setAppData(INITIAL_APP_DATA);
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (<= 15% sticky height with header) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#090B17]/95 backdrop-blur-md border-t border-[#BAC6FF]/12 grid grid-cols-5 items-center"
      >
        {MOBILE_PRIMARY.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const active = activeScreen === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                active ? "text-[#F472B6]" : "text-[#98A2C4]"
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="truncate">{item.label.replace("AI ", "")}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className={`h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
            !MOBILE_PRIMARY.includes(activeScreen) ? "text-[#F472B6]" : "text-[#98A2C4]"
          }`}
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 px-4 py-2.5 rounded-xl bg-[#1A2040] border border-[#BAC6FF]/20 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
