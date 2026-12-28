package com.yourmoon.ai.voice

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.Locale

data class VoiceProfileTab(
    val id: String,
    val label: String,
    val defaultPitch: Float,
    val defaultRate: Float,
    val isGreenAccent: Boolean,
    val footerNote: String,
    val sampleText: String
)

data class VoicePackPreset(
    val id: String,
    val title: String,
    val subtitle: String,
    val rate: Float,
    val pitch: Float,
    val preferredTab: String
)

data class AndroidVoiceInfo(
    val id: String,
    val displayTitle: String,
    val localeTag: String,
    val localeLabel: String,
    val isNetwork: Boolean,
    val quality: Int
)

object MoonVoiceCatalog {
    val tabs: List<VoiceProfileTab> = listOf(
        VoiceProfileTab(
            id = "Maya",
            label = "Maya",
            defaultPitch = 1.06f,
            defaultRate = 1.00f,
            isGreenAccent = false,
            footerNote = "Real Android TTS voice · Warm companion tuning (pitch 1.06x, speed 1.00x).",
            sampleText = "Namaste! Main YOUR MOON AI hoon. Aaj main aapki kis kaam mein help kar sakti hoon?"
        ),
        VoiceProfileTab(
            id = "Friday",
            label = "Friday",
            defaultPitch = 1.02f,
            defaultRate = 1.06f,
            isGreenAccent = false,
            footerNote = "Real Android TTS voice · Clear assistant tuning (pitch 1.02x, speed 1.06x).",
            sampleText = "Hello! Ready with your tasks, study notes, and daily briefing. Bataiye kya start karein?"
        ),
        VoiceProfileTab(
            id = "Venom",
            label = "Venom",
            defaultPitch = 0.72f,
            defaultRate = 0.90f,
            isGreenAccent = true,
            footerNote = "Real Android TTS lower-pitch tuning (0.72x pitch, 0.90x speed). Android engine limits apply — no fake studio filter.",
            sampleText = "Deep voice profile active. Command dijiye, system bilkul ready hai."
        ),
        VoiceProfileTab(
            id = "Jarvis",
            label = "Jarvis",
            defaultPitch = 0.90f,
            defaultRate = 1.04f,
            isGreenAccent = false,
            footerNote = "Real Android TTS voice · Crisp Jarvis command tuning (pitch 0.90x, speed 1.04x).",
            sampleText = "Jarvis mode online. App launching aur device controls aapke command ke liye taiyaar hain."
        )
    )

    val voicePacks: List<VoicePackPreset> = listOf(
        VoicePackPreset(
            id = "maya-swift",
            title = "Maya Swift",
            subtitle = "Fast & crisp replies",
            rate = 1.15f,
            pitch = 1.05f,
            preferredTab = "Maya"
        ),
        VoicePackPreset(
            id = "maya-soul",
            title = "Maya Soul",
            subtitle = "Warm & balanced tone",
            rate = 0.96f,
            pitch = 1.06f,
            preferredTab = "Maya"
        ),
        VoicePackPreset(
            id = "maya-mind",
            title = "Maya Mind",
            subtitle = "Calm study & focus pace",
            rate = 0.88f,
            pitch = 1.00f,
            preferredTab = "Friday"
        ),
        VoicePackPreset(
            id = "advanced-agentic",
            title = "Advanced Agentic",
            subtitle = "Sharp assistant experience",
            rate = 1.06f,
            pitch = 0.92f,
            preferredTab = "Jarvis"
        )
    )

    fun tabForId(id: String): VoiceProfileTab =
        tabs.firstOrNull { it.id.equals(id, ignoreCase = true) } ?: tabs.first()

    fun packForId(id: String): VoicePackPreset? =
        voicePacks.firstOrNull { it.id.equals(id, ignoreCase = true) }

    fun friendlyToneLabel(voice: Voice): String {
        val localeCode = voice.locale.language.lowercase()
        val isNet = voice.isNetworkConnectionRequired
        val highQ = voice.quality >= Voice.QUALITY_HIGH
        return when {
            localeCode == "hi" && isNet -> "Mulaayam · Hindi HD"
            localeCode == "hi" && highQ -> "Dostana · Hindi"
            localeCode == "hi" -> "Saaf · Hindi"
            localeCode == "or" -> "Naram · Odia"
            localeCode == "en" && voice.locale.country.equals("IN", ignoreCase = true) && highQ -> "Jaankaari bhari · EN-IN"
            localeCode == "en" && voice.locale.country.equals("IN", ignoreCase = true) -> "Santulit · EN-IN"
            isNet -> "Chamakdaar · HD Online"
            highQ -> "Damdaar · High Quality"
            else -> "Casual · On-device"
        }
    }
}

