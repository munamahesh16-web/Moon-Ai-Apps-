package com.yourmoon.ai.data

import android.content.Context
import android.content.SharedPreferences
import com.yourmoon.ai.BuildConfig
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class MoonMode(val apiValue: String, val label: String, val subtitle: String) {
    COMPANION("companion", "Companion", "Friendly, caring & supportive"),
    ASSISTANT("assistant", "Assistant", "Productivity, study & tasks"),
    JARVIS("jarvis", "Jarvis", "Authorized device controls");

    companion object {
        fun fromValue(raw: String?): MoonMode {
            // Migrate any previously saved legacy value safely to non-romantic Companion mode.
            return when (raw?.lowercase()) {
                "companion", "girlfriend" -> COMPANION
                "assistant" -> ASSISTANT
                "jarvis" -> JARVIS
                else -> COMPANION
            }
        }
    }
}

data class MoonSettings(
    val nickname: String = "Friend",
    val mode: MoonMode = MoonMode.COMPANION,
    val languageTag: String = "en-IN",
    val proxyUrl: String = BuildConfig.DEFAULT_MOON_PROXY_URL,
    val geminiApiKey: String = "",
    val geminiModel: String = "gemini-3.5-flash-lite",
    val ttsRate: Float = 1.0f,
    val ttsPitch: Float = 1.02f,
    val autoSpeak: Boolean = false,
    val memoryEnabled: Boolean = true,
    val currentMood: String = "Calm",
    val messagesToday: Int = 0,
    val skillsCatalogUrl: String = DEFAULT_SKILLS_CATALOG_URL,
    val selectedVoiceId: String = "",
    val selectedVoiceTab: String = "Maya",
    val selectedVoicePack: String = "maya-soul"
) {
    val hasAiBackend: Boolean
        get() = proxyUrl.isNotBlank() || geminiApiKey.isNotBlank()

    companion object {
        const val DEFAULT_SKILLS_CATALOG_URL =
            "https://raw.githubusercontent.com/munamahesh16-web/Moon-Ai-Apps-/main/moon-skills/index.json"
    }
}

class MoonPreferences(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences("your_moon_prefs", Context.MODE_PRIVATE)

    private fun todayKey(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun load(): MoonSettings {
        val savedDate = prefs.getString("activityDate", "")
        val today = todayKey()
        val count = if (savedDate == today) prefs.getInt("messagesToday", 0) else 0
        val encryptedKey = prefs.getString("geminiApiKeyEnc", "") ?: ""
        return MoonSettings(
            nickname = prefs.getString("nickname", "Friend") ?: "Friend",
            mode = MoonMode.fromValue(prefs.getString("mode", MoonMode.COMPANION.apiValue)),
            languageTag = prefs.getString("languageTag", "en-IN") ?: "en-IN",
            proxyUrl = prefs.getString("proxyUrl", BuildConfig.DEFAULT_MOON_PROXY_URL) ?: "",
            geminiApiKey = MoonKeystore.decrypt(encryptedKey),
            geminiModel = prefs.getString("geminiModel", "gemini-3.5-flash-lite") ?: "gemini-3.5-flash-lite",
            ttsRate = prefs.getFloat("ttsRate", 1.0f).coerceIn(0.7f, 1.5f),
            ttsPitch = prefs.getFloat("ttsPitch", 1.02f).coerceIn(0.7f, 1.5f),
            autoSpeak = prefs.getBoolean("autoSpeak", false),
            memoryEnabled = prefs.getBoolean("memoryEnabled", true),
            currentMood = prefs.getString("currentMood", "Calm") ?: "Calm",
            messagesToday = count,
            skillsCatalogUrl = prefs.getString(
                "skillsCatalogUrl",
                MoonSettings.DEFAULT_SKILLS_CATALOG_URL
            ) ?: MoonSettings.DEFAULT_SKILLS_CATALOG_URL,
            selectedVoiceId = prefs.getString("selectedVoiceId", "") ?: "",
            selectedVoiceTab = prefs.getString("selectedVoiceTab", "Maya") ?: "Maya",
            selectedVoicePack = prefs.getString("selectedVoicePack", "maya-soul") ?: "maya-soul"
        )
    }

    fun save(settings: MoonSettings) {
        val trimmedKey = settings.geminiApiKey.trim()
        val encryptedKey = if (trimmedKey.isEmpty()) "" else MoonKeystore.encrypt(trimmedKey)
        prefs.edit()
            .putString("nickname", settings.nickname.trim().ifBlank { "Friend" })
            .putString("mode", settings.mode.apiValue)
            .putString("languageTag", settings.languageTag)
            .putString("proxyUrl", settings.proxyUrl.trim().trimEnd('/'))
            .putString("geminiApiKeyEnc", encryptedKey)
            .putString("geminiModel", settings.geminiModel.trim().ifBlank { "gemini-3.5-flash-lite" })
            .putFloat("ttsRate", settings.ttsRate.coerceIn(0.7f, 1.5f))
            .putFloat("ttsPitch", settings.ttsPitch.coerceIn(0.7f, 1.5f))
            .putBoolean("autoSpeak", settings.autoSpeak)
            .putBoolean("memoryEnabled", settings.memoryEnabled)
            .putString("currentMood", settings.currentMood)
            .putString(
                "skillsCatalogUrl",
                settings.skillsCatalogUrl.trim().ifBlank { MoonSettings.DEFAULT_SKILLS_CATALOG_URL }
            )
            .putString("selectedVoiceId", settings.selectedVoiceId.trim())
            .putString("selectedVoiceTab", settings.selectedVoiceTab.ifBlank { "Maya" })
            .putString("selectedVoicePack", settings.selectedVoicePack.ifBlank { "maya-soul" })
            .apply()
    }

    fun incrementMessagesToday(): Int {
        val today = todayKey()
        val savedDate = prefs.getString("activityDate", "")
        val next = (if (savedDate == today) prefs.getInt("messagesToday", 0) else 0) + 1
        prefs.edit()
            .putString("activityDate", today)
            .putInt("messagesToday", next)
            .apply()
        return next
    }
}
