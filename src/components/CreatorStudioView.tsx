import { useState } from "react";
import { Copy, Download, Globe, Loader2, PenLine, Sparkles } from "lucide-react";
import { MoonSettings } from "../types/moon";

interface CreatorStudioViewProps {
  settings: MoonSettings;
  onNotify: (msg: string) => void;
}

type CreatorMode = "website" | "poem" | "script" | "prompt" | "social";

export function CreatorStudioView({ settings, onNotify }: CreatorStudioViewProps) {
  const [mode, setMode] = useState<CreatorMode>("website");
  const [prompt, setPrompt] = useState("A romantic moonlit music & poetry portfolio page with a calm starfield header.");
  const [language, setLanguage] = useState("English");
  const [style, setStyle] = useState("Midnight Lunar Indigo");
  const [loading, setLoading] = useState(false);
  const [siteResult, setSiteResult] = useState<{ title: string; summary: string; html: string } | null>(null);
  const [textResult, setTextResult] = useState<{ title: string; content: string } | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    setShowCode(false);
    try {
      const res = await fetch("/api/creator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, prompt, language, style, model: settings.model }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Creator request failed.");
      if (mode === "website") {
        setSiteResult(data);
        setTextResult(null);
      } else {
        setTextResult(data);
        setSiteResult(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate creative content.");
    } finally {
      setLoading(false);
    }
  }

  function downloadHtml() {
    if (!siteResult?.html) return;
    const blob = new Blob([siteResult.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "moon-website.html";
    a.click();
    URL.revokeObjectURL(url);
    onNotify("Downloaded moon-website.html");
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold text-white">Creator Studio</h2>
        <p className="text-sm text-[#98A2C4]">
          Build live preview websites, multilingual poems, video scripts, and detailed visual prompts.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#0E1122] border border-[#BAC6FF]/12 w-fit">
        {(
          [
            { id: "website", label: "Website Builder", icon: Globe },
            { id: "poem", label: "Poem & Note", icon: PenLine },
            { id: "script", label: "Video Script", icon: Sparkles },
            { id: "prompt", label: "Art Prompts", icon: Sparkles },
            { id: "social", label: "Social Post", icon: PenLine },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMode(item.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === item.id ? "bg-[#1A2040] text-white" : "text-[#98A2C4] hover:text-white"
            }`}
          >
            <item.icon className="w-3.5 h-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[0.85fr_1.25fr] gap-6">
        <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4 h-fit">
          <label className="block space-y-1">
            <span className="text-xs text-[#98A2C4]">Creative brief</span>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the website, poem, script, or art direction..."
              className="w-full p-3.5 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white placeholder:text-[#98A2C4]/70 focus:outline-none focus:border-[#7C9CFF] resize-y"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-[#98A2C4]">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              >
                <option>English</option>
                <option>Hindi</option>
                <option>Odia</option>
                <option>Hinglish</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#98A2C4]">Visual / Writing Style</span>
              <input
                type="text"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void generate()}
            className="w-full h-11 rounded-xl bg-[#7C9CFF] hover:bg-[#6A8CF8] disabled:opacity-50 text-[#070812] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate {mode === "website" ? "Website" : "Draft"}
          </button>

          {error && <p className="text-xs text-rose-300">{error}</p>}
        </section>

        <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 min-h-[460px] flex flex-col gap-4">
          {!siteResult && !textResult ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 text-[#98A2C4]">
              <Globe className="w-10 h-10 text-[#A78BFA]/60" />
              <p className="text-sm max-w-sm">
                Generated websites render live inside a sandboxed preview here, ready to download as a single HTML file.
              </p>
            </div>
          ) : siteResult ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">{siteResult.title}</h3>
                  <p className="text-xs text-[#98A2C4]">{siteResult.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCode((p) => !p)}
                    className="h-9 px-3 rounded-lg bg-[#141830] hover:bg-[#1E2447] text-xs font-medium text-white cursor-pointer"
                  >
                    {showCode ? "Live Preview" : "View HTML"}
                  </button>
                  <button
                    type="button"
                    onClick={downloadHtml}
                    className="h-9 px-3 rounded-lg bg-[#7C9CFF] text-[#070812] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export HTML
                  </button>
                </div>
              </div>
              {showCode ? (
                <pre className="p-4 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 text-xs font-mono text-[#EDF0FF] overflow-auto max-h-[460px]">
                  <code>{siteResult.html}</code>
                </pre>
              ) : (
                <iframe
                  title="Generated website sandbox"
                  sandbox="allow-scripts"
                  srcDoc={siteResult.html}
                  className="w-full h-[460px] rounded-2xl bg-white border border-[#BAC6FF]/18"
                />
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-white">{textResult?.title}</h3>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(textResult?.content || "");
                    onNotify("Copied draft.");
                  }}
                  className="h-9 px-3 rounded-lg bg-[#141830] hover:bg-[#1E2447] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
              <div className="p-5 rounded-2xl bg-[#070812] border border-[#BAC6FF]/12 text-sm text-[#EDF0FF] whitespace-pre-wrap leading-relaxed max-h-[460px] overflow-y-auto">
                {textResult?.content}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
