import { useState } from "react";
import { CheckCircle2, Loader2, Shield, Trash2 } from "lucide-react";
import { GeminiModelId, LanguageCode, MoonSettings, PersonalityMode } from "../types/moon";

interface SettingsViewProps {
  settings: MoonSettings;
  onUpdateSettings: (patch: Partial<MoonSettings>) => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsView({ settings, onUpdateSettings, onResetAll, onNotify }: SettingsViewProps) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pinDraft, setPinDraft] = useState(settings.guardianPin);

  async function testGemini() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: settings.model }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setTestResult({ ok: false, message: data.error || "Connection test failed." });
      } else {
        setTestResult({
          ok: true,
          message: `Connected to ${data.model} in ${data.latencyMs} ms (“${data.reply}”).`,
        });
      }
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : "Network error." });
    } finally {
      setTesting(false);
    }
  }

  async function requestNotificationPermission() {
    if (typeof Notification === "undefined") {
      onNotify("Browser notifications are not available here.");
      return;
    }
    const perm = await Notification.requestPermission();
    onUpdateSettings({ backgroundNotifications: perm === "granted" });
    onNotify(perm === "granted" ? "Notifications enabled." : "Notification permission was not granted.");
  }

  return (
    <div className="max-w-4xl space-y-6 pb-8">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold text-white">Settings</h2>
        <p className="text-sm text-[#98A2C4]">
          Configure Gemini behavior, voice, memory, permissions, and Voice Guardian security.
        </p>
      </div>

      {/* Gemini Brain Settings — no API key input field */}
      <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">Gemini AI Engine</h3>
            <p className="text-xs text-[#98A2C4]">
              Powered securely via the server-side proxy. Configure your secret in AI Studio Settings &gt; Secrets.
            </p>
          </div>
          <button
            type="button"
            disabled={testing}
            onClick={() => void testGemini()}
            className="h-10 px-4 rounded-xl bg-[#7C9CFF] hover:bg-[#6A8CF8] disabled:opacity-50 text-[#070812] text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Test Connection
          </button>
        </div>

        {testResult && (
          <div
            className={`p-3 rounded-xl text-xs border ${
              testResult.ok
                ? "bg-emerald-500/10 border-emerald-400/25 text-emerald-200"
                : "bg-rose-500/10 border-rose-400/25 text-rose-200"
            }`}
          >
            {testResult.message}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs text-[#98A2C4]">Model selection</span>
            <select
              value={settings.model}
              onChange={(e) => onUpdateSettings({ model: e.target.value as GeminiModelId })}
              className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            >
              <option value="gemini-helium">Gemini Helium (Recommended)</option>
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Fast)</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs text-[#98A2C4]">Preferred nickname</span>
            <input
              type="text"
              value={settings.nickname}
              onChange={(e) => onUpdateSettings({ nickname: e.target.value })}
              placeholder="What should Moon call you?"
              className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs text-[#98A2C4]">Custom system prompt preference</span>
          <textarea
            rows={3}
            value={settings.customPrompt}
            onChange={(e) => onUpdateSettings({ customPrompt: e.target.value })}
            placeholder="Optional tone or behavior notes (e.g., speak softly in Hinglish, keep answers concise)..."
            className="w-full p-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white focus:outline-none focus:border-[#7C9CFF]"
          />
        </label>
      </section>

      {/* Personality & Language */}
      <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-white">Personality &amp; language</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs text-[#98A2C4]">Default personality</span>
            <select
              value={settings.defaultPersonality}
              onChange={(e) => onUpdateSettings({ defaultPersonality: e.target.value as PersonalityMode })}
              className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
            >
              <option value="girlfriend">Moon Girlfriend</option>
              <option value="assistant">Moon Assistant</option>
              <option value="jarvis">Moon Jarvis</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs text-[#98A2C4]">Language preference</span>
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
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm text-[#EDF0FF]">Use realistic neural girl voice (Gemini TTS)</span>
            <input
              type="checkbox"
              checked={settings.useRealisticVoice}
              onChange={(e) => onUpdateSettings({ useRealisticVoice: e.target.checked })}
              className="w-4 h-4 accent-[#F472B6]"
            />
          </label>
          {settings.useRealisticVoice && (
            <label className="block space-y-1.5 max-w-xs">
              <span className="text-xs text-[#98A2C4]">Voice tone</span>
              <select
                value={settings.ttsVoice}
                onChange={(e) => onUpdateSettings({ ttsVoice: e.target.value as "Kore" | "Zephyr" })}
                className="w-full h-10 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white"
              >
                <option value="Kore">Kore — Warm &amp; Caring</option>
                <option value="Zephyr">Zephyr — Soft &amp; Bright</option>
              </select>
            </label>
          )}
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm text-[#EDF0FF]">Automatic personality switching based on context</span>
            <input
              type="checkbox"
              checked={settings.autoSwitchPersonality}
              onChange={(e) => onUpdateSettings({ autoSwitchPersonality: e.target.checked })}
              className="w-4 h-4 accent-[#7C9CFF]"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm text-[#EDF0FF]">Remember approved memories in conversations</span>
            <input
              type="checkbox"
              checked={settings.memoryEnabled}
              onChange={(e) => onUpdateSettings({ memoryEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#7C9CFF]"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm text-[#EDF0FF]">Reduce avatar &amp; ring animations</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
              className="w-4 h-4 accent-[#7C9CFF]"
            />
          </label>
        </div>
      </section>

      {/* Security & Voice Guardian */}
      <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#F472B6]" />
          <h3 className="font-display text-lg font-semibold text-white">Voice Guardian &amp; permissions</h3>
        </div>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <span className="text-sm text-[#EDF0FF]">Require PIN confirmation for protected voice commands</span>
          <input
            type="checkbox"
            checked={settings.guardianEnabled}
            onChange={(e) => onUpdateSettings({ guardianEnabled: e.target.checked })}
            className="w-4 h-4 accent-[#F472B6]"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="password"
            value={pinDraft}
            onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, "").slice(0, 8))}
            placeholder="4–8 digit PIN"
            className="h-10 w-44 px-3 rounded-xl bg-[#070812] border border-[#BAC6FF]/15 text-sm text-white tabular-nums"
          />
          <button
            type="button"
            onClick={() => {
              if (pinDraft.length < 4) {
                onNotify("PIN must be at least 4 digits.");
                return;
              }
              onUpdateSettings({ guardianPin: pinDraft });
              onNotify("Voice Guardian PIN updated.");
            }}
            className="h-10 px-4 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white cursor-pointer"
          >
            Update PIN
          </button>
          <button
            type="button"
            onClick={() => void requestNotificationPermission()}
            className="h-10 px-4 rounded-xl bg-[#141830] hover:bg-[#1E2447] border border-[#BAC6FF]/18 text-xs font-medium text-white cursor-pointer"
          >
            Enable Notifications
          </button>
        </div>

        <p className="text-xs text-[#98A2C4] leading-relaxed">
          Android AccessibilityService and MediaProjection screen control require explicit user toggles inside Android Settings after building the APK (see Coding Studio → Android Blueprint). WhatsApp, Email, and payments always wait for your approval.
        </p>
      </section>

      {/* Privacy & Reset */}
      <section className="rounded-3xl bg-[#0E1122] border border-[#BAC6FF]/12 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold text-white">About &amp; local data</h3>
          <p className="text-xs text-[#98A2C4]">
            YOUR MOON AI · Modular companion with Room-style local storage, Gemini backend proxy, and Termux Android export.
          </p>
        </div>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="h-10 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-medium text-rose-200 flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> Clear All Local Data
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmClear(false);
                onNotify("All local data reset to defaults.");
              }}
              className="h-10 px-4 rounded-xl bg-rose-500 text-white text-xs font-semibold cursor-pointer"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="h-10 px-3 rounded-xl bg-[#141830] text-xs text-[#98A2C4] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
