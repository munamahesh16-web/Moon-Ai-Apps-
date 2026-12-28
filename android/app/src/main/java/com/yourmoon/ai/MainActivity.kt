package com.yourmoon.ai

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.yourmoon.ai.accessibility.MoonAccessibilityService
import com.yourmoon.ai.control.LocalCommandRouter
import com.yourmoon.ai.control.PhoneController
import com.yourmoon.ai.data.ChatTurn
import com.yourmoon.ai.data.GeminiProxyClient
import com.yourmoon.ai.data.InstalledSkillItem
import com.yourmoon.ai.data.MoonDatabaseHelper
import com.yourmoon.ai.data.MoonMode
import com.yourmoon.ai.data.MoonPreferences
import com.yourmoon.ai.data.MoonSkillsRepository
import com.yourmoon.ai.data.SkillCatalogEntry
import com.yourmoon.ai.service.MoonCloudTaskWorker
import com.yourmoon.ai.service.MoonForegroundService
import com.yourmoon.ai.service.MoonNotificationHelper
import com.yourmoon.ai.service.MoonNotificationListenerService
import com.yourmoon.ai.ui.ChatBubble
import com.yourmoon.ai.ui.HubControlsScreen
import com.yourmoon.ai.ui.HubMenuScreen
import com.yourmoon.ai.ui.HubOfflineToolsScreen
import com.yourmoon.ai.ui.HubOverlay
import com.yourmoon.ai.ui.HubSettingsScreen
import com.yourmoon.ai.ui.HubSkillsStoreScreen
import com.yourmoon.ai.ui.HubTasksAndPrivacyScreen
import com.yourmoon.ai.ui.HubVoiceEngineScreen
import com.yourmoon.ai.ui.MayaHomeScreen
import com.yourmoon.ai.ui.MemoriesScreen
import com.yourmoon.ai.ui.MoonChatScreen
import com.yourmoon.ai.ui.MoonOrbState
import com.yourmoon.ai.ui.NativeStatusSnapshot
import com.yourmoon.ai.ui.PastelMoonBackground
import com.yourmoon.ai.ui.ScanScreen
import com.yourmoon.ai.ui.ScannedAttachment
import com.yourmoon.ai.ui.VoiceScreen
import com.yourmoon.ai.ui.theme.MoonBlue
import com.yourmoon.ai.ui.theme.MoonGlassBorder
import com.yourmoon.ai.ui.theme.MoonGlassStrong
import com.yourmoon.ai.ui.theme.MoonMuted
import com.yourmoon.ai.ui.theme.MoonNavy
import com.yourmoon.ai.ui.theme.YourMoonTheme
import com.yourmoon.ai.voice.MoonVoiceManager
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            YourMoonTheme {
                YourMoonRoot()
            }
        }
    }
}

private fun resolveDisplayName(context: android.content.Context, uri: Uri): String {
    return runCatching {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }
    }.getOrNull() ?: uri.lastPathSegment ?: "Selected file"
}

