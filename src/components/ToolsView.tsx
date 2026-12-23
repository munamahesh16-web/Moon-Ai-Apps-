import { useRef, useState } from "react";
import {
  Bell,
  Calculator,
  Calendar,
  CheckSquare,
  CloudSun,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Languages,
  Layers,
  Loader2,
  Mail,
  MessageCircle,
  Mic,
  Music,
  Play,
  Plus,
  Search,
  Shield,
  Smartphone,
  StickyNote,
  Trash2,
  Upload,
} from "lucide-react";
import {
  BackgroundJob,
  CalendarEvent,
  CustomVoiceCommand,
  MoonSettings,
  NoteItem,
  ReminderItem,
  TaskItem,
  ToolId,
} from "../types/moon";
import { safeEvaluateMath } from "../utils/speech";

interface ToolsViewProps {
  settings: MoonSettings;
  activeTool: ToolId;
  notes: NoteItem[];
  reminders: ReminderItem[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  voiceCommands: CustomVoiceCommand[];
  backgroundJobs: BackgroundJob[];
  onSelectTool: (tool: ToolId) => void;
  onNotesChange: (notes: NoteItem[]) => void;
  onRemindersChange: (reminders: ReminderItem[]) => void;
  onTasksChange: (tasks: TaskItem[]) => void;
  onEventsChange: (events: CalendarEvent[]) => void;
  onVoiceCommandsChange: (cmds: CustomVoiceCommand[]) => void;
  onRunBackgroundJob: (title: string, detail: string) => void;
  onClearCompletedJobs: () => void;
  onNotify: (msg: string) => void;
}

const TOOL_LIST: Array<{ id: ToolId; label: string; group: string; icon: any }> = [
  { id: "search", label: "Web Search", group: "AI", icon: Search },
  { id: "weather", label: "Weather", group: "AI", icon: CloudSun },
  { id: "translate", label: "Translator", group: "AI", icon: Languages },
  { id: "browser", label: "Browser Agent", group: "AI", icon: Globe },
  { id: "document", label: "Doc & PDF Reader", group: "AI", icon: FileText },
  { id: "youtube", label: "YouTube & Music", group: "Media", icon: Music },
  { id: "notes", label: "Notes Manager", group: "Organize", icon: StickyNote },
  { id: "reminders", label: "Reminders", group: "Organize", icon: Bell },
  { id: "tasks", label: "Daily Tasks", group: "Organize", icon: CheckSquare },
  { id: "calendar", label: "Calendar", group: "Organize", icon: Calendar },
  { id: "calculator", label: "Calculator", group: "Utilities", icon: Calculator },
  { id: "email", label: "Email Assistant", group: "Drafts", icon: Mail },
  { id: "whatsapp", label: "WhatsApp Draft", group: "Drafts", icon: MessageCircle },
  { id: "launcher", label: "App Launcher", group: "System", icon: Smartphone },
  { id: "commands", label: "Voice Commands", group: "System", icon: Mic },
  { id: "background", label: "Background Tasks", group: "System", icon: Layers },
  { id: "guardian", label: "Voice Guardian", group: "System", icon: Shield },
];

export function ToolsView({
  settings,
  activeTool,
  notes,
  reminders,
  tasks,
  events,
  voiceCommands,
  backgroundJobs,
  onSelectTool,
  onNotesChange,
  onRemindersChange,
  onTasksChange,
  onEventsChange,
  onVoiceCommandsChange,
  onRunBackgroundJob,
  onClearCompletedJobs,
  onNotify,
}: ToolsViewProps) {
  const [aiQuery, setAiQuery] = useState("");
  const [aiTarget, setAiTarget] = useState("Hindi");
  const [aiRecipient, setAiRecipient] = useState("");
  const [aiTone, setAiTone] = useState("Warm and polite");
  const [aiUrl, setAiUrl] = useState("");
  const [docText, setDocText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState<string>("");
  const [aiSources, setAiSources] = useState<Array<{ url: string; title?: string }>>([]);
  const [emailDraft, setEmailDraft] = useState<{ subject: string; body: string } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Calculator
  const [calcExpr, setCalcExpr] = useState("24 * 12 + 8");
  const [calcResult, setCalcResult] = useState("");

  // Local CRUD inputs
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [remText, setRemText] = useState("");
  const [remDue, setRemDue] = useState("Tomorrow, 9:00 AM");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskItem["priority"]>("medium");
  const [evtTitle, setEvtTitle] = useState("");
  const [evtDate, setEvtDate] = useState(new Date().toISOString().slice(0, 10));
  const [evtTime, setEvtTime] = useState("10:00");
  const [cmdPhrase, setCmdPhrase] = useState("");
  const [cmdType, setCmdType] = useState<CustomVoiceCommand["actionType"]>("prompt");
  const [cmdPayload, setCmdPayload] = useState("");
  const [cmdProtected, setCmdProtected] = useState(false);
  const [bgTitle, setBgTitle] = useState("");
  const [bgDetail, setBgDetail] = useState("");
  const [ytQuery, setYtQuery] = useState("Arijit Singh romantic songs");

  const docFileRef = useRef<HTMLInputElement>(null);

  function selectTool(tool: ToolId) {
    onSelectTool(tool);
    setAiOutput("");
    setAiSources([]);
    setEmailDraft(null);
    setAiError(null);
  }

  async function callToolApi(tool: string, extra: Record<string, unknown> = {}) {
    setAiLoading(true);
    setAiError(null);
    setAiOutput("");
    setAiSources([]);
    setEmailDraft(null);
    try {
      const res = await fetch("/api/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool,
          model: settings.model,
          input: aiQuery,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tool request failed.");
      if (tool === "email") {
        setEmailDraft(data);
      } else {
        setAiOutput(data.text || "");
        setAiSources(Array.isArray(data.sources) ? data.sources : []);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleDocUpload(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    setDocText(text.slice(0, 24000));
    onNotify(`Loaded ${file.name} (${Math.min(text.length, 24000)} chars).`);
  }

  function safeOpenUrl(url: string) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.click();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 pb-8">
      {/* Tool Selector Sidebar */}
      <aside className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-3 h-fit">
        <p className="px-3 py-2 text-xs text-[#98A2C4]">AI Tools Directory</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
          {TOOL_LIST.map((t) => {
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTool(t.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-medium transition-colors cursor-pointer ${
                  active ? "bg-[#1A2040] text-white" : "text-[#98A2C4] hover:bg-[#141830] hover:text-white"
                }`}
              >
                <t.icon className="w-4 h-4 shrink-0 text-[#7C9CFF]" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active Tool Workspace */}
      <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-5 min-h-[480px]">
        {/* Web Search & Weather */}
        {(activeTool === "search" || activeTool === "weather") && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-white">
                {activeTool === "search" ? "Web Search (Grounded)" : "Weather Assistant"}
              </h2>
              <p className="text-xs text-[#98A2C4]">
                {activeTool === "search"
                  ? "Answers grounded with live Google Search citations."
                  : "Enter a city name to fetch current grounded weather conditions."}
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!aiQuery.trim() && activeTool === "search") return;
                void callToolApi(activeTool);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder={activeTool === "search" ? "Search anything on the web..." : "e.g., Bhubaneswar, Odisha"}
                className="flex-1 h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <button
                type="submit"
                disabled={aiLoading}
                className="h-11 px-5 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                {activeTool === "search" ? "Search" : "Check Weather"}
              </button>
            </form>
            {aiError && <p className="text-xs text-rose-300">{aiError}</p>}
            {aiOutput && (
              <div className="space-y-3 p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12">
                <p className="text-sm text-[#EDF0FF] whitespace-pre-wrap leading-relaxed">{aiOutput}</p>
                {aiSources.length > 0 && (
                  <div className="pt-3 border-t border-[#BAC6FF]/10 space-y-1">
                    <p className="text-xs text-[#98A2C4]">Sources</p>
                    <ul className="space-y-1">
                      {aiSources.map((s) => (
                        <li key={s.url}>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[#7C9CFF] hover:underline flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate">{s.title || s.url}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Translator */}
        {activeTool === "translate" && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-white">Multilingual Translator</h2>
              <p className="text-xs text-[#98A2C4]">Natural translations across English, Hindi (हिन्दी), Odia (ଓଡ଼ିଆ), and more.</p>
            </div>
            <textarea
              rows={4}
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="Enter text to translate..."
              className="w-full p-3.5 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            />
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={aiTarget}
                onChange={(e) => setAiTarget(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              >
                <option>Hindi</option>
                <option>Odia</option>
                <option>English</option>
                <option>Bengali</option>
                <option>Tamil</option>
                <option>Spanish</option>
                <option>French</option>
              </select>
              <button
                type="button"
                disabled={aiLoading || !aiQuery.trim()}
                onClick={() => void callToolApi("translate", { targetLanguage: aiTarget })}
                className="h-10 px-5 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Translate to {aiTarget}
              </button>
            </div>
            {aiError && <p className="text-xs text-rose-300">{aiError}</p>}
            {aiOutput && (
              <div className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 text-sm text-[#EDF0FF] whitespace-pre-wrap leading-relaxed">
                {aiOutput}
              </div>
            )}
          </>
        )}

        {/* Web Browser URL Agent */}
        {activeTool === "browser" && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-white">Web Browser Agent</h2>
              <p className="text-xs text-[#98A2C4]">Fetch and summarize any public webpage using URL context.</p>
            </div>
            <input
              type="url"
              value={aiUrl}
              onChange={(e) => setAiUrl(e.target.value)}
              placeholder="https://example.com/article"
              className="w-full h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            />
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="What should Moon extract or summarize?"
              className="w-full h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            />
            <button
              type="button"
              disabled={aiLoading || !aiUrl.trim()}
              onClick={() => void callToolApi("browser", { url: aiUrl })}
              className="h-11 px-5 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              Read &amp; Summarize
            </button>
            {aiError && <p className="text-xs text-rose-300">{aiError}</p>}
            {aiOutput && (
              <div className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 text-sm text-[#EDF0FF] whitespace-pre-wrap leading-relaxed">
                {aiOutput}
              </div>
            )}
          </>
        )}

        {/* Document & PDF Text Reader */}
        {activeTool === "document" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-white">Document &amp; Text Reader</h2>
                <p className="text-xs text-[#98A2C4]">Upload TXT, MD, CSV, or JSON files — or paste PDF text to summarize.</p>
              </div>
              <input
                ref={docFileRef}
                type="file"
                accept=".txt,.md,.csv,.json,.log,.kt,.py"
                className="hidden"
                onChange={(e) => void handleDocUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => docFileRef.current?.click()}
                className="h-10 px-3.5 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/15 text-xs font-medium text-white flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" /> Upload Document
              </button>
            </div>
            <textarea
              rows={6}
              value={docText}
              onChange={(e) => setDocText(e.target.value)}
              placeholder="Paste document or PDF text here..."
              className="w-full p-3.5 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-xs font-mono text-white"
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="Ask a question or leave blank for a summary..."
                className="flex-1 h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <button
                type="button"
                disabled={aiLoading || !docText.trim()}
                onClick={() => void callToolApi("document", { documentText: docText })}
                className="h-11 px-5 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Analyze
              </button>
            </div>
            {aiError && <p className="text-xs text-rose-300">{aiError}</p>}
            {aiOutput && (
              <div className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 text-sm text-[#EDF0FF] whitespace-pre-wrap leading-relaxed">
                {aiOutput}
              </div>
            )}
          </>
        )}

        {/* YouTube & Music Launcher */}
        {activeTool === "youtube" && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-white">YouTube &amp; Music Assistant</h2>
              <p className="text-xs text-[#98A2C4]">
                Opens real YouTube and YouTube Music searches while respecting platform playback rules.
              </p>
            </div>
            <input
              type="text"
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              placeholder="Search song, artist, or playlist..."
              className="w-full h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => safeOpenUrl(`https://music.youtube.com/search?q=${encodeURIComponent(ytQuery)}`)}
                className="h-11 px-5 rounded-xl bg-[#F472B6] text-[#070812] font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" /> Open YouTube Music
              </button>
              <button
                type="button"
                onClick={() => safeOpenUrl(`https://www.youtube.com/results?search_query=${encodeURIComponent(ytQuery)}`)}
                className="h-11 px-5 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/20 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" /> Search YouTube
              </button>
            </div>
            <div className="pt-3 border-t border-[#BAC6FF]/10 flex flex-wrap gap-2">
              {["Arijit Singh romantic songs", "Odia romantic melodies", "Late night lo-fi study beats", "Bollywood soft acoustics"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setYtQuery(preset)}
                  className="px-3 py-2 rounded-xl bg-[#070812] hover:bg-[#141830] border border-[#BAC6FF]/12 text-xs text-[#EDF0FF] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#98A2C4]">
              Media session pause/next/previous hardware controls run inside the Android build using Android MediaSessionManager after permission approval.
            </p>
          </>
        )}

        {/* Calculator */}
        {activeTool === "calculator" && (
          <>
            <h2 className="font-display text-xl font-semibold text-white">Calculator</h2>
            <p className="text-xs text-[#98A2C4]">Safe expression evaluator supporting +, -, *, /, %, ^, and parentheses.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  setCalcResult(safeEvaluateMath(calcExpr));
                } catch (err) {
                  setCalcResult(err instanceof Error ? err.message : "Invalid expression");
                }
              }}
              className="flex flex-col sm:flex-row gap-2 max-w-md"
            >
              <input
                type="text"
                value={calcExpr}
                onChange={(e) => setCalcExpr(e.target.value)}
                className="flex-1 h-12 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-base font-mono text-white"
              />
              <button
                type="submit"
                className="h-12 px-5 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm cursor-pointer"
              >
                Calculate
              </button>
            </form>
            {calcResult && (
              <div className="p-5 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 max-w-md">
                <p className="text-xs text-[#98A2C4]">Result</p>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">{calcResult}</p>
              </div>
            )}
          </>
        )}

        {/* Notes Manager */}
        {activeTool === "notes" && (
          <>
            <h2 className="font-display text-xl font-semibold text-white">Notes Manager</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteTitle.trim() && !noteBody.trim()) return;
                onNotesChange([
                  {
                    id: `note-${Date.now()}`,
                    title: noteTitle.trim() || "Untitled Note",
                    body: noteBody.trim(),
                    updatedAt: new Date().toISOString(),
                  },
                  ...notes,
                ]);
                setNoteTitle("");
                setNoteBody("");
                onNotify("Note saved.");
              }}
              className="space-y-2"
            >
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title..."
                className="w-full h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <textarea
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write your note..."
                className="w-full p-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Note
              </button>
            </form>
            <ul className="divide-y divide-[#BAC6FF]/10">
              {notes.map((n) => (
                <li key={n.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-white">{n.title}</h3>
                    <p className="text-sm text-[#98A2C4] whitespace-pre-wrap">{n.body}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => onNotesChange(notes.filter((x) => x.id !== n.id))}
                    className="p-2 text-[#98A2C4] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Reminders */}
        {activeTool === "reminders" && (
          <>
            <h2 className="font-display text-xl font-semibold text-white">Reminder Manager</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!remText.trim()) return;
                onRemindersChange([
                  {
                    id: `rem-${Date.now()}`,
                    text: remText.trim(),
                    dueLabel: remDue.trim() || "Anytime",
                    done: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...reminders,
                ]);
                setRemText("");
                onNotify("Reminder created.");
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={remText}
                onChange={(e) => setRemText(e.target.value)}
                placeholder="Reminder text..."
                className="flex-1 h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <input
                type="text"
                value={remDue}
                onChange={(e) => setRemDue(e.target.value)}
                placeholder="When?"
                className="sm:w-44 h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-xs text-white"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Save
              </button>
            </form>
            <ul className="divide-y divide-[#BAC6FF]/10">
              {reminders.map((r) => (
                <li key={r.id} className="py-3 flex items-center justify-between gap-3">
                  <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={r.done}
                      onChange={() =>
                        onRemindersChange(reminders.map((x) => (x.id === r.id ? { ...x, done: !x.done } : x)))
                      }
                      className="mt-1 w-4 h-4 accent-[#7C9CFF]"
                    />
                    <div className="min-w-0">
                      <p className={`text-sm ${r.done ? "line-through text-[#98A2C4]" : "text-white"}`}>{r.text}</p>
                      <p className="text-xs text-[#98A2C4] tabular-nums">{r.dueLabel}</p>
                    </div>
                  </label>
                  <button
                    type="button"
                    aria-label="Delete reminder"
                    onClick={() => onRemindersChange(reminders.filter((x) => x.id !== r.id))}
                    className="p-2 text-[#98A2C4] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Tasks */}
        {activeTool === "tasks" && (
          <>
            <h2 className="font-display text-xl font-semibold text-white">Daily Task Manager</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!taskTitle.trim()) return;
                onTasksChange([
                  {
                    id: `task-${Date.now()}`,
                    title: taskTitle.trim(),
                    priority: taskPriority,
                    done: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...tasks,
                ]);
                setTaskTitle("");
                onNotify("Task added.");
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="New task..."
                className="flex-1 h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as TaskItem["priority"])}
                className="h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-xs text-white capitalize"
              >
                <option value="high">High priority</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add Task
              </button>
            </form>
            <ul className="divide-y divide-[#BAC6FF]/10">
              {tasks.map((t) => (
                <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={t.done}
                      onChange={() =>
                        onTasksChange(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))
                      }
                      className="w-4 h-4 accent-[#7C9CFF]"
                    />
                    <span className={`text-sm truncate ${t.done ? "line-through text-[#98A2C4]" : "text-white"}`}>
                      {t.title}
                    </span>
                  </label>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-[#98A2C4] capitalize">{t.priority}</span>
                    <button
                      type="button"
                      aria-label="Delete task"
                      onClick={() => onTasksChange(tasks.filter((x) => x.id !== t.id))}
                      className="p-1.5 text-[#98A2C4] hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Calendar */}
        {activeTool === "calendar" && (
          <>
            <h2 className="font-display text-xl font-semibold text-white">Calendar Assistant</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!evtTitle.trim()) return;
                onEventsChange([
                  {
                    id: `evt-${Date.now()}`,
                    title: evtTitle.trim(),
                    date: evtDate,
                    time: evtTime,
                    notes: "",
                  },
                  ...events,
                ]);
                setEvtTitle("");
                onNotify("Event added to calendar.");
              }}
              className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2"
            >
              <input
                type="text"
                value={evtTitle}
                onChange={(e) => setEvtTitle(e.target.value)}
                placeholder="Event title..."
                className="h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <input
                type="date"
                value={evtDate}
                onChange={(e) => setEvtDate(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-xs text-white"
              />
              <input
                type="time"
                value={evtTime}
                onChange={(e) => setEvtTime(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-xs text-white"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-xs cursor-pointer"
              >
                Add
              </button>
            </form>
            <ul className="divide-y divide-[#BAC6FF]/10">
              {events.map((ev) => (
                <li key={ev.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-white">{ev.title}</p>
                    <p className="text-xs text-[#98A2C4] tabular-nums">{ev.date} · {ev.time}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete event"
                    onClick={() => onEventsChange(events.filter((x) => x.id !== ev.id))}
                    className="p-2 text-[#98A2C4] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Email Draft Assistant */}
        {activeTool === "email" && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-white">Email Draft Assistant</h2>
              <p className="text-xs text-[#98A2C4]">Drafts wait for your review — Moon never sends emails automatically.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={aiRecipient}
                onChange={(e) => setAiRecipient(e.target.value)}
                placeholder="Recipient name or email..."
                className="h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <input
                type="text"
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
                placeholder="Tone (e.g., Professional, Warm)"
                className="h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
            </div>
            <textarea
              rows={3}
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="What should this email say?"
              className="w-full p-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            />
            <button
              type="button"
              disabled={aiLoading || !aiQuery.trim()}
              onClick={() => void callToolApi("email", { recipient: aiRecipient, tone: aiTone })}
              className="h-10 px-5 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              Draft Email
            </button>
            {aiError && <p className="text-xs text-rose-300">{aiError}</p>}
            {emailDraft && (
              <div className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 space-y-3">
                <p className="text-xs text-[#A78BFA]">Subject: {emailDraft.subject}</p>
                <p className="text-sm text-[#EDF0FF] whitespace-pre-wrap">{emailDraft.body}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`Subject: ${emailDraft.subject}\n\n${emailDraft.body}`);
                      onNotify("Email draft copied.");
                    }}
                    className="h-9 px-3 rounded-lg bg-[#141830] text-xs text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Draft
                  </button>
                  <a
                    href={`mailto:${encodeURIComponent(aiRecipient)}?subject=${encodeURIComponent(emailDraft.subject)}&body=${encodeURIComponent(emailDraft.body)}`}
                    className="h-9 px-3 rounded-lg bg-[#7C9CFF] text-[#070812] text-xs font-semibold flex items-center gap-1.5"
                  >
                    Approve &amp; Open Mail App
                  </a>
                </div>
              </div>
            )}
          </>
        )}

        {/* WhatsApp Draft Assistant */}
        {activeTool === "whatsapp" && (
          <>
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-white">WhatsApp Message Assistant</h2>
              <p className="text-xs text-[#98A2C4]">Drafts are approved by you before opening WhatsApp.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={aiRecipient}
                onChange={(e) => setAiRecipient(e.target.value)}
                placeholder="Who is it for?"
                className="h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <input
                type="text"
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
                placeholder="Tone (friendly, sweet, concise)"
                className="h-10 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
            </div>
            <textarea
              rows={3}
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="What do you want to tell them?"
              className="w-full p-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            />
            <button
              type="button"
              disabled={aiLoading || !aiQuery.trim()}
              onClick={() => void callToolApi("whatsapp", { recipient: aiRecipient, tone: aiTone })}
              className="h-10 px-5 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              Draft WhatsApp Message
            </button>
            {aiError && <p className="text-xs text-rose-300">{aiError}</p>}
            {aiOutput && (
              <div className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 space-y-3">
                <p className="text-sm text-[#EDF0FF] whitespace-pre-wrap">{aiOutput}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(aiOutput);
                      onNotify("WhatsApp draft copied.");
                    }}
                    className="h-9 px-3 rounded-lg bg-[#141830] text-xs text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => safeOpenUrl(`https://wa.me/?text=${encodeURIComponent(aiOutput)}`)}
                    className="h-9 px-3 rounded-lg bg-[#7C9CFF] text-[#070812] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Approve &amp; Open WhatsApp
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* App Launcher */}
        {activeTool === "launcher" && (
          <>
            <h2 className="font-display text-xl font-semibold text-white">App &amp; Web Launcher</h2>
            <p className="text-xs text-[#98A2C4]">
              Opens official web destinations directly. Native Android package intents run in the APK build.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { name: "YouTube", url: "https://www.youtube.com" },
                { name: "YouTube Music", url: "https://music.youtube.com" },
                { name: "WhatsApp Web", url: "https://web.whatsapp.com" },
                { name: "Gmail", url: "https://mail.google.com" },
                { name: "Google Calendar", url: "https://calendar.google.com" },
                { name: "Google Drive", url: "https://drive.google.com" },
              ].map((app) => (
                <button
                  key={app.name}
                  type="button"
                  onClick={() => safeOpenUrl(app.url)}
                  className="p-4 rounded-2xl bg-[#070812] hover:bg-[#141830] border border-[#BAC6FF]/12 text-left space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-white">{app.name}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#7C9CFF]" />
                  </div>
                  <p className="text-xs text-[#98A2C4]">Open external link</p>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Custom Voice Commands */}
        {activeTool === "commands" && (
          <>
            <h2 className="font-display text-xl font-semibold text-white">Custom Voice Commands</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cmdPhrase.trim() || !cmdPayload.trim()) return;
                onVoiceCommandsChange([
                  {
                    id: `cmd-${Date.now()}`,
                    phrase: cmdPhrase.trim().toLowerCase(),
                    actionType: cmdType,
                    payload: cmdPayload.trim(),
                    protected: cmdProtected,
                  },
                  ...voiceCommands,
                ]);
                setCmdPhrase("");
                setCmdPayload("");
                onNotify("Custom voice command saved.");
              }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={cmdPhrase}
                  onChange={(e) => setCmdPhrase(e.target.value)}
                  placeholder="Trigger phrase (e.g., study mode)"
                  className="h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
                />
                <select
                  value={cmdType}
                  onChange={(e) => setCmdType(e.target.value as CustomVoiceCommand["actionType"])}
                  className="h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
                >
                  <option value="prompt">Ask Moon prompt</option>
                  <option value="youtube">Search YouTube Music</option>
                  <option value="note">Save Note</option>
                  <option value="tool">Open Tool ID</option>
                </select>
              </div>
              <input
                type="text"
                value={cmdPayload}
                onChange={(e) => setCmdPayload(e.target.value)}
                placeholder="Action value (song query, prompt text, or tool ID like email)..."
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[#98A2C4] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cmdProtected}
                    onChange={(e) => setCmdProtected(e.target.checked)}
                    className="w-4 h-4 accent-[#F472B6]"
                  />
                  Protect with Voice Guardian PIN
                </label>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[#7C9CFF] text-[#070812] text-xs font-semibold cursor-pointer"
                >
                  Save Command
                </button>
              </div>
            </form>
            <ul className="divide-y divide-[#BAC6FF]/10">
              {voiceCommands.map((c) => (
                <li key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-white font-medium">
                      “{c.phrase}” {c.protected && <span className="text-xs text-[#F472B6]">· PIN protected</span>}
                    </p>
                    <p className="text-xs text-[#98A2C4] truncate">{c.actionType} · {c.payload}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete command"
                    onClick={() => onVoiceCommandsChange(voiceCommands.filter((x) => x.id !== c.id))}
                    className="p-2 text-[#98A2C4] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Background Tasks Queue */}
        {activeTool === "background" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-white">Background Cloud Task Queue</h2>
                <p className="text-xs text-[#98A2C4]">
                  Queues Gemini tasks with saved state and optional browser completion notifications. Android WorkManager handles closed-app scheduling in the APK build.
                </p>
              </div>
              {backgroundJobs.some((j) => j.status === "completed") && (
                <button
                  type="button"
                  onClick={onClearCompletedJobs}
                  className="h-9 px-3 rounded-lg bg-[#141830] text-xs text-[#98A2C4] hover:text-white cursor-pointer"
                >
                  Clear completed
                </button>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!bgTitle.trim() || !bgDetail.trim()) return;
                onRunBackgroundJob(bgTitle.trim(), bgDetail.trim());
                setBgTitle("");
                setBgDetail("");
              }}
              className="space-y-2"
            >
              <input
                type="text"
                value={bgTitle}
                onChange={(e) => setBgTitle(e.target.value)}
                placeholder="Task title (e.g., Draft study guide for Compose)"
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <textarea
                rows={2}
                value={bgDetail}
                onChange={(e) => setBgDetail(e.target.value)}
                placeholder="Instructions for Moon to complete..."
                className="w-full p-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#7C9CFF] text-[#070812] text-xs font-semibold cursor-pointer"
              >
                Queue Background Task
              </button>
            </form>
            {backgroundJobs.length === 0 ? (
              <p className="text-sm text-[#98A2C4] py-4">No background tasks queued yet.</p>
            ) : (
              <ul className="space-y-3">
                {backgroundJobs.map((job) => (
                  <li key={job.id} className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-white">{job.title}</span>
                      <span className="text-xs text-[#A78BFA] capitalize tabular-nums">
                        {job.status} · {job.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#141830] overflow-hidden">
                      <div
                        className="h-full bg-[#7C9CFF] transition-all duration-300"
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                    {job.result && (
                      <p className="text-xs text-[#EDF0FF]/90 whitespace-pre-wrap pt-1 leading-relaxed">{job.result}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {/* Voice Guardian overview */}
        {activeTool === "guardian" && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">Voice Guardian Security</h2>
            <p className="text-sm text-[#98A2C4] leading-relaxed">
              Voice Guardian adds an explicit confirmation checkpoint for sensitive voice actions so voice recognition alone never triggers unprotected commands.
            </p>
            <div className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 space-y-2 text-sm">
              <p className="text-white">
                Status: {settings.guardianEnabled ? "Enabled (PIN fallback active)" : "Disabled"}
              </p>
              <p className="text-[#98A2C4] tabular-nums">
                Protected voice commands: {voiceCommands.filter((c) => c.protected).length}
              </p>
              <p className="text-xs text-[#98A2C4]">
                Manage your PIN and toggle Voice Guardian inside Settings. Always verify recipients before sending Email or WhatsApp drafts.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
