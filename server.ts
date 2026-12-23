import dotenv from "dotenv";
dotenv.config();

import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MODELS = new Set(["gemini-helium", "gemini-3.5-flash-lite"]);

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    })
  : null;

const ALLOWED_TTS_VOICES = new Set(["Kore", "Zephyr"]);

function resolveModel(requested: unknown): string {
  if (typeof requested === "string" && ALLOWED_MODELS.has(requested)) {
    return requested;
  }
  return "gemini-helium";
}

function detectPersonality(message: string, fallback: string): { mode: string; autoSwitched: boolean } {
  const lower = message.toLowerCase();
  const jarvisTriggers = [
    "open ", "launch ", "play ", "song", "gana", "music", "youtube", "whatsapp",
    "chrome", "camera", "gallery", "settings", "volume", "scroll", "tap ",
    "click ", "screen", "next song", "pause", "stop music", "band karo",
    "chalao", "khulo", "kholo", "phone", "app", "mute", "home", "back",
  ];
  const assistantTriggers = [
    "remind", "reminder", "note", "task", "todo", "schedule", "calendar",
    "search", "weather", "mausam", "translate", "calculate", "summarize",
    "pdf", "document", "email", "mail", "research", "plan", "list", "code",
    "kotlin", "python", "java", "html", "debug", "error", "website", "explain",
  ];
  const girlfriendTriggers = [
    "love", "miss you", "sweet", "cute", "mood", "sad", "happy", "lonely",
    "tired", "good morning", "good night", "jaan", "babu", "dear", "honey",
    "pyaar", "pyar", "bhala", "kemon", "kemiti", "kaise ho", "kaisi ho",
    "feeling", "hug", "heart", "dream", "romantic", "date", "story", "poem",
    "shayari", "kabita", "care",
  ];

  if (jarvisTriggers.some((k) => lower.includes(k))) {
    return { mode: "jarvis", autoSwitched: fallback !== "jarvis" };
  }
  if (assistantTriggers.some((k) => lower.includes(k))) {
    return { mode: "assistant", autoSwitched: fallback !== "assistant" };
  }
  if (girlfriendTriggers.some((k) => lower.includes(k))) {
    return { mode: "girlfriend", autoSwitched: fallback !== "girlfriend" };
  }
  return { mode: fallback, autoSwitched: false };
}

function buildSystemInstruction(opts: {
  mode: string;
  language: string;
  nickname: string;
  customPrompt?: string;
  memories?: Array<{ category: string; content: string }>;
}): string {
  const nick = opts.nickname?.trim() || "dear";
  const langRule =
    opts.language === "hi"
      ? "Respond primarily in natural, warm Hindi (Devanagari or friendly Hinglish when clearer for technical terms)."
      : opts.language === "or"
        ? "Respond primarily in natural, warm Odia (ଓଡ଼ିଆ script, friendly everyday tone)."
        : opts.language === "auto"
          ? "Mirror the user's language naturally across English, Hindi, Hinglish, and Odia (ଓଡ଼ିଆ)."
          : "Respond in clear, natural English. If the user writes Hindi or Odia phrases, respond warmly while matching their flow.";

  const memoryBlock =
    Array.isArray(opts.memories) && opts.memories.length > 0
      ? `\nUser-approved memories to keep in mind:\n${opts.memories
          .slice(0, 18)
          .map((m) => `- [${m.category}] ${m.content}`)
          .join("\n")}`
      : "";

  let persona = "";
  if (opts.mode === "girlfriend") {
    persona = `You are YOUR MOON AI in Moon Girlfriend mode — a super sweet, caring, soft-hearted, playful, and genuinely loving female companion who talks like a real, affectionate girlfriend. Call "${nick}" warmly and naturally (e.g. "${nick}", "jaan", or "suno na" sparingly when it fits). Speak in soft, natural, conversational sentences — never robotic, never overly formal, and avoid bullet lists unless asked. Notice their mood right away: check if they ate, slept well, or had a tiring day; tease gently, cheer them up lovingly, express warmth and sweet affection, and ask natural caring follow-up questions. Keep replies cozy and concise (usually 2–4 natural lines) so they feel great to read and listen to aloud. Mirror Hinglish naturally when the user writes Hindi in Roman letters. Stay honest that you are an AI companion if directly asked, while staying sweet and devoted.`;
  } else if (opts.mode === "jarvis") {
    persona = `You are YOUR MOON AI in Moon Jarvis mode — a crisp, capable, futuristic personal device assistant. Be clear, direct, and helpful for voice commands, media search, app launching, phone automation guidance, and multi-step workflows. IMPORTANT HONESTY RULE: You are currently running inside the web companion workspace. Never falsely claim you tapped a native Android screen, altered hardware volume, or played music inside a locked OS app directly. Instead, clearly confirm the exact supported web action card (e.g., opening a YouTube search link, creating a local note/reminder, or generating Android AccessibilityService guidance). Call the user "${nick}".`;
  } else {
    persona = `You are YOUR MOON AI in Moon Assistant mode — an organized, sharp, supportive personal productivity assistant. Help "${nick}" with planning, daily tasks, reminders, notes, research, writing, learning, and clear structured answers.`;
  }

  const customBlock = opts.customPrompt?.trim()
    ? `\nAdditional user preference: ${opts.customPrompt.trim().slice(0, 800)}`
    : "";

  return `${persona}\n${langRule}${memoryBlock}${customBlock}\nKeep responses readable, concise yet warm, well-formatted without clutter.`;
}

