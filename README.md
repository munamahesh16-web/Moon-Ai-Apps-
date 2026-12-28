# YOUR MOON AI

Personal AI companion and intelligent Android assistant powered by Google Gemini.

This repository contains **two working apps**:

1. **Native Android App (`/android`)** — Kotlin + Jetpack Compose (Material 3) with a Maya-inspired pastel light-blue glassmorphism Home Screen, animated Moon AI neural-network orb, Keystore-encrypted Gemini API key support, and authorized native Android services.
2. **Web Companion & Backend Proxy (`/src` + `server.ts`)** — React + Vite + Express server providing a web interface and secure `/api/chat` / `/api/health` Gemini proxy.

---

## Android APK Download

Prebuilt signed APKs are published on the [`apk-release`](https://github.com/munamahesh16-web/Moon-Ai-Apps-/tree/apk-release) branch:

- **Latest (`v1.3.0`):** [your-moon-ai-v1.3.0.apk](https://raw.githubusercontent.com/munamahesh16-web/Moon-Ai-Apps-/apk-release/your-moon-ai-v1.3.0.apk)

### Android Features Included
- **Maya-style Light-Blue Glassmorphism Home Screen** with animated **Moon AI Orb** (`IDLE`, `LISTENING`, `THINKING`, `SPEAKING`) and 5-tab bottom navigation (`Home`, `Scan`, `Voice`, `Yaadein`, `Chat`)
- **Neumorphic Voice Engine & Voice Packs:** Separate `Maya`, `Friday`, `Venom`, and `Jarvis` tabs, Voice Packs (`Maya Swift`, `Maya Soul`, `Maya Mind`, `Advanced Agentic`), live previews of real installed Android TTS voices, persistent selection across restarts, and graceful fallback
- **Independent MOON Skills Store (`moon-skills/`):** Browse, install, uninstall, enable/disable, preview, and auto-update Hinglish AI playbooks (works offline with bundled assets and syncs from GitHub when online)
- **Non-romantic `Moon Companion` mode**, plus `Assistant` and `Jarvis`
- **Direct Gemini API Key (Android Keystore AES-256-GCM encrypted)** + model selector (`gemini-3.5-flash-lite`, `gemini-helium`, `gemini-3.8-flash`) + optional Backend Proxy URL + live `Test Connection`
- **Direct Phone Controls:** YouTube, YT Music, WhatsApp drafts, Chrome, Instagram, Camera, Gallery, Settings, Gmail, Calendar, Clock, Maps, Dialer, Alarm, Flashlight, and Media Volume
- **Real Native Services:** `MoonForegroundService`, `WorkManager` (`MoonCloudTaskWorker`), `MoonNotificationHelper` + `MoonNotificationListenerService`, and `MoonAccessibilityService`
- **Smart Memory (`Yaadein`):** Local SQLite storage with add, edit, delete, and pause toggle
- **Offline Tools:** Calculator and quick notes

---

## Build Instructions

### Web App & Backend Proxy
```bash
cp .env.example .env   # add your GEMINI_API_KEY
npm install
npm run lint           # tsc --noEmit
npm run build          # vite build
npm run dev            # starts Express + Vite on http://localhost:3000
```

### Android App (Gradle / Termux)
```bash
cd android
gradle lintDebug assembleRelease --no-daemon
# Output: android/app/build/outputs/apk/release/app-release.apk
```

---

## Security & Privacy Notes
- No API keys are hardcoded in the APK or committed to this repository.
- User-entered Gemini API keys on Android are encrypted on-device with Android Keystore (`AES/GCM/NoPadding`).
- `android/app/src/main/res/xml/data_extraction_rules.xml` excludes preferences and SQLite databases from cloud backup and device transfers.
- Accessibility control and Notification Access require explicit user toggles in Android Settings.
- For public production deployments, route Gemini requests through your own HTTPS backend proxy (`server.ts`) instead of distributing shared API keys.
