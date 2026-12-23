import { useRef, useState } from "react";
import { Download, Edit3, Plus, Search, Trash2, Upload } from "lucide-react";
import { MemoryItem, MoonAppData } from "../types/moon";
import { exportEncryptedBackup, importBackup } from "../utils/storage";

interface MemoryViewProps {
  appData: MoonAppData;
  onAddMemory: (content: string, category: MemoryItem["category"]) => void;
  onUpdateMemory: (id: string, content: string, category: MemoryItem["category"]) => void;
  onDeleteMemory: (id: string) => void;
  onImportData: (data: MoonAppData) => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES: MemoryItem["category"][] = [
  "identity",
  "preference",
  "instruction",
  "project",
  "personal",
  "conversation",
];

export function MemoryView({
  appData,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onImportData,
  onNotify,
}: MemoryViewProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryItem["category"]>("preference");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editCategory, setEditCategory] = useState<MemoryItem["category"]>("preference");
  const [passphrase, setPassphrase] = useState("");
  const [showArchive, setShowArchive] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = appData.memories.filter((m) => {
    const matchCat = categoryFilter === "all" || m.category === categoryFilter;
    const matchQ = !query.trim() || m.content.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  async function handleExport() {
    const content = await exportEncryptedBackup(appData, passphrase);
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = passphrase.trim() ? "moon-backup-encrypted.json" : "moon-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    onNotify(passphrase.trim() ? "Exported AES-GCM encrypted backup." : "Exported JSON backup.");
  }

  async function handleImport(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      const restored = await importBackup(text, passphrase);
      onImportData(restored);
      onNotify("Backup restored successfully.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not import backup.");
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Memory Manager</h2>
          <p className="text-sm text-[#98A2C4]">
            Persistent local memory ({appData.memories.length} items) · You control every detail Moon remembers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowArchive((p) => !p)}
          className="h-10 px-4 rounded-xl bg-[#0E1122] hover:bg-[#141830] border border-[#BAC6FF]/15 text-xs font-medium text-white cursor-pointer"
        >
          {showArchive ? "View Memories" : `Conversation Archive (${appData.messages.length})`}
        </button>
      </div>

      {!showArchive ? (
        <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_0.75fr] gap-6">
          <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-5">
            {/* Search & filter */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#98A2C4] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search memories..."
                  className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white focus:outline-none focus:border-[#7C9CFF]"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white capitalize"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Add memory */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newContent.trim()) return;
                onAddMemory(newContent.trim(), newCategory);
                setNewContent("");
                onNotify("Memory added.");
              }}
              className="flex flex-col sm:flex-row gap-2 pt-1"
            >
              <input
                type="text"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Add something you want Moon to remember..."
                className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white focus:outline-none focus:border-[#7C9CFF]"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MemoryItem["category"])}
                className="h-11 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-xs text-white capitalize"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="h-11 px-4 rounded-xl bg-[#7C9CFF] text-[#070812] font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Save
              </button>
            </form>

            {/* List */}
            {filtered.length === 0 ? (
              <p className="text-sm text-[#98A2C4] py-8 text-center">No matching memories yet.</p>
            ) : (
              <ul className="divide-y divide-[#BAC6FF]/10">
                {filtered.map((mem) => (
                  <li key={mem.id} className="py-4 space-y-2">
                    {editingId === mem.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          className="w-full p-3 rounded-xl bg-[#070812] border border-[#7C9CFF] text-sm text-white"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as MemoryItem["category"])}
                            className="h-9 px-2.5 rounded-lg bg-[#070812] border border-[#BAC6FF]/15 text-xs text-white capitalize"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateMemory(mem.id, editText.trim(), editCategory);
                              setEditingId(null);
                              onNotify("Memory updated.");
                            }}
                            className="h-9 px-3 rounded-lg bg-[#7C9CFF] text-[#070812] text-xs font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="h-9 px-3 rounded-lg bg-[#141830] text-xs text-[#98A2C4] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <p className="text-xs text-[#A78BFA] capitalize">
                            {mem.category} · Updated {new Date(mem.updatedAt).toLocaleDateString()}
                          </p>
                          <p className="text-sm text-[#EDF0FF] leading-relaxed">{mem.content}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Edit memory"
                            onClick={() => {
                              setEditingId(mem.id);
                              setEditText(mem.content);
                              setEditCategory(mem.category);
                            }}
                            className="p-2 rounded-lg text-[#98A2C4] hover:text-white hover:bg-[#141830] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete memory"
                            onClick={() => {
                              onDeleteMemory(mem.id);
                              onNotify("Memory deleted.");
                            }}
                            className="p-2 rounded-lg text-[#98A2C4] hover:text-rose-300 hover:bg-[#141830] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Backup & Encryption Panel */}
          <aside className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4 h-fit">
            <h3 className="font-display text-lg font-semibold text-white">Encrypted backup</h3>
            <p className="text-xs text-[#98A2C4] leading-relaxed">
              Export all memories, notes, tasks, reminders, and settings. Adding a passphrase encrypts the file in your browser using AES-256-GCM before downloading.
            </p>
            <label className="block space-y-1">
              <span className="text-xs text-[#98A2C4]">Optional backup passphrase</span>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Leave blank for plain JSON"
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => void handleExport()}
              className="w-full h-11 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/20 text-sm font-medium text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export Backup
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => void handleImport(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full h-11 rounded-xl bg-[#070812] hover:bg-[#141830] border border-[#BAC6FF]/15 text-sm text-[#EDF0FF] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" /> Import Backup
            </button>
          </aside>
        </div>
      ) : (
        <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">Conversation History</h3>
          {appData.messages.length === 0 ? (
            <p className="text-sm text-[#98A2C4]">No saved messages yet.</p>
          ) : (
            <ul className="divide-y divide-[#BAC6FF]/10 max-h-[540px] overflow-y-auto">
              {appData.messages.map((m) => (
                <li key={m.id} className="py-3 space-y-1">
                  <p className="text-xs text-[#98A2C4] tabular-nums">
                    {m.role === "user" ? "You" : `Moon (${m.mode})`} · {new Date(m.timestamp).toLocaleString()}
                  </p>
                  <p className="text-sm text-[#EDF0FF] whitespace-pre-wrap">{m.content}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