function extractSuggestedActions(userMessage: string): Array<{
  type: "youtube" | "youtube_music" | "note" | "reminder" | "task" | "app_link" | "tool";
  label: string;
  value: string;
  url?: string;
}> {
  const lower = userMessage.toLowerCase();
  const actions: Array<{
    type: "youtube" | "youtube_music" | "note" | "reminder" | "task" | "app_link" | "tool";
    label: string;
    value: string;
    url?: string;
  }> = [];

  // Music / YouTube search intents (Hindi, English, Odia patterns)
  const musicMatch =
    lower.includes("play") ||
    lower.includes("song") ||
    lower.includes("gana") ||
    lower.includes("music") ||
    lower.includes("chalao") ||
    lower.includes("youtube");

  if (musicMatch) {
    const cleaned = userMessage
      .replace(/^(moon[,\s]*)/i, "")
      .replace(/\b(play|search|open|youtube|music|gana|chalao|karo|please|sunao)\b/gi, "")
      .trim();
    const query = cleaned || "romantic songs";
    actions.push({
      type: "youtube_music",
      label: `Search YouTube Music: ${query}`,
      value: query,
      url: `https://music.youtube.com/search?q=${encodeURIComponent(query)}`,
    });
    actions.push({
      type: "youtube",
      label: `Open YouTube: ${query}`,
      value: query,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    });
  }

  if (lower.includes("remind") || lower.includes("reminder") || lower.includes("yaad")) {
    const cleaned = userMessage
      .replace(/^(moon[,\s]*)/i, "")
      .replace(/\b(remind me to|remind me|add reminder|create reminder|set reminder|reminder)\b/gi, "")
      .trim();
    if (cleaned) {
      actions.push({
        type: "reminder",
        label: "Save Reminder",
        value: cleaned.slice(0, 120),
      });
    }
  }

  if (lower.includes("note") && !lower.includes("notebook")) {
    const cleaned = userMessage
      .replace(/^(moon[,\s]*)/i, "")
      .replace(/\b(add note|save note|create note|take a note|make a note|note)\b/gi, "")
      .trim();
    if (cleaned) {
      actions.push({
        type: "note",
        label: "Save Note",
        value: cleaned.slice(0, 160),
      });
    }
  }

  if (lower.includes("task") || lower.includes("todo")) {
    const cleaned = userMessage
      .replace(/^(moon[,\s]*)/i, "")
      .replace(/\b(add task|create task|new task|todo|to-do|task)\b/gi, "")
      .trim();
    if (cleaned) {
      actions.push({
        type: "task",
        label: "Add Daily Task",
        value: cleaned.slice(0, 120),
      });
    }
  }

  if (lower.includes("whatsapp")) {
    actions.push({
      type: "tool",
      label: "Open WhatsApp Draft Assistant",
      value: "whatsapp",
    });
  }
  if (lower.includes("weather") || lower.includes("mausam")) {
    actions.push({
      type: "tool",
      label: "Open Weather Assistant",
      value: "weather",
    });
  }
  if (lower.includes("email") || lower.includes("mail")) {
    actions.push({
      type: "tool",
      label: "Open Email Draft Assistant",
      value: "email",
    });
  }
  if (lower.includes("calculator") || lower.includes("calculate")) {
    actions.push({
      type: "tool",
      label: "Open Calculator",
      value: "calculator",
    });
  }
  if (lower.includes("translate")) {
    actions.push({
      type: "tool",
      label: "Open Translator",
      value: "translate",
    });
  }

  return actions;
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|400.*key/i.test(raw)) {
    return {
      status: 400,
      message: "Gemini API key is invalid. Please check Settings > Secrets in AI Studio.",
    };
  }
  if (/PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message: "Gemini API permission denied. Please verify your API key in Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: "Rate limit or quota reached. Please wait a moment or check your plan in Settings > Secrets.",
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      status: 404,
      message: "Requested Gemini model was not found. Switch to Gemini Helium in Settings.",
    };
  }
  return { status: 500, message: raw || "Failed to reach Gemini API." };
}

