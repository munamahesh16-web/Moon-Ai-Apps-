package com.yourmoon.ai.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

data class ChatTurn(
    val fromUser: Boolean,
    val text: String
)

object GeminiProxyClient {

    private const val GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"

    val availableModels: List<String> = listOf(
        "gemini-3.5-flash-lite",
        "gemini-helium",
        "gemini-3.8-flash"
    )

    private const val COMPANION_PROMPT =
        "You are YOUR MOON AI in Moon Companion mode: friendly, caring, emotionally supportive, and playful like a trusted best friend and personal mentor. Never simulate a romantic partner or girlfriend. Keep responses warm, concise, and helpful."

    fun normalizeLanguageForServer(languageTag: String): String {
        return when {
            languageTag.startsWith("hi", ignoreCase = true) -> "hi"
            languageTag.startsWith("or", ignoreCase = true) -> "or"
            languageTag.equals("auto", ignoreCase = true) -> "auto"
            else -> "en"
        }
    }

    private fun buildDirectSystemInstruction(
        mode: MoonMode,
        languageTag: String,
        nickname: String,
        skillsPromptContext: String
    ): String {
        val nick = nickname.trim().ifBlank { "Friend" }
        val langRule = when (normalizeLanguageForServer(languageTag)) {
            "hi" -> "Respond naturally in friendly Hindi or Hinglish matching the user."
            "or" -> "Respond naturally in warm Odia (ଓଡ଼ିଆ)."
            else -> "Respond in clear, natural English. Mirror Hinglish/Odia naturally if the user uses them."
        }
        val persona = when (mode) {
            MoonMode.COMPANION -> "$COMPANION_PROMPT Call the user \"$nick\" warmly."
            MoonMode.ASSISTANT -> "You are YOUR MOON AI in Moon Assistant mode — an organized, sharp, helpful productivity and study assistant for \"$nick\"."
            MoonMode.JARVIS -> "You are YOUR MOON AI in Moon Jarvis mode — a crisp Android device assistant for \"$nick\". Never claim you executed a native device action unless the app already performed it."
        }
        val skillsBlock = if (skillsPromptContext.isNotBlank()) "\n\n$skillsPromptContext" else ""
        return "$persona $langRule$skillsBlock"
    }

    suspend fun testConnection(proxyBaseUrl: String, apiKey: String, model: String): Result<String> {
        val cleanUrl = proxyBaseUrl.trim()
        val cleanKey = apiKey.trim()
        return when {
            cleanUrl.isNotBlank() -> testHealth(cleanUrl)
            cleanKey.isNotBlank() -> testApiKey(cleanKey, model)
            else -> Result.failure(IllegalArgumentException("Enter a Gemini API Key or a Backend Proxy URL first."))
        }
    }

