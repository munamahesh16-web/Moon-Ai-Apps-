import { useRef, useState } from "react";
import { Code2, Copy, Download, FileCode, Loader2, Play, Smartphone, Upload } from "lucide-react";
import { ANDROID_BLUEPRINT_FILES } from "../data/androidBlueprint";
import { MoonSettings } from "../types/moon";

interface CodingStudioViewProps {
  settings: MoonSettings;
  onNotify: (msg: string) => void;
}

interface CodingResult {
  explanation: string;
  code: string;
  filename: string;
  tips: string[];
}

export function CodingStudioView({ settings, onNotify }: CodingStudioViewProps) {
  const [tab, setTab] = useState<"studio" | "android">("studio");
  const [action, setAction] = useState<"generate" | "explain" | "debug" | "improve" | "structure">("generate");
  const [language, setLanguage] = useState("Kotlin (Jetpack Compose)");
  const [prompt, setPrompt] = useState("Create a Jetpack Compose card showing Moon Girlfriend greeting with a voice button.");
  const [existingCode, setExistingCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CodingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedBlueprintId, setSelectedBlueprintId] = useState(ANDROID_BLUEPRINT_FILES[0].id);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedBlueprint =
    ANDROID_BLUEPRINT_FILES.find((f) => f.id === selectedBlueprintId) ?? ANDROID_BLUEPRINT_FILES[0];

  const isHtmlOutput =
    result && (language.toLowerCase().includes("html") || result.filename.endsWith(".html") || /<!doctype html|<html/i.test(result.code));

  async function runCodingTask() {
    if (!prompt.trim() && !existingCode.trim()) return;
    setLoading(true);
    setError(null);
    setShowPreview(false);
    try {
      const res = await fetch("/api/coding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          language,
          prompt,
          existingCode,
          model: settings.model,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Coding Studio request failed.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run coding request.");
    } finally {
      setLoading(false);
    }
  }

  function handleUpload(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setExistingCode(reader.result.slice(0, 16000));
        setAction("explain");
        onNotify(`Loaded ${file.name} into code analyzer.`);
      }
    };
    reader.readAsText(file);
  }

  function downloadFile(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${filename}`);
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Sub-tab */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Moon Coding Studio</h2>
          <p className="text-sm text-[#98A2C4]">
            Generate, debug, and explain code — plus complete Stage 1–6 Android &amp; Termux blueprint files.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#0E1122] border border-[#BAC6FF]/12">
          <button
            type="button"
            onClick={() => setTab("studio")}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              tab === "studio" ? "bg-[#1A2040] text-white" : "text-[#98A2C4] hover:text-white"
            }`}
          >
            <Code2 className="w-4 h-4" /> AI Studio
          </button>
          <button
            type="button"
            onClick={() => setTab("android")}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              tab === "android" ? "bg-[#1A2040] text-white" : "text-[#98A2C4] hover:text-white"
            }`}
          >
            <Smartphone className="w-4 h-4" /> Android Blueprint
          </button>
        </div>
      </div>

      {tab === "studio" ? (
        <div className="grid grid-cols-1 xl:grid-cols-[0.95fr_1.15fr] gap-6">
          {/* Input side */}
          <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4 h-fit">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs text-[#98A2C4]">Task</span>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
                >
                  <option value="generate">Generate code</option>
                  <option value="explain">Explain code</option>
                  <option value="debug">Debug &amp; fix errors</option>
                  <option value="improve">Refactor &amp; improve</option>
                  <option value="structure">Design project structure</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#98A2C4]">Language / Stack</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
                >
                  <option>Kotlin (Jetpack Compose)</option>
                  <option>Java (Android)</option>
                  <option>Python</option>
                  <option>HTML, CSS &amp; JavaScript</option>
                  <option>TypeScript / React</option>
                  <option>Gradle Kotlin DSL</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#98A2C4]">What should we build or fix?</span>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe your feature, error message, or project goal..."
                className="w-full p-3.5 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white placeholder:text-[#98A2C4]/70 focus:outline-none focus:border-[#7C9CFF] resize-y"
              />
            </label>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#98A2C4]">Existing code (optional)</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".kt,.java,.py,.js,.ts,.tsx,.html,.css,.xml,.gradle,.kts,.txt,.md"
                  className="hidden"
                  onChange={(e) => handleUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="text-xs text-[#7C9CFF] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Upload file
                </button>
              </div>
              <textarea
                rows={6}
                value={existingCode}
                onChange={(e) => setExistingCode(e.target.value)}
                placeholder="Paste source code to explain, debug, or refactor..."
                className="w-full p-3.5 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-xs font-mono text-[#EDF0FF] placeholder:text-[#98A2C4]/60 focus:outline-none focus:border-[#7C9CFF] resize-y"
              />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void runCodingTask()}
              className="w-full h-11 rounded-xl bg-[#7C9CFF] hover:bg-[#6A8CF8] disabled:opacity-50 text-[#070812] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Code2 className="w-4 h-4" />}
              Run in Coding Studio
            </button>

            {error && <p className="text-xs text-rose-300">{error}</p>}
            <p className="text-xs text-[#98A2C4] leading-relaxed">
              HTML/CSS/JS output can run inside a restricted sandbox iframe. Native Kotlin/Python code is never executed directly on your device.
            </p>
          </section>

          {/* Output side */}
          <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4 min-h-[420px]">
            {!result ? (
              <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center gap-3 text-[#98A2C4]">
                <FileCode className="w-10 h-10 text-[#7C9CFF]/60" />
                <p className="text-sm max-w-sm">
                  Your generated code, debugging breakdown, and downloadable file will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#A78BFA] font-mono">{result.filename}</p>
                    <h3 className="font-display text-lg font-semibold text-white">Output ready</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isHtmlOutput && (
                      <button
                        type="button"
                        onClick={() => setShowPreview((p) => !p)}
                        className="h-9 px-3 rounded-lg bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" /> {showPreview ? "View Code" : "Sandbox Preview"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(result.code);
                        onNotify("Code copied to clipboard.");
                      }}
                      className="h-9 px-3 rounded-lg bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadFile(result.filename || "moon_code.txt", result.code)}
                      className="h-9 px-3 rounded-lg bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#EDF0FF]/90 leading-relaxed whitespace-pre-wrap">{result.explanation}</p>

                {showPreview && isHtmlOutput ? (
                  <iframe
                    title="Sandboxed HTML preview"
                    sandbox="allow-scripts"
                    srcDoc={result.code}
                    className="w-full h-[380px] rounded-2xl bg-white border border-[#BAC6FF]/20"
                  />
                ) : (
                  <pre className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 text-xs font-mono text-[#EDF0FF] overflow-x-auto max-h-[420px] leading-relaxed">
                    <code>{result.code}</code>
                  </pre>
                )}

                {result.tips?.length > 0 && (
                  <div className="pt-2 border-t border-[#BAC6FF]/10 space-y-1.5">
                    <p className="text-xs text-[#98A2C4]">Notes</p>
                    <ul className="space-y-1 text-xs text-[#EDF0FF]/80 list-disc list-inside">
                      {result.tips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Android + Termux Stage 1-6 Blueprint Explorer */
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6">
          <aside className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-4 space-y-1.5 h-fit">
            <p className="px-2 pb-2 text-xs text-[#98A2C4]">
              Downloadable Kotlin &amp; Termux project files
            </p>
            {ANDROID_BLUEPRINT_FILES.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedBlueprintId(file.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                  selectedBlueprint.id === file.id
                    ? "bg-[#1A2040] text-white"
                    : "text-[#98A2C4] hover:bg-[#141830] hover:text-white"
                }`}
              >
                <p className="text-xs text-[#A78BFA]">{file.stage}</p>
                <p className="text-sm font-medium truncate">{file.path.split("/").pop()}</p>
              </button>
            ))}
          </aside>

          <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-xs text-[#98A2C4] font-mono truncate">{selectedBlueprint.path}</p>
                <h3 className="font-display text-lg font-semibold text-white">
                  {selectedBlueprint.stage}
                </h3>
                <p className="text-sm text-[#98A2C4]">{selectedBlueprint.description}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(selectedBlueprint.content);
                    onNotify(`Copied ${selectedBlueprint.path}`);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(selectedBlueprint.path.split("/").pop() || "file.txt", selectedBlueprint.content)
                  }
                  className="h-9 px-3 rounded-lg bg-[#7C9CFF] text-[#070812] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            </div>

            <pre className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 text-xs font-mono text-[#EDF0FF] overflow-x-auto max-h-[520px] leading-relaxed">
              <code>{selectedBlueprint.content}</code>
            </pre>
          </section>
        </div>
      )}
    </div>
  );
}