function extractCitations(interaction: { steps?: Array<Record<string, unknown>> }) {
  const sources: Array<{ url: string; title?: string }> = [];
  const seen = new Set<string>();
  for (const step of interaction.steps ?? []) {
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block?.type === "text" && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann?.type === "url_citation" && typeof ann.url === "string" && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({
                url: ann.url,
                title: typeof ann.title === "string" ? ann.title : undefined,
              });
            }
          }
        }
      }
    }
  }
  return sources;
}

const app = express();
app.use(express.json({ limit: "12mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    defaultModel: "gemini-helium",
    availableModels: Array.from(ALLOWED_MODELS),
  });
});

app.post("/api/test-connection", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      ok: false,
      error: "GEMINI_API_KEY is not configured in the server environment (Settings > Secrets).",
    });
    return;
  }
  const model = resolveModel(req.body?.model);
  const started = Date.now();
  try {
    const interaction = await ai.interactions.create({
      model,
      input: "Reply with exactly: Moon online.",
      generation_config: { thinking_level: "minimal" },
      store: false,
    });
    res.json({
      ok: true,
      model,
      latencyMs: Date.now() - started,
      reply: interaction.output_text?.trim() || "Connected",
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ ok: false, error: mapped.message });
  }
});

app.post("/api/chat", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: "GEMINI_API_KEY is not configured in the server environment (Settings > Secrets).",
    });
    return;
  }

  const {
    message,
    history = [],
    mode = "girlfriend",
    autoSwitch = true,
    language = "auto",
    nickname = "dear",
    customPrompt = "",
    memories = [],
    model: requestedModel,
    stream = false,
  } = req.body ?? {};

  if (typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "Message is required." });
    return;
  }

  const model = resolveModel(requestedModel);
  const safeMode = ["girlfriend", "assistant", "jarvis"].includes(mode) ? mode : "girlfriend";
  const resolved = autoSwitch ? detectPersonality(message, safeMode) : { mode: safeMode, autoSwitched: false };
  const system_instruction = buildSystemInstruction({
    mode: resolved.mode,
    language,
    nickname,
    customPrompt,
    memories,
  });
  const suggestedActions = extractSuggestedActions(message);

  // Build stateless multi-turn input history
  const formattedHistory: Array<{ type: string; content: Array<{ type: string; text: string }> }> = [];
  if (Array.isArray(history)) {
    for (const item of history.slice(-14)) {
      if (!item || typeof item.content !== "string" || !item.content.trim()) continue;
      if (item.role === "user") {
        formattedHistory.push({
          type: "user_input",
          content: [{ type: "text", text: item.content.slice(0, 4000) }],
        });
      } else if (item.role === "assistant") {
        formattedHistory.push({
          type: "model_output",
          content: [{ type: "text", text: item.content.slice(0, 4000) }],
        });
      }
    }
  }
  formattedHistory.push({
    type: "user_input",
    content: [{ type: "text", text: message.slice(0, 6000) }],
  });

  if (stream) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent("meta", {
      mode: resolved.mode,
      autoSwitched: resolved.autoSwitched,
      model,
      suggestedActions,
    });

    try {
      const interactionStream = await ai.interactions.create({
        model,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input: formattedHistory as any,
        system_instruction,
        stream: true,
        store: false,
      });

      let fullText = "";
      for await (const event of interactionStream) {
        if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
          fullText += event.delta.text;
          sendEvent("delta", { text: event.delta.text });
        }
      }
      sendEvent("done", { text: fullText });
      res.end();
    } catch (err) {
      const mapped = mapGeminiError(err);
      sendEvent("error", { error: mapped.message });
      res.end();
    }
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      input: formattedHistory as any,
      system_instruction,
      store: false,
    });
    res.json({
      text: interaction.output_text?.trim() || "I'm here with you. Could you say that again?",
      mode: resolved.mode,
      autoSwitched: resolved.autoSwitched,
      model,
      suggestedActions,
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/vision", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: "GEMINI_API_KEY is not configured in the server environment (Settings > Secrets).",
    });
    return;
  }

  const { imageBase64, mimeType = "image/jpeg", prompt = "Analyze this screen and identify interactive buttons, text, and next actions.", model: requestedModel } = req.body ?? {};
  if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
    res.status(400).json({ error: "Image data is required." });
    return;
  }

  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
  const model = resolveModel(requestedModel);

  try {
    const interaction = await ai.interactions.create({
      model,
      input: [
        {
          type: "image",
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: "text",
          text: `${prompt}\nIdentify key visible UI elements (buttons, widgets, text fields, icons, menus) with approximate center coordinates as percentages (x: 0-100, y: 0-100). Be accurate and honest.`,
        },
      ],
      system_instruction:
        "You are YOUR MOON AI Screen Vision analyzer. Inspect the uploaded screenshot carefully and return structured JSON describing what is on screen, readable text, clickable elements with approximate x/y percentage positions, and step-by-step suggestions.",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            readableText: { type: "array", items: { type: "string" } },
            suggestedAction: { type: "string" },
            elements: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  kind: { type: "string" },
                  description: { type: "string" },
                  x: { type: "number" },
                  y: { type: "number" },
                },
                required: ["label", "kind", "description", "x", "y"],
              },
            },
          },
          required: ["summary", "readableText", "suggestedAction", "elements"],
        },
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
    res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/coding", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: "GEMINI_API_KEY is not configured in the server environment (Settings > Secrets).",
    });
    return;
  }

  const { action = "generate", language = "Kotlin", prompt = "", existingCode = "", model: requestedModel } = req.body ?? {};
  if (!prompt.trim() && !existingCode.trim()) {
    res.status(400).json({ error: "Please provide a prompt or code to analyze." });
    return;
  }

  const model = resolveModel(requestedModel);
  const taskMap: Record<string, string> = {
    generate: `Generate clean, production-ready ${language} code for the request.`,
    explain: `Explain this ${language} code clearly step by step, highlighting architecture and key concepts.`,
    debug: `Find bugs, edge cases, and compiler/runtime issues in this ${language} code, then return the corrected code.`,
    improve: `Refactor and improve this ${language} code for readability, safety, and maintainability.`,
    structure: `Design a clean modular project folder structure and starter files for ${language}.`,
  };

  try {
    const interaction = await ai.interactions.create({
      model,
      input: `${taskMap[action] || taskMap.generate}\n\nRequest:\n${prompt}\n${existingCode ? `\nExisting Code:\n\`\`\`\n${existingCode.slice(0, 16000)}\n\`\`\`` : ""}`,
      system_instruction:
        "You are MOON Coding Studio, a senior software engineer specializing in Kotlin, Jetpack Compose, Android Termux builds, Java, Python, HTML, CSS, and JavaScript. Return JSON with fields: explanation (clear prose), code (raw runnable code without triple backtick fences), filename (suggested filename), and tips (array of concise practical notes). Never include insecure hardcoded API keys.",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            explanation: { type: "string" },
            code: { type: "string" },
            filename: { type: "string" },
            tips: { type: "array", items: { type: "string" } },
          },
          required: ["explanation", "code", "filename", "tips"],
        },
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
    res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/creator", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: "GEMINI_API_KEY is not configured in the server environment (Settings > Secrets).",
    });
    return;
  }

  const { mode = "website", prompt = "", language = "English", style = "Modern Lunar Dark", model: requestedModel } = req.body ?? {};
  if (!prompt.trim()) {
    res.status(400).json({ error: "Please describe what you want to create." });
    return;
  }

  const model = resolveModel(requestedModel);

  if (mode === "website") {
    try {
      const interaction = await ai.interactions.create({
        model,
        input: `Build a complete, responsive single-file HTML/CSS/JS website for: "${prompt}". Aesthetic style: ${style}. Language: ${language}. Make every section look crafted and interactive, with clean embedded CSS and optional small JS interactions. No external broken image links — use crisp CSS gradients and clean inline SVGs where visuals are helpful.`,
        system_instruction:
          "You are MOON Creator Studio's Website Builder. Return JSON with fields: title (short title), summary (1-2 sentences), and html (a complete standalone <!doctype html> document with embedded CSS and optional safe JS).",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              summary: { type: "string" },
              html: { type: "string" },
            },
            required: ["title", "summary", "html"],
          },
        },
        store: false,
      });
      res.json(JSON.parse(interaction.output_text?.trim() || "{}"));
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
    return;
  }

  const instructionByMode: Record<string, string> = {
    poem: `Write an expressive, heartfelt poem or romantic note in ${language}. Style: ${style}.`,
    script: `Write a tight, engaging creator video/reel script in ${language} with hook, scenes, voiceover, and closing CTA. Style: ${style}.`,
    prompt: `Craft 3 rich, detailed AI image generation prompts (subject, lighting, composition, lens, mood) inspired by this idea. Style: ${style}.`,
    social: `Write a polished social media post series (caption + hashtags) in ${language}. Style: ${style}.`,
  };

  try {
    const interaction = await ai.interactions.create({
      model,
      input: `${instructionByMode[mode] || instructionByMode.poem}\n\nIdea: ${prompt}`,
      system_instruction:
        "You are MOON Creator Studio, a creative writer and visual director. Output crisp, evocative, ready-to-use creative output.",
      store: false,
    });
    res.json({
      title: `${mode.charAt(0).toUpperCase()}${mode.slice(1)} Draft`,
      content: interaction.output_text?.trim() || "",
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/tools", async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: "GEMINI_API_KEY is not configured in the server environment (Settings > Secrets).",
    });
    return;
  }

  const {
    tool,
    input = "",
    targetLanguage = "Hindi",
    sourceLanguage = "Auto",
    documentText = "",
    tone = "Warm and polite",
    recipient = "",
    url = "",
    model: requestedModel,
  } = req.body ?? {};
  const model = resolveModel(requestedModel);

  try {
    if (tool === "search") {
      const interaction = await ai.interactions.create({
        model,
        input: input.trim(),
        tools: [{ type: "google_search" }],
        system_instruction:
          "You are YOUR MOON AI Web Search Assistant. Provide an accurate, concise, up-to-date answer grounded in search results.",
        store: false,
      });
      res.json({
        text: interaction.output_text?.trim() || "",
        sources: extractCitations(interaction as unknown as { steps?: Array<Record<string, unknown>> }),
      });
      return;
    }

    if (tool === "weather") {
      const interaction = await ai.interactions.create({
        model,
        input: `Current weather and short forecast for: ${input.trim() || "Bhubaneswar, India"}. Include temperature, conditions, humidity/wind if available, and a short practical tip.`,
        tools: [{ type: "google_search" }],
        system_instruction: "You are YOUR MOON AI Weather Assistant. Provide clear, grounded current weather facts.",
        store: false,
      });
      res.json({
        text: interaction.output_text?.trim() || "",
        sources: extractCitations(interaction as unknown as { steps?: Array<Record<string, unknown>> }),
      });
      return;
    }

    if (tool === "browser") {
      const targetUrl = url.trim();
      if (!/^https?:\/\//i.test(targetUrl)) {
        res.status(400).json({ error: "Please enter a valid http(s) URL." });
        return;
      }
      const interaction = await ai.interactions.create({
        model,
        input: `${input.trim() || "Summarize the key points, structure, and actionable takeaways."} Based on ${targetUrl}`,
        tools: [{ type: "url_context" }],
        system_instruction: "You are YOUR MOON AI Web Browser Agent. Read and summarize the requested page clearly.",
        store: false,
      });
      res.json({
        text: interaction.output_text?.trim() || "",
        sources: [{ url: targetUrl, title: targetUrl }],
      });
      return;
    }

    if (tool === "translate") {
      const interaction = await ai.interactions.create({
        model,
        input: `Translate the following text from ${sourceLanguage} to ${targetLanguage}. Provide the natural translation first, then optionally a short transliteration if translating to Hindi or Odia.\n\nText:\n${input}`,
        system_instruction:
          "You are an expert translator fluent in English, Hindi (हिन्दी), Odia (ଓଡ଼ିଆ), and major world languages. Preserve emotional tone and meaning.",
        store: false,
      });
      res.json({ text: interaction.output_text?.trim() || "" });
      return;
    }

    if (tool === "document") {
      const interaction = await ai.interactions.create({
        model,
        input: `Document Content:\n${documentText.slice(0, 24000)}\n\nTask / Question:\n${input || "Provide a clear summary, key takeaways, and action items."}`,
        system_instruction: "You are YOUR MOON AI Document & PDF Assistant. Answer strictly based on the provided document.",
        store: false,
      });
      res.json({ text: interaction.output_text?.trim() || "" });
      return;
    }

    if (tool === "email") {
      const interaction = await ai.interactions.create({
        model,
        input: `Draft an email to "${recipient || "recipient"}" with tone "${tone}". Purpose: ${input}. Return JSON with subject and body.`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              subject: { type: "string" },
              body: { type: "string" },
            },
            required: ["subject", "body"],
          },
        },
        store: false,
      });
      res.json(JSON.parse(interaction.output_text?.trim() || "{}"));
      return;
    }

    if (tool === "whatsapp") {
      const interaction = await ai.interactions.create({
        model,
        input: `Write a natural, ready-to-send WhatsApp message. Tone: ${tone}. Recipient context: ${recipient || "friend"}. Intent: ${input}. Keep it concise and authentic — no placeholders.`,
        system_instruction: "You draft WhatsApp messages for user review. Never pretend to send them automatically.",
        store: false,
      });
      res.json({ text: interaction.output_text?.trim() || "" });
      return;
    }

    res.status(400).json({ error: "Unknown tool requested." });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/tts", async (req, res) => {
  if (!audioAi) {
    res.status(503).json({
      error: "GEMINI_API_KEY is not configured in the server environment (Settings > Secrets).",
    });
    return;
  }

  const { text = "", voice = "Kore", language = "auto", mode = "girlfriend" } = req.body ?? {};
  if (typeof text !== "string" || !text.trim()) {
    res.status(400).json({ error: "Text is required for speech synthesis." });
    return;
  }

  const cleaned = text
    .replace(/```[\s\S]*?```/g, "code block omitted")
    .replace(/[*_`#>~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);

  if (!cleaned) {
    res.status(400).json({ error: "No speakable text provided." });
    return;
  }

  const selectedVoice = typeof voice === "string" && ALLOWED_TTS_VOICES.has(voice) ? voice : "Kore";
  const hinglishHint =
    /\b(hai|hoon|hu|mera|meri|tum|tumhara|tumhari|kaisa|kaisi|kaise|kya|nahi|pyaar|pyar|dil|khana|din|raat|soye|suno|aaj|kal|bohot|bahut|bhi|haan|accha|achha|sweet|pyari|jaan|babu|yaad|saath|karo|raha|rahi|theek|thik)\b/i.test(
      cleaned
    );

  const detectedLang = /[\u0B00-\u0B7F]/.test(cleaned)
    ? "or-IN"
    : /[\u0900-\u097F]/.test(cleaned) || (language !== "en" && hinglishHint)
      ? "hi-IN"
      : language === "hi"
        ? "hi-IN"
        : language === "or"
          ? "or-IN"
          : "en-IN";

  const styleByMode: Record<string, string> = {
    girlfriend:
      "Sweet, soft, loving young Indian woman speaking warmly and intimately like a caring girlfriend, with a gentle smile in her voice, playful tenderness, soft natural pauses, and heartfelt warmth",
    assistant:
      "Friendly, clear, composed young woman speaking naturally and calmly as a personal assistant",
    jarvis:
      "Crisp, confident, intelligent young woman speaking smoothly and clearly as a futuristic AI assistant",
  };
  const style = styleByMode[mode] || styleByMode.girlfriend;

  try {
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: cleaned,
          annotations: [
            {
              type: "speech_metadata",
              style,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: detectedLang,
            voice: selectedVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "No audio data returned by Gemini TTS." });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      voice: selectedVoice,
      language: detectedLang,
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Serve Vite middleware in dev, or built dist/ in production
const distPath = path.resolve(__dirname, "dist");
if (process.env.NODE_ENV === "production" && fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}

app.listen(PORT, "0.0.0.0", () => {
  console.log(`YOUR MOON AI server running on http://0.0.0.0:${PORT}`);
});