    suspend fun testApiKey(apiKey: String, model: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanKey = apiKey.trim()
            require(cleanKey.isNotBlank()) { "Enter your Gemini API key first." }
            val safeModel = model.trim().ifBlank { "gemini-3.5-flash-lite" }
            val conn = (URL("$GEMINI_API_BASE/models?pageSize=1").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10_000
                readTimeout = 10_000
                setRequestProperty("Accept", "application/json")
                setRequestProperty("x-goog-api-key", cleanKey)
            }
            try {
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val body = stream?.let {
                    BufferedReader(InputStreamReader(it, Charsets.UTF_8)).use { r -> r.readText() }
                }.orEmpty()
                if (code !in 200..299) {
                    val errText = runCatching {
                        JSONObject(body).optJSONObject("error")?.optString("message")
                    }.getOrNull()?.takeIf { it.isNotBlank() } ?: "HTTP $code"
                    error("API key error: $errText")
                }
                "Connected · Gemini API Key valid ($safeModel)"
            } finally {
                conn.disconnect()
            }
        }
    }

    suspend fun testHealth(proxyBaseUrl: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = proxyBaseUrl.trim().trimEnd('/')
            require(cleanBase.startsWith("http://") || cleanBase.startsWith("https://")) {
                "Enter a valid URL starting with http:// or https://"
            }
            val conn = (URL("$cleanBase/api/health").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8_000
                readTimeout = 8_000
                setRequestProperty("Accept", "application/json")
            }
            try {
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val body = stream?.let {
                    BufferedReader(InputStreamReader(it, Charsets.UTF_8)).use { r -> r.readText() }
                }.orEmpty()
                if (code !in 200..299) error("HTTP $code: ${body.take(120)}")
                val json = JSONObject(body)
                val configured = json.optBoolean("geminiConfigured", false)
                val model = json.optString("defaultModel", "unknown")
                if (configured) "Connected · Proxy ready ($model)" else "Server online · GEMINI_API_KEY missing"
            } finally {
                conn.disconnect()
            }
        }
    }

    suspend fun sendChat(
        proxyBaseUrl: String,
        apiKey: String = "",
        model: String = "gemini-3.5-flash-lite",
        message: String,
        mode: MoonMode,
        languageTag: String,
        nickname: String,
        history: List<ChatTurn> = emptyList(),
        skillsPromptContext: String = ""
    ): Result<String> {
        return if (proxyBaseUrl.trim().isNotBlank()) {
            sendViaProxy(proxyBaseUrl, message, mode, languageTag, nickname, skillsPromptContext)
        } else {
            sendDirectGemini(apiKey, model, message, mode, languageTag, nickname, history, skillsPromptContext)
        }
    }

    private suspend fun sendDirectGemini(
        apiKey: String,
        model: String,
        message: String,
        mode: MoonMode,
        languageTag: String,
        nickname: String,
        history: List<ChatTurn>,
        skillsPromptContext: String
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanKey = apiKey.trim()
            require(cleanKey.isNotBlank()) {
                "Add your Gemini API key or Backend Proxy URL in Settings."
            }
            val safeModel = model.trim().ifBlank { "gemini-3.5-flash-lite" }
            val endpoint = "$GEMINI_API_BASE/models/$safeModel:generateContent"
            val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 45_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                setRequestProperty("Accept", "application/json")
                setRequestProperty("x-goog-api-key", cleanKey)
            }

            try {
                val contents = JSONArray()
                history.takeLast(8).forEach { turn ->
                    contents.put(
                        JSONObject().apply {
                            put("role", if (turn.fromUser) "user" else "model")
                            put("parts", JSONArray().put(JSONObject().put("text", turn.text.take(2000))))
                        }
                    )
                }
                contents.put(
                    JSONObject().apply {
                        put("role", "user")
                        put("parts", JSONArray().put(JSONObject().put("text", message)))
                    }
                )

                val payload = JSONObject().apply {
                    put(
                        "system_instruction",
                        JSONObject().put(
                            "parts",
                            JSONArray().put(
                                JSONObject().put(
                                    "text",
                                    buildDirectSystemInstruction(mode, languageTag, nickname, skillsPromptContext)
                                )
                            )
                        )
                    )
                    put("contents", contents)
                }

                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(payload.toString())
                    writer.flush()
                }

                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val body = stream?.let {
                    BufferedReader(InputStreamReader(it, Charsets.UTF_8)).use { r -> r.readText() }
                }.orEmpty()

                if (code !in 200..299) {
                    val errText = runCatching {
                        JSONObject(body).optJSONObject("error")?.optString("message")
                    }.getOrNull()?.takeIf { it.isNotBlank() } ?: body.take(200)
                    error("Gemini HTTP $code: $errText")
                }

                val root = JSONObject(body)
                val candidates = root.optJSONArray("candidates")
                val text = candidates
                    ?.optJSONObject(0)
                    ?.optJSONObject("content")
                    ?.optJSONArray("parts")
                    ?.optJSONObject(0)
                    ?.optString("text")
                    ?.trim()
                if (text.isNullOrBlank()) "Main yahin hoon — ek baar phir try karein." else text
            } finally {
                conn.disconnect()
            }
        }
    }

    private suspend fun sendViaProxy(
        proxyBaseUrl: String,
        message: String,
        mode: MoonMode,
        languageTag: String,
        nickname: String,
        skillsPromptContext: String
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = proxyBaseUrl.trim().trimEnd('/')
            require(cleanBase.startsWith("http://") || cleanBase.startsWith("https://")) {
                "Configure a valid server URL (e.g. https://your-server.com) in Settings."
            }
            val conn = (URL("$cleanBase/api/chat").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 45_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                setRequestProperty("Accept", "application/json")
            }

            try {
                // Map COMPANION to server.ts "assistant" + non-romantic customPrompt so existing backend works unchanged.
                val serverMode = if (mode == MoonMode.COMPANION) "assistant" else mode.apiValue
                val combinedCustomPrompt = buildString {
                    if (mode == MoonMode.COMPANION) append(COMPANION_PROMPT)
                    if (skillsPromptContext.isNotBlank()) {
                        if (isNotEmpty()) append("\n\n")
                        append(skillsPromptContext)
                    }
                }
                val payload = JSONObject().apply {
                    put("message", message)
                    put("mode", serverMode)
                    put("autoSwitch", mode != MoonMode.COMPANION)
                    put("language", normalizeLanguageForServer(languageTag))
                    put("nickname", nickname)
                    put("stream", false)
                    if (combinedCustomPrompt.isNotBlank()) {
                        put("customPrompt", combinedCustomPrompt)
                    }
                }

                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(payload.toString())
                    writer.flush()
                }

                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val body = stream?.let {
                    BufferedReader(InputStreamReader(it, Charsets.UTF_8)).use { r -> r.readText() }
                }.orEmpty()

                if (code !in 200..299) {
                    val errText = runCatching { JSONObject(body).optString("error") }
                        .getOrNull()
                        ?.takeIf { it.isNotBlank() }
                        ?: body.take(200)
                    error("Server HTTP $code: $errText")
                }

                JSONObject(body).optString("text", "Main yahin hoon.")
            } finally {
                conn.disconnect()
            }
        }
    }
}