@Composable
private fun YourMoonRoot() {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }

    val prefs = remember { MoonPreferences(context) }
    val db = remember { MoonDatabaseHelper(context) }

    var settings by remember { mutableStateOf(prefs.load()) }
    var selectedTab by remember { mutableIntStateOf(0) } // 0=Home,1=Scan,2=Voice,3=Yaadein,4=Chat
    var activeOverlay by remember { mutableStateOf(HubOverlay.NONE) }

    var memories by remember { mutableStateOf(db.getMemories()) }
    var taskLogs by remember { mutableStateOf(db.getTaskLogs()) }
    var installedSkills by remember { mutableStateOf(db.getInstalledSkills()) }
    var catalogEntries by remember { mutableStateOf<List<SkillCatalogEntry>>(emptyList()) }
    var catalogSourceLabel by remember { mutableStateOf("") }
    var lastUpdatedSummary by remember { mutableStateOf("") }
    var isRefreshingSkills by remember { mutableStateOf(false) }
    var busySkillName by remember { mutableStateOf<String?>(null) }
    var previewTitle by remember { mutableStateOf("") }
    var previewMarkdown by remember { mutableStateOf<String?>(null) }
    var forcedSkillName by remember { mutableStateOf<String?>(null) }
    var skillsReturnOverlay by remember { mutableStateOf(HubOverlay.MENU) }
    var voiceReturnOverlay by remember { mutableStateOf(HubOverlay.MENU) }

    var screenLabels by remember { mutableStateOf<List<String>>(emptyList()) }
    var selectedAttachment by remember { mutableStateOf<ScannedAttachment?>(null) }

    var isSending by remember { mutableStateOf(false) }
    var isListening by remember { mutableStateOf(false) }
    var lastReply by remember { mutableStateOf("") }
    var connectionStatus by remember { mutableStateOf("") }
    var testingConnection by remember { mutableStateOf(false) }

    var notifPermGranted by remember { mutableStateOf(MoonNotificationHelper.hasNotificationPermission(context)) }
    var notifListenerInSettings by remember { mutableStateOf(PhoneController.isNotificationListenerEnabled(context)) }
    var accessibilityInSettings by remember { mutableStateOf(PhoneController.isAccessibilityEnabledInSettings(context)) }

    val fgRunning by MoonForegroundService.isRunning.collectAsState()
    val fgUptime by MoonForegroundService.uptimeSeconds.collectAsState()
    val notifListenerConnected by MoonNotificationListenerService.isConnected.collectAsState()
    val capturedNotifs by MoonNotificationListenerService.recentNotifications.collectAsState()
    val accessibilityConnected by MoonAccessibilityService.isConnected.collectAsState()
    val lastActivePkg by MoonAccessibilityService.lastPackageName.collectAsState()

    var chatMessages by remember {
        mutableStateOf(
            listOf(
                ChatBubble(
                    id = "welcome",
                    fromUser = false,
                    text = "Hey ${settings.nickname}! Main YOUR MOON AI hoon — tumhara friendly aur supportive companion. Try: \"open youtube\", \"torch on\", \"test notification\", \"open camera\", ya Menu → Skills Store se Hinglish skills install karein.",
                    tag = "MOON · ${settings.mode.label.uppercase()}"
                )
            )
        )
    }

    fun showToast(msg: String) {
        scope.launch { snackbarHostState.showSnackbar(msg) }
    }

    fun refreshSkillsCatalog(urlOverride: String = settings.skillsCatalogUrl) {
        if (isRefreshingSkills) return
        isRefreshingSkills = true
        scope.launch {
            val result = MoonSkillsRepository.loadCatalogAndAutoUpdate(
                context = context,
                db = db,
                catalogUrl = urlOverride
            )
            catalogEntries = result.entries
            catalogSourceLabel = result.sourceLabel
            installedSkills = db.getInstalledSkills()
            lastUpdatedSummary = if (result.updatedCount > 0) {
                "Auto-updated ${result.updatedCount} installed skill(s)."
            } else {
                "Catalog v${result.catalogVersion} up to date."
            }
            isRefreshingSkills = false
        }
    }

    fun openSkillsStore(fromOverlay: HubOverlay) {
        skillsReturnOverlay = fromOverlay
        activeOverlay = HubOverlay.SKILLS_STORE
        if (catalogEntries.isEmpty()) {
            refreshSkillsCatalog()
        }
    }

    fun openVoiceEngine(fromOverlay: HubOverlay) {
        voiceReturnOverlay = fromOverlay
        activeOverlay = HubOverlay.VOICE_ENGINE
    }

    // Handle Android system Back button/gesture so Settings, Hub overlays, and tabs return cleanly instead of exiting.
    BackHandler(enabled = activeOverlay != HubOverlay.NONE || selectedTab != 0) {
        when (activeOverlay) {
            HubOverlay.SKILLS_STORE -> activeOverlay = skillsReturnOverlay
            HubOverlay.VOICE_ENGINE -> activeOverlay = voiceReturnOverlay
            HubOverlay.CONTROLS, HubOverlay.TOOLS -> activeOverlay = HubOverlay.MENU
            HubOverlay.MENU, HubOverlay.TASKS_AND_PRIVACY, HubOverlay.SETTINGS -> activeOverlay = HubOverlay.NONE
            HubOverlay.NONE -> if (selectedTab != 0) selectedTab = 0
        }
    }

    lateinit var voiceManager: MoonVoiceManager

    fun sendUserMessage(rawText: String) {
        val text = rawText.trim()
        if (text.isBlank()) return

        val nextCount = prefs.incrementMessagesToday()
        settings = settings.copy(messagesToday = nextCount)

        val priorHistory = chatMessages
            .filter { it.id != "welcome" && it.tag != "ERROR" && it.tag != "LOCAL MODE" }
            .takeLast(8)
            .map { ChatTurn(fromUser = it.fromUser, text = it.text) }

        chatMessages = chatMessages + ChatBubble(
            id = "u-${System.currentTimeMillis()}",
            fromUser = true,
            text = text
        )

        val localResult = LocalCommandRouter.tryExecute(context, text)
        if (localResult.handled) {
            lastReply = localResult.reply
            chatMessages = chatMessages + ChatBubble(
                id = "m-${System.currentTimeMillis()}",
                fromUser = false,
                text = localResult.reply,
                tag = "NATIVE ACTION"
            )
            if (settings.autoSpeak) {
                voiceManager.speak(localResult.reply, settings.languageTag, settings.ttsRate, settings.ttsPitch, settings.selectedVoiceId)
            }
            taskLogs = db.getTaskLogs()
            return
        }

        val triggeredSkill = MoonSkillsRepository.findTriggeredSkill(
            message = text,
            installed = installedSkills,
            forcedSkillName = forcedSkillName
        )
        val skillContext = MoonSkillsRepository.composeSkillPromptContext(
            installed = installedSkills,
            activeSkill = triggeredSkill
        )

        if (!settings.hasAiBackend) {
            val skillHint = if (triggeredSkill != null) {
                "\n\nMatched installed skill /${triggeredSkill.name} — lekin AI reply ke liye Settings mein Gemini API Key add karein."
            } else {
                ""
            }
            val reply = "Local mode active hai. Full Gemini replies ke liye Menu → Settings mein apna Gemini API Key (ya Backend Proxy URL) add karein. Local commands try karein: \"open youtube\", \"torch on\", \"test notification\", \"open camera\", \"read screen\".$skillHint"
            lastReply = reply
            chatMessages = chatMessages + ChatBubble(
                id = "m-${System.currentTimeMillis()}",
                fromUser = false,
                text = reply,
                tag = if (triggeredSkill != null) "LOCAL · SKILL: ${triggeredSkill.name.uppercase()}" else "LOCAL MODE"
            )
            if (settings.autoSpeak) {
                voiceManager.speak(reply, settings.languageTag, settings.ttsRate, settings.ttsPitch, settings.selectedVoiceId)
            }
            return
        }

        isSending = true
        scope.launch {
            val res = GeminiProxyClient.sendChat(
                proxyBaseUrl = settings.proxyUrl,
                apiKey = settings.geminiApiKey,
                model = settings.geminiModel,
                message = text,
                mode = settings.mode,
                languageTag = settings.languageTag,
                nickname = settings.nickname,
                history = priorHistory,
                skillsPromptContext = skillContext
            )
            isSending = false
            val reply = res.getOrElse { err -> "AI error: ${err.message ?: "Unable to connect"}" }
            lastReply = reply
            val skillSuffix = if (triggeredSkill != null) " · SKILL: ${triggeredSkill.name.uppercase()}" else ""
            chatMessages = chatMessages + ChatBubble(
                id = "m-${System.currentTimeMillis()}",
                fromUser = false,
                text = reply,
                tag = if (res.isSuccess) "GEMINI · ${settings.mode.label.uppercase()}$skillSuffix" else "ERROR"
            )
            if (res.isSuccess && settings.autoSpeak) {
                voiceManager.speak(reply, settings.languageTag, settings.ttsRate, settings.ttsPitch, settings.selectedVoiceId)
            }
        }
    }

    voiceManager = remember {
        MoonVoiceManager(
            context = context,
            onTranscript = { transcript ->
                selectedTab = 4
                activeOverlay = HubOverlay.NONE
                sendUserMessage(transcript)
            },
            onListeningChanged = { active -> isListening = active },
            onErrorMessage = { err -> showToast(err) }
        )
    }

    val isSpeaking by voiceManager.isSpeaking.collectAsState()
    val ttsReady by voiceManager.ttsReady.collectAsState()
    val availableVoices by voiceManager.availableVoices.collectAsState()
    val activeEngineName by voiceManager.activeEngineName.collectAsState()
    val activePreviewVoiceId by voiceManager.activePreviewVoiceId.collectAsState()
    val fallbackNotice by voiceManager.fallbackNotice.collectAsState()

    val orbState = when {
        isSending -> MoonOrbState.THINKING
        isListening -> MoonOrbState.LISTENING
        isSpeaking -> MoonOrbState.SPEAKING
        else -> MoonOrbState.IDLE
    }

    DisposableEffect(Unit) {
        onDispose { voiceManager.release() }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                notifPermGranted = MoonNotificationHelper.hasNotificationPermission(context)
                notifListenerInSettings = PhoneController.isNotificationListenerEnabled(context)
                accessibilityInSettings = PhoneController.isAccessibilityEnabledInSettings(context)
                taskLogs = db.getTaskLogs()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val notifPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        notifPermGranted = granted
        showToast(if (granted) "Notification permission granted!" else "Notification permission denied.")
    }

    val micPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) voiceManager.startListening(settings.languageTag)
        else showToast("Microphone permission is needed for voice input.")
    }

    val documentPickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            val name = resolveDisplayName(context, uri)
            val mime = context.contentResolver.getType(uri) ?: "application/octet-stream"
            selectedAttachment = ScannedAttachment(name = name, mimeType = mime, uriString = uri.toString())
            selectedTab = 1
            activeOverlay = HubOverlay.NONE
            showToast("Selected: $name")
        }
    }

    fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            PhoneController.openAppNotificationSettings(context)
        }
    }

    fun toggleListening() {
        if (isListening) {
            voiceManager.stopListening()
            return
        }
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) voiceManager.startListening(settings.languageTag)
        else micPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
    }

    fun toggleForegroundService() {
        if (fgRunning) {
            MoonForegroundService.stop(context)
            showToast("Foreground Service stopped.")
        } else {
            if (!notifPermGranted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
            MoonForegroundService.start(context)
            showToast("Foreground Service started.")
        }
    }

    fun saveMemoryIfEnabled(category: String, content: String) {
        if (!settings.memoryEnabled) {
            showToast("Memory saving is paused in Settings / Yaadein.")
            return
        }
        db.addMemory(category, content)
        memories = db.getMemories()
        showToast("Saved to Yaadein ($category).")
    }

    val statusSnapshot = NativeStatusSnapshot(
        notificationPermission = notifPermGranted,
        notificationListenerConnected = notifListenerConnected,
        notificationListenerEnabledInSettings = notifListenerInSettings,
        accessibilityConnected = accessibilityConnected,
        accessibilityEnabledInSettings = accessibilityInSettings,
        foregroundRunning = fgRunning,
        foregroundUptimeSeconds = fgUptime,
        lastActivePackage = lastActivePkg
    )

    PastelMoonBackground {
        Scaffold(
            containerColor = Color.Transparent,
            snackbarHost = { SnackbarHost(snackbarHostState) },
            bottomBar = {
                if (activeOverlay == HubOverlay.NONE) {
                    Surface(
                        color = MoonGlassStrong,
                        border = BorderStroke(1.dp, MoonGlassBorder)
                    ) {
                        NavigationBar(containerColor = Color.Transparent, tonalElevation = 0.dp) {
                            val tabs = listOf(
                                Triple(0, "Home", Icons.Default.Home),
                                Triple(1, "Scan", Icons.Default.Search),
                                Triple(2, "Voice", Icons.Default.Phone),
                                Triple(3, "Yaadein", Icons.Default.Star),
                                Triple(4, "Chat", Icons.Default.Email)
                            )
                            tabs.forEach { (idx, label, icon) ->
                                NavigationBarItem(
                                    selected = selectedTab == idx,
                                    onClick = { selectedTab = idx },
                                    icon = { Icon(icon, contentDescription = label) },
                                    label = { Text(label, fontSize = 11.sp) },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = MoonBlue,
                                        selectedTextColor = MoonBlue,
                                        indicatorColor = Color(0xFFDCEBFF),
                                        unselectedIconColor = MoonMuted,
                                        unselectedTextColor = MoonMuted
                                    )
                                )
                            }
                        }
                    }
                }
            }
        ) { innerPadding ->
            Box(modifier = Modifier.padding(innerPadding)) {
                when (activeOverlay) {
                    HubOverlay.MENU -> HubMenuScreen(
                        status = statusSnapshot,
                        installedSkillsCount = installedSkills.size,
                        activeVoiceLabel = settings.selectedVoiceTab,
                        onClose = { activeOverlay = HubOverlay.NONE },
                        onSelect = { target ->
                            when (target) {
                                HubOverlay.SKILLS_STORE -> openSkillsStore(HubOverlay.MENU)
                                HubOverlay.VOICE_ENGINE -> openVoiceEngine(HubOverlay.MENU)
                                else -> activeOverlay = target
                            }
                        }
                    )

                    HubOverlay.VOICE_ENGINE -> HubVoiceEngineScreen(
                        selectedTabId = settings.selectedVoiceTab,
                        selectedPackId = settings.selectedVoicePack,
                        selectedVoiceId = settings.selectedVoiceId,
                        activePreviewVoiceId = activePreviewVoiceId,
                        availableVoices = availableVoices,
                        activeEngineName = activeEngineName,
                        ttsReady = ttsReady,
                        fallbackNotice = fallbackNotice,
                        onBack = { activeOverlay = voiceReturnOverlay },
                        onOpenNotifications = { activeOverlay = HubOverlay.TASKS_AND_PRIVACY },
                        onSelectTab = { tab ->
                            settings = settings.copy(
                                selectedVoiceTab = tab.id,
                                ttsPitch = tab.defaultPitch,
                                ttsRate = tab.defaultRate
                            )
                            prefs.save(settings)
                            showToast("Voice tab: ${tab.label}")
                        },
                        onSelectPack = { pack ->
                            settings = settings.copy(
                                selectedVoicePack = pack.id,
                                selectedVoiceTab = pack.preferredTab,
                                ttsRate = pack.rate,
                                ttsPitch = pack.pitch
                            )
                            prefs.save(settings)
                            showToast("Voice pack applied: ${pack.title}")
                        },
                        onSelectVoice = { voice ->
                            settings = settings.copy(
                                selectedVoiceId = voice.id,
                                languageTag = voice.localeTag
                            )
                            prefs.save(settings)
                            showToast("Saved voice: ${voice.displayTitle}")
                        },
                        onPreviewVoice = { voice, tab ->
                            voiceManager.previewVoice(voice.id, tab, voice.localeTag)
                        },
                        onRefreshVoices = {
                            voiceManager.refreshVoices()
                            showToast("Refreshed Android TTS voices.")
                        },
                        onOpenTtsSettings = {
                            voiceManager.openAndroidTtsSettings()
                        }
                    )

                    HubOverlay.SKILLS_STORE -> HubSkillsStoreScreen(
                        catalogUrl = settings.skillsCatalogUrl,
                        catalogSourceLabel = catalogSourceLabel,
                        lastUpdatedSummary = lastUpdatedSummary,
                        isLoading = isRefreshingSkills,
                        catalogEntries = catalogEntries,
                        installedSkills = installedSkills,
                        previewTitle = previewTitle,
                        previewMarkdown = previewMarkdown,
                        busySkillName = busySkillName,
                        onBack = { activeOverlay = skillsReturnOverlay },
                        onRefresh = { url -> refreshSkillsCatalog(url) },
                        onSaveCatalogUrl = { newUrl ->
                            settings = settings.copy(skillsCatalogUrl = newUrl.trim().ifBlank { com.yourmoon.ai.data.MoonSettings.DEFAULT_SKILLS_CATALOG_URL })
                            prefs.save(settings)
                            showToast("Catalog URL saved.")
                        },
                        onInstall = { entry ->
                            busySkillName = entry.name
                            scope.launch {
                                val res = MoonSkillsRepository.installSkill(
                                    context = context,
                                    db = db,
                                    catalogUrl = settings.skillsCatalogUrl,
                                    entry = entry
                                )
                                busySkillName = null
                                installedSkills = db.getInstalledSkills()
                                res.onSuccess {
                                    showToast("Installed ${entry.title}!")
                                }.onFailure { err ->
                                    showToast("Install failed: ${err.message ?: "error"}")
                                }
                            }
                        },
                        onUninstall = { name ->
                            db.deleteSkill(name)
                            installedSkills = db.getInstalledSkills()
                            if (forcedSkillName == name) forcedSkillName = null
                            showToast("Uninstalled /$name.")
                        },
                        onToggleEnabled = { name, enabled ->
                            db.setSkillEnabled(name, enabled)
                            installedSkills = db.getInstalledSkills()
                            if (!enabled && forcedSkillName == name) forcedSkillName = null
                        },
                        onPreview = { entry, installed ->
                            previewTitle = entry.title
                            scope.launch {
                                previewMarkdown = MoonSkillsRepository.loadPreviewMarkdown(
                                    context = context,
                                    catalogUrl = settings.skillsCatalogUrl,
                                    entry = entry,
                                    installed = installed
                                )
                            }
                        },
                        onDismissPreview = { previewMarkdown = null },
                        onUseInChat = { skill: InstalledSkillItem ->
                            forcedSkillName = skill.name
                            activeOverlay = HubOverlay.NONE
                            selectedTab = 4
                            showToast("Active skill: ${skill.title} (/${skill.name})")
                        }
                    )

                    HubOverlay.CONTROLS -> HubControlsScreen(
                        status = statusSnapshot,
                        initialVolumePercent = remember { PhoneController.getMediaVolumePercent(context) },
                        screenLabels = screenLabels,
                        onBack = { activeOverlay = HubOverlay.MENU },
                        onLaunchApp = { app -> showToast(PhoneController.launchApp(context, app).second) },
                        onOpenCamera = { showToast(PhoneController.openCamera(context).second) },
                        onOpenGallery = { showToast(PhoneController.openGallery(context).second) },
                        onOpenDeviceSettings = { showToast(PhoneController.openDeviceSettings(context).second) },
                        onYouTubeSearch = { query, isMusic ->
                            val (_, msg) = if (isMusic) PhoneController.openYouTubeMusicSearch(context, query)
                            else PhoneController.openYouTubeSearch(context, query)
                            showToast(msg)
                        },
                        onWhatsAppDraft = { draft -> showToast(PhoneController.openWhatsAppDraft(context, draft).second) },
                        onDial = { number -> showToast(PhoneController.openDialer(context, number).second) },
                        onSetAlarm = { h, m, label -> showToast(PhoneController.setAlarm(context, h, m, label).second) },
                        onFlashlight = { on -> showToast(PhoneController.setFlashlight(context, on).second) },
                        onVolumeChange = { pct -> PhoneController.setMediaVolumePercent(context, pct) },
                        onOpenAccessibilitySettings = { PhoneController.openAccessibilitySettings(context) },
                        onAccessibilityAction = { action, arg ->
                            val svc = MoonAccessibilityService.activeInstance
                            if (svc == null) {
                                showToast("Enable YOUR MOON AI Control in Android Accessibility Settings first.")
                            } else {
                                when (action) {
                                    "home" -> showToast(if (svc.goHome()) "Went Home." else "Action failed.")
                                    "back" -> showToast(if (svc.goBack()) "Went Back." else "Action failed.")
                                    "recents" -> showToast(if (svc.openRecents()) "Opened Recents." else "Action failed.")
                                    "notifications" -> showToast(if (svc.openNotificationsShade()) "Opened notifications shade." else "Action failed.")
                                    "scroll_down" -> showToast(if (svc.scrollForward()) "Scrolled down." else "No scrollable view found.")
                                    "scroll_up" -> showToast(if (svc.scrollBackward()) "Scrolled up." else "No scrollable view found.")
                                    "read" -> {
                                        val labels = svc.collectVisibleLabels()
                                        screenLabels = labels
                                        showToast("Captured ${labels.size} visible labels.")
                                    }
                                    "click" -> showToast(
                                        if (svc.clickElementByText(arg)) "Clicked \"$arg\"."
                                        else "Could not find clickable \"$arg\"."
                                    )
                                }
                            }
                        }
                    )

                    HubOverlay.TASKS_AND_PRIVACY -> HubTasksAndPrivacyScreen(
                        status = statusSnapshot,
                        taskLogs = taskLogs,
                        capturedNotifications = capturedNotifs,
                        onBack = { activeOverlay = HubOverlay.NONE },
                        onToggleForegroundService = { toggleForegroundService() },
                        onScheduleTask = { title, detail, delaySec ->
                            MoonCloudTaskWorker.enqueue(context, title, detail, delaySec)
                            taskLogs = db.getTaskLogs()
                            showToast(if (delaySec > 0) "Task scheduled in ${delaySec}s." else "Task queued in WorkManager.")
                        },
                        onRefreshLogs = { taskLogs = db.getTaskLogs() },
                        onRequestPostPermission = { requestNotificationPermissionIfNeeded() },
                        onSendTestNotification = {
                            val ok = MoonNotificationHelper.postNotification(
                                context,
                                MoonNotificationHelper.CHANNEL_ALERTS,
                                "YOUR MOON AI",
                                "Native Android notification test successful!"
                            )
                            showToast(if (ok) "Test notification sent!" else "Grant POST_NOTIFICATIONS first.")
                        },
                        onOpenNotificationListenerSettings = { PhoneController.openNotificationListenerSettings(context) },
                        onOpenAccessibilitySettings = { PhoneController.openAccessibilitySettings(context) },
                        onOpenAppNotificationSettings = { PhoneController.openAppNotificationSettings(context) },
                        onClearCaptured = {
                            MoonNotificationListenerService.clearCaptured()
                            showToast("Cleared notification feed.")
                        }
                    )

                    HubOverlay.TOOLS -> HubOfflineToolsScreen(
                        onBack = { activeOverlay = HubOverlay.MENU },
                        onSaveQuickNote = { saveMemoryIfEnabled("Note", it) }
                    )

                    HubOverlay.SETTINGS -> HubSettingsScreen(
                        settings = settings,
                        installedSkillsCount = installedSkills.size,
                        connectionStatus = connectionStatus,
                        testingConnection = testingConnection,
                        onBack = { activeOverlay = HubOverlay.NONE },
                        onSaveSettings = { updated ->
                            settings = updated
                            prefs.save(updated)
                            showToast("Settings saved.")
                        },
                        onTestConnection = { rawUrl, rawKey, rawModel ->
                            testingConnection = true
                            connectionStatus = ""
                            scope.launch {
                                val res = GeminiProxyClient.testConnection(rawUrl, rawKey, rawModel)
                                testingConnection = false
                                connectionStatus = res.getOrElse { "Failed: ${it.message ?: "unreachable"}" }
                            }
                        },
                        onOpenSkillsStore = { openSkillsStore(HubOverlay.SETTINGS) },
                        onOpenVoiceEngine = { openVoiceEngine(HubOverlay.SETTINGS) },
                        onOpenPermissionsHub = { activeOverlay = HubOverlay.TASKS_AND_PRIVACY }
                    )

                    HubOverlay.NONE -> when (selectedTab) {
                        0 -> MayaHomeScreen(
                            settings = settings,
                            status = statusSnapshot,
                            orbState = orbState,
                            memoryCount = memories.size,
                            taskCount = taskLogs.size,
                            notificationCount = capturedNotifs.size,
                            onOpenMenu = { activeOverlay = HubOverlay.MENU },
                            onOpenNotifications = { activeOverlay = HubOverlay.TASKS_AND_PRIVACY },
                            onOpenSettings = { activeOverlay = HubOverlay.SETTINGS },
                            onOrbClick = {
                                if (isSpeaking) voiceManager.stopSpeaking()
                                else toggleListening()
                            },
                            onQuickGaane = { showToast(PhoneController.openYouTubeMusicSearch(context, "").second) },
                            onQuickPadhai = {
                                settings = settings.copy(mode = MoonMode.ASSISTANT)
                                prefs.save(settings)
                                selectedTab = 4
                                showToast("Study focus: switched to Assistant mode.")
                            },
                            onQuickJournalSave = { entry -> saveMemoryIfEnabled("Journal", entry) },
                            onOpenWeather = { showToast(PhoneController.openWeatherSearch(context).second) },
                            onOpenCalendar = {
                                val calTarget = PhoneController.quickApps.first { it.name == "Calendar" }
                                showToast(PhoneController.launchApp(context, calTarget).second)
                            },
                            onMoodSelect = { mood ->
                                settings = settings.copy(currentMood = mood)
                                prefs.save(settings)
                                showToast("Mood updated to $mood.")
                            },
                            onOpenTasks = { activeOverlay = HubOverlay.TASKS_AND_PRIVACY },
                            onAttachDocument = { documentPickerLauncher.launch(arrayOf("image/*", "application/pdf", "text/*")) },
                            onSendPrompt = { prompt ->
                                selectedTab = 4
                                sendUserMessage(prompt)
                            }
                        )

                        1 -> ScanScreen(
                            selectedAttachment = selectedAttachment,
                            onPickDocument = { documentPickerLauncher.launch(arrayOf("image/*", "application/pdf", "text/*")) },
                            onOpenCamera = { showToast(PhoneController.openCamera(context).second) },
                            onReadScreenViaAccessibility = {
                                val svc = MoonAccessibilityService.activeInstance
                                if (svc == null) {
                                    showToast("Enable YOUR MOON AI Control in Accessibility Settings first.")
                                } else {
                                    val labels = svc.collectVisibleLabels()
                                    screenLabels = labels
                                    showToast("Read ${labels.size} visible labels.")
                                }
                            },
                            screenLabels = screenLabels
                        )

                        2 -> VoiceScreen(
                            settings = settings,
                            orbState = orbState,
                            lastReply = lastReply,
                            isListening = isListening,
                            isSpeaking = isSpeaking,
                            onToggleListening = { toggleListening() },
                            onStopSpeaking = { voiceManager.stopSpeaking() },
                            onReplayLast = {
                                if (lastReply.isNotBlank()) {
                                    voiceManager.speak(lastReply, settings.languageTag, settings.ttsRate, settings.ttsPitch, settings.selectedVoiceId)
                                }
                            },
                            onOpenVoiceEngine = { openVoiceEngine(HubOverlay.NONE) },
                            onUpdateSettings = { updated ->
                                settings = updated
                                prefs.save(updated)
                            }
                        )

                        3 -> MemoriesScreen(
                            memoryEnabled = settings.memoryEnabled,
                            memories = memories,
                            onToggleMemory = { enabled ->
                                settings = settings.copy(memoryEnabled = enabled)
                                prefs.save(settings)
                                showToast(if (enabled) "Memories enabled." else "Memories paused.")
                            },
                            onAddMemory = { cat, content -> saveMemoryIfEnabled(cat, content) },
                            onEditMemory = { id, cat, content ->
                                db.updateMemory(id, cat, content)
                                memories = db.getMemories()
                                showToast("Memory updated.")
                            },
                            onDeleteMemory = { id ->
                                db.deleteMemory(id)
                                memories = db.getMemories()
                            },
                            onClearAll = {
                                db.clearAllData()
                                memories = emptyList()
                                taskLogs = emptyList()
                                showToast("Cleared local SQLite data.")
                            }
                        )

                        4 -> MoonChatScreen(
                            settings = settings,
                            messages = chatMessages,
                            isSending = isSending,
                            isListening = isListening,
                            activeSkillLabel = forcedSkillName.orEmpty(),
                            onClearActiveSkill = { forcedSkillName = null },
                            onModeChange = { mode ->
                                settings = settings.copy(mode = mode)
                                prefs.save(settings)
                                showToast("Mode: ${mode.label}")
                            },
                            onSend = { sendUserMessage(it) },
                            onToggleVoice = { toggleListening() },
                            onSpeakText = { voiceManager.speak(it, settings.languageTag, settings.ttsRate, settings.ttsPitch, settings.selectedVoiceId) },
                            onOpenSettings = { activeOverlay = HubOverlay.SETTINGS }
                        )
                    }
                }
            }
        }
    }
}