class MoonVoiceManager(
    context: Context,
    private val onTranscript: (String) -> Unit,
    private val onListeningChanged: (Boolean) -> Unit,
    private val onErrorMessage: (String) -> Unit
) {
    private val appContext = context.applicationContext
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var rawVoicesById: Map<String, Voice> = emptyMap()

    private val _ttsReady = MutableStateFlow(false)
    val ttsReady: StateFlow<Boolean> = _ttsReady.asStateFlow()

    private val _isSpeaking = MutableStateFlow(false)
    val isSpeaking: StateFlow<Boolean> = _isSpeaking.asStateFlow()

    private val _activePreviewVoiceId = MutableStateFlow<String?>(null)
    val activePreviewVoiceId: StateFlow<String?> = _activePreviewVoiceId.asStateFlow()

    private val _availableVoices = MutableStateFlow<List<AndroidVoiceInfo>>(emptyList())
    val availableVoices: StateFlow<List<AndroidVoiceInfo>> = _availableVoices.asStateFlow()

    private val _activeEngineName = MutableStateFlow("Android TTS")
    val activeEngineName: StateFlow<String> = _activeEngineName.asStateFlow()

    private val _fallbackNotice = MutableStateFlow("")
    val fallbackNotice: StateFlow<String> = _fallbackNotice.asStateFlow()

    init {
        tts = TextToSpeech(appContext) { status ->
            val ok = status == TextToSpeech.SUCCESS
            _ttsReady.value = ok
            if (ok) {
                _activeEngineName.value = tts?.defaultEngine?.substringAfterLast('.')
                    ?.replaceFirstChar { it.uppercase() }
                    ?: "Android TTS"
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        _isSpeaking.value = true
                    }

                    override fun onDone(utteranceId: String?) {
                        _isSpeaking.value = false
                        if (utteranceId?.startsWith("moon_preview_") == true) {
                            _activePreviewVoiceId.value = null
                        }
                    }

                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        _isSpeaking.value = false
                        _activePreviewVoiceId.value = null
                    }

                    override fun onError(utteranceId: String?, errorCode: Int) {
                        _isSpeaking.value = false
                        _activePreviewVoiceId.value = null
                    }
                })
                refreshVoices()
            } else {
                _fallbackNotice.value = "Android TTS engine initialize nahi ho saka."
            }
        }
    }

    fun refreshVoices() {
        val engine = tts ?: return
        val fetched = runCatching { engine.voices?.toList().orEmpty() }.getOrDefault(emptyList())
        // Prioritize Hindi, Odia, and English (India / general), then all other installed voices.
        val sorted = fetched.sortedWith(
            compareByDescending<Voice> {
                val lang = it.locale.language.lowercase()
                val country = it.locale.country.uppercase()
                when {
                    lang == "hi" && country == "IN" -> 5
                    lang == "or" -> 4
                    lang == "en" && country == "IN" -> 3
                    lang == "en" -> 2
                    lang == "hi" -> 1
                    else -> 0
                }
            }
                .thenByDescending { it.quality }
                .thenBy { it.isNetworkConnectionRequired }
                .thenBy { it.name }
        )
        rawVoicesById = sorted.associateBy { it.name }
        _availableVoices.value = sorted.map { v ->
            val tag = v.locale.toLanguageTag()
            val locLabel = v.locale.displayName.ifBlank { tag }
            AndroidVoiceInfo(
                id = v.name,
                displayTitle = MoonVoiceCatalog.friendlyToneLabel(v),
                localeTag = tag,
                localeLabel = locLabel,
                isNetwork = v.isNetworkConnectionRequired,
                quality = v.quality
            )
        }
    }

    private fun applyVoiceOrFallback(voiceId: String, languageTag: String): String {
        val engine = tts ?: return ""
        if (voiceId.isNotBlank()) {
            val target = rawVoicesById[voiceId]
            if (target != null) {
                val result = runCatching { engine.setVoice(target) }.getOrDefault(TextToSpeech.ERROR)
                if (result == TextToSpeech.SUCCESS) {
                    _fallbackNotice.value = ""
                    return target.name
                }
            }
        }

        // Graceful fallback: best available voice matching preferred language tag, else engine default locale.
        val wantedLang = Locale.forLanguageTag(languageTag).language.lowercase()
        val fallbackVoice = rawVoicesById.values.firstOrNull {
            it.locale.language.lowercase() == wantedLang && !it.isNetworkConnectionRequired
        } ?: rawVoicesById.values.firstOrNull {
            it.locale.language.lowercase() == wantedLang
        }

        if (fallbackVoice != null) {
            runCatching { engine.setVoice(fallbackVoice) }
            if (voiceId.isNotBlank()) {
                _fallbackNotice.value = "Saved voice unavailable — switched gracefully to ${fallbackVoice.locale.displayName}."
            } else {
                _fallbackNotice.value = ""
            }
            return fallbackVoice.name
        }

        engine.language = Locale.forLanguageTag(languageTag)
        if (voiceId.isNotBlank()) {
            _fallbackNotice.value = "Saved voice unavailable — using Android default voice for $languageTag."
        }
        return ""
    }

    fun startListening(languageTag: String) {
        stopSpeaking()
        if (!SpeechRecognizer.isRecognitionAvailable(appContext)) {
            onErrorMessage("Speech recognition is not available on this device.")
            return
        }
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(appContext).apply {
                setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) = onListeningChanged(true)
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() = onListeningChanged(false)
                    override fun onError(error: Int) {
                        onListeningChanged(false)
                        if (error != SpeechRecognizer.ERROR_NO_MATCH && error != SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                            onErrorMessage("Voice input error ($error). Try again.")
                        }
                    }

                    override fun onResults(results: Bundle?) {
                        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        matches?.firstOrNull()?.let(onTranscript)
                        onListeningChanged(false)
                    }

                    override fun onPartialResults(partialResults: Bundle?) {}
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
            }
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, languageTag)
        }
        recognizer?.startListening(intent)
    }

    fun stopListening() {
        recognizer?.stopListening()
        onListeningChanged(false)
    }

    fun previewVoice(
        voiceId: String,
        tab: VoiceProfileTab,
        languageTag: String
    ) {
        if (!_ttsReady.value) {
            onErrorMessage("Android TTS engine abhi ready ho raha hai — ek second baad try karein.")
            return
        }
        if (_activePreviewVoiceId.value == voiceId) {
            stopSpeaking()
            return
        }
        val applied = applyVoiceOrFallback(voiceId, languageTag)
        val engine = tts ?: return
        engine.setSpeechRate(tab.defaultRate.coerceIn(0.65f, 1.5f))
        engine.setPitch(tab.defaultPitch.coerceIn(0.6f, 1.5f))
        _activePreviewVoiceId.value = voiceId
        engine.speak(
            tab.sampleText,
            TextToSpeech.QUEUE_FLUSH,
            null,
            "moon_preview_${applied}_${System.currentTimeMillis()}"
        )
    }

    fun speak(
        text: String,
        languageTag: String,
        rate: Float = 1.0f,
        pitch: Float = 1.02f,
        voiceId: String = ""
    ) {
        if (!_ttsReady.value) return
        _activePreviewVoiceId.value = null
        applyVoiceOrFallback(voiceId, languageTag)
        tts?.setSpeechRate(rate.coerceIn(0.65f, 1.5f))
        tts?.setPitch(pitch.coerceIn(0.6f, 1.5f))
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "moon_tts_${System.currentTimeMillis()}")
    }

    fun stopSpeaking() {
        tts?.stop()
        _isSpeaking.value = false
        _activePreviewVoiceId.value = null
    }

    fun openAndroidTtsSettings() {
        val intent = Intent("com.android.settings.TTS_SETTINGS").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { appContext.startActivity(intent) }
    }

    fun release() {
        _isSpeaking.value = false
        _activePreviewVoiceId.value = null
        runCatching { recognizer?.destroy() }
        runCatching { tts?.shutdown() }
    }
}
