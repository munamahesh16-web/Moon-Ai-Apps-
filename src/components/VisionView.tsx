import { useRef, useState } from "react";
import { Eye, Loader2, MonitorUp, ScanSearch, Upload } from "lucide-react";
import { MOON_VISION_SAMPLE_URL, MoonSettings, VisionElement, VisionResult } from "../types/moon";

interface VisionViewProps {
  settings: MoonSettings;
  onNotify: (msg: string) => void;
}

export function VisionView({ settings, onNotify }: VisionViewProps) {
  const [imageSrc, setImageSrc] = useState<string>(MOON_VISION_SAMPLE_URL);
  const [mimeType, setMimeType] = useState("image/jpeg");
  const [prompt, setPrompt] = useState("Identify visible widgets, buttons, readable text, and suggest what I can tap next.");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VisionResult | null>(null);
  const [selectedEl, setSelectedEl] = useState<VisionElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFileChange(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose a valid image file (PNG, JPG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageSrc(reader.result);
        setMimeType(file.type || "image/png");
        setResult(null);
        setSelectedEl(null);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function captureScreenOnce() {
    setError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError("Screen sharing is not supported in this browser. Upload a screenshot instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(video.videoWidth || 1280, 1440);
      canvas.height = Math.round((video.videoHeight / (video.videoWidth || 1)) * canvas.width);
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      stream.getTracks().forEach((t) => t.stop());
      setImageSrc(dataUrl);
      setMimeType("image/jpeg");
      setResult(null);
      setSelectedEl(null);
      onNotify("Captured one screen frame with your permission.");
    } catch {
      setError("Screen capture cancelled or denied.");
    }
  }

  async function toBase64(src: string): Promise<{ b64: string; mime: string }> {
    if (src.startsWith("data:")) {
      const [meta, data] = src.split(",");
      const mimeMatch = meta.match(/data:([^;]+);base64/);
      return { b64: data, mime: mimeMatch?.[1] || mimeType };
    }
    const res = await fetch(src);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          const [, data] = reader.result.split(",");
          resolve({ b64: data, mime: blob.type || "image/jpeg" });
        } else {
          reject(new Error("Could not read image data."));
        }
      };
      reader.onerror = () => reject(new Error("Could not read image."));
      reader.readAsDataURL(blob);
    });
  }

  async function analyzeScreen() {
    setLoading(true);
    setError(null);
    setSelectedEl(null);
    try {
      const { b64, mime } = await toBase64(imageSrc);
      const res = await fetch("/api/vision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: b64,
          mimeType: mime,
          prompt,
          model: settings.model,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Vision analysis failed.");
      setResult(data);
      if (Array.isArray(data.elements) && data.elements.length > 0) {
        setSelectedEl(data.elements[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Vision analysis failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.9fr] gap-6 pb-8">
      {/* Screen Canvas */}
      <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">Screen Vision</h2>
            <p className="text-xs text-[#98A2C4]">
              Permission-first capture · Identifies buttons, text, and tap coordinates
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-10 px-3.5 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" /> Upload
            </button>
            <button
              type="button"
              onClick={() => void captureScreenOnce()}
              className="h-10 px-3.5 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MonitorUp className="w-4 h-4" /> Capture Screen
            </button>
            <button
              type="button"
              onClick={() => {
                setImageSrc(MOON_VISION_SAMPLE_URL);
                setMimeType("image/jpeg");
                setResult(null);
                setSelectedEl(null);
              }}
              className="h-10 px-3 rounded-xl bg-[#070812] hover:bg-[#141830] border border-[#BAC6FF]/12 text-xs text-[#98A2C4] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sample
            </button>
          </div>
        </div>

        {/* Image preview with interactive element pins */}
        <div className="relative rounded-2xl overflow-hidden bg-[#070812] border border-[#BAC6FF]/12">
          <img
            src={imageSrc}
            alt="Screen selected for analysis"
            referrerPolicy="no-referrer"
            className="w-full max-h-[480px] object-contain mx-auto block"
          />
          {result?.elements?.map((el, idx) => {
            const active = selectedEl?.label === el.label && selectedEl?.x === el.x;
            return (
              <button
                key={`${el.label}-${idx}`}
                type="button"
                onClick={() => setSelectedEl(el)}
                style={{ left: `${Math.min(94, Math.max(6, el.x))}%`, top: `${Math.min(94, Math.max(6, el.y))}%` }}
                aria-label={`Inspect element ${el.label}`}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 text-[11px] font-semibold tabular-nums flex items-center justify-center transition-transform cursor-pointer ${
                  active
                    ? "bg-[#F472B6] border-white text-[#070812] scale-115 shadow-lg"
                    : "bg-[#7C9CFF]/90 border-white/80 text-[#070812] hover:scale-110"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask what is on this screen or where to tap..."
            className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#070812] border border-[#BAC6FF]/18 text-sm text-white placeholder:text-[#98A2C4]/70 focus:outline-none focus:border-[#7C9CFF]"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void analyzeScreen()}
            className="h-11 px-5 rounded-xl bg-[#7C9CFF] hover:bg-[#6A8CF8] disabled:opacity-50 text-[#070812] font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanSearch className="w-4 h-4" />}
            Analyze Screen
          </button>
        </div>

        {error && <p className="text-xs text-rose-300">{error}</p>}
      </section>

      {/* Findings Panel */}
      <aside className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-5 h-fit">
        <div className="flex items-center gap-2">
          <Eye className="w-5 h-5 text-[#A78BFA]" />
          <h3 className="font-display text-lg font-semibold text-white">Detected insights</h3>
        </div>

        {!result ? (
          <div className="space-y-3 text-sm text-[#98A2C4]">
            <p>
              Click <strong className="text-white">Analyze Screen</strong> to inspect the sample Android layout, upload any screenshot, or capture one frame of your screen.
            </p>
            <p className="text-xs leading-relaxed">
              Android OS-level tapping and scrolling require enabling <span className="text-[#EDF0FF]">MoonAccessibilityService</span> in the Android build (see Coding Studio → Android Blueprint).
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs text-[#A78BFA]">Summary</p>
              <p className="text-sm text-[#EDF0FF] leading-relaxed">{result.summary}</p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-[#7C9CFF]">Suggested next step</p>
              <p className="text-sm text-[#EDF0FF]/90 leading-relaxed">{result.suggestedAction}</p>
            </div>

            {selectedEl && (
              <div className="p-4 rounded-2xl bg-[#141830] border border-[#F472B6]/25 space-y-1">
                <p className="text-xs text-[#F472B6] capitalize">{selectedEl.kind} · {Math.round(selectedEl.x)}%, {Math.round(selectedEl.y)}%</p>
                <p className="text-sm font-semibold text-white">{selectedEl.label}</p>
                <p className="text-xs text-[#98A2C4]">{selectedEl.description}</p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs text-[#98A2C4] tabular-nums">
                Interactive elements ({result.elements?.length || 0})
              </p>
              <ul className="divide-y divide-[#BAC6FF]/10 max-h-56 overflow-y-auto">
                {result.elements?.map((el, idx) => (
                  <li key={`${el.label}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => setSelectedEl(el)}
                      className="w-full py-2.5 text-left flex items-start gap-3 hover:bg-[#141830]/60 px-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#7C9CFF]/20 text-[#A5B8FF] text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-[#EDF0FF] truncate">{el.label}</p>
                        <p className="text-xs text-[#98A2C4] truncate">{el.kind} · {el.description}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {result.readableText?.length > 0 && (
              <div className="space-y-1.5 pt-3 border-t border-[#BAC6FF]/10">
                <p className="text-xs text-[#98A2C4]">Readable text</p>
                <p className="text-xs text-[#EDF0FF]/85 leading-relaxed">
                  {result.readableText.join(" · ")}
                </p>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
