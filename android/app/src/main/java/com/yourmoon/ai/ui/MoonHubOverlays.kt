package com.yourmoon.ai.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yourmoon.ai.control.PhoneController
import com.yourmoon.ai.control.QuickAppTarget
import com.yourmoon.ai.data.GeminiProxyClient
import com.yourmoon.ai.data.MoonMode
import com.yourmoon.ai.data.MoonSettings
import com.yourmoon.ai.data.TaskLogItem
import com.yourmoon.ai.service.CapturedNotification
import com.yourmoon.ai.service.MoonForegroundService
import com.yourmoon.ai.ui.theme.MoonBlue
import com.yourmoon.ai.ui.theme.MoonDanger
import com.yourmoon.ai.ui.theme.MoonGlassStrong
import com.yourmoon.ai.ui.theme.MoonLavender
import com.yourmoon.ai.ui.theme.MoonMuted
import com.yourmoon.ai.ui.theme.MoonNavy
import com.yourmoon.ai.ui.theme.MoonNavySoft
import com.yourmoon.ai.ui.theme.MoonPink
import com.yourmoon.ai.ui.theme.MoonSuccess
import com.yourmoon.ai.ui.theme.MoonWarning
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class HubOverlay {
    NONE,
    MENU,
    CONTROLS,
    TASKS_AND_PRIVACY,
    SKILLS_STORE,
    VOICE_ENGINE,
    TOOLS,
    SETTINGS
}

@Composable
private fun OverlayHeader(title: String, onBack: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        CircularGlassButton(onClick = onBack) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = MoonNavy, modifier = Modifier.size(20.dp))
        }
        Text(title, color = MoonNavy, fontSize = 19.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun HubMenuScreen(
    status: NativeStatusSnapshot,
    installedSkillsCount: Int,
    activeVoiceLabel: String,
    onClose: () -> Unit,
    onSelect: (HubOverlay) -> Unit
) {
    Column(modifier = Modifier.fillMaxSize()) {
        OverlayHeader("YOUR MOON AI · Hub", onBack = onClose)
        LazyColumn(
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                GlassCard(strong = true, onClick = { onSelect(HubOverlay.VOICE_ENGINE) }) {
                    Text("🎙  Voice Engine & Voice Packs ($activeVoiceLabel)", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Maya, Friday, Venom & Jarvis tabs, Voice Packs (Swift, Soul, Mind, Agentic) & live Android TTS voice previews.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }
            item {
                GlassCard(strong = true, onClick = { onSelect(HubOverlay.SKILLS_STORE) }) {
                    Text("🧩  MOON Skills Store ($installedSkillsCount installed)", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Install, preview, enable/disable, and auto-update Hinglish AI playbooks loaded on demand with Gemini.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }
            item {
                GlassCard(strong = true, onClick = { onSelect(HubOverlay.CONTROLS) }) {
                    Text("⚡  Jarvis Phone & Accessibility Controls", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("App launcher (YouTube, WhatsApp, Instagram, Camera, Gallery, Settings), Flashlight, Volume, Dialer, Alarm & AccessibilityService.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }
            item {
                GlassCard(strong = true, onClick = { onSelect(HubOverlay.TASKS_AND_PRIVACY) }) {
                    Text("🛡  Task Center, Alerts & Privacy Dashboard", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Foreground Service (${if (status.foregroundRunning) "ON" else "OFF"}), WorkManager background tasks, Notifications & Permission controls.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }
            item {
                GlassCard(strong = true, onClick = { onSelect(HubOverlay.TOOLS) }) {
                    Text("🧮  Offline Tools (Calculator & Quick Notes)", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Works 100% offline with zero network required.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }
            item {
                GlassCard(strong = true, onClick = { onSelect(HubOverlay.SETTINGS) }) {
                    Text("⚙️  Settings & Gemini Connection", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Gemini API key, backend proxy URL, live connection test, Skills Store, mode, language & memory controls.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HubControlsScreen(
    status: NativeStatusSnapshot,
    initialVolumePercent: Int,
    screenLabels: List<String>,
    onBack: () -> Unit,
    onLaunchApp: (QuickAppTarget) -> Unit,
    onOpenCamera: () -> Unit,
    onOpenGallery: () -> Unit,
    onOpenDeviceSettings: () -> Unit,
    onYouTubeSearch: (String, Boolean) -> Unit,
    onWhatsAppDraft: (String) -> Unit,
    onDial: (String) -> Unit,
    onSetAlarm: (Int, Int, String) -> Unit,
    onFlashlight: (Boolean) -> Unit,
    onVolumeChange: (Int) -> Unit,
    onOpenAccessibilitySettings: () -> Unit,
    onAccessibilityAction: (String, String) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var waDraft by remember { mutableStateOf("Hi! Sending from YOUR MOON AI.") }
    var dialNumber by remember { mutableStateOf("") }
    var alarmHour by remember { mutableStateOf("7") }
    var alarmMinute by remember { mutableStateOf("30") }
    var tapTarget by remember { mutableStateOf("") }
    var torchOn by remember { mutableStateOf(false) }
    var volume by remember { mutableFloatStateOf(initialVolumePercent.toFloat()) }

    Column(modifier = Modifier.fillMaxSize()) {
        OverlayHeader("Phone & Jarvis Controls", onBack = onBack)
        LazyColumn(
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                GlassCard(strong = true) {
                    Text("Direct App Launcher", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        PhoneController.quickApps.forEach { app ->
                            OutlinedButton(onClick = { onLaunchApp(app) }) {
                                Text("${app.name} ↗", fontSize = 12.sp)
                            }
                        }
                        OutlinedButton(onClick = onOpenCamera) { Text("Camera", fontSize = 12.sp) }
                        OutlinedButton(onClick = onOpenGallery) { Text("Gallery", fontSize = 12.sp) }
                        OutlinedButton(onClick = onOpenDeviceSettings) { Text("Settings", fontSize = 12.sp) }
                    }
                }
            }

            item {
                GlassCard {
                    Text("YouTube & Music Search", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Song or video name...") },
                        singleLine = true
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { onYouTubeSearch(searchQuery, true) }, modifier = Modifier.weight(1f)) { Text("YT Music") }
                        OutlinedButton(onClick = { onYouTubeSearch(searchQuery, false) }, modifier = Modifier.weight(1f)) { Text("YouTube") }
                    }
                }
            }

            item {
                GlassCard {
                    Text("Hardware & Approved Actions", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Flashlight", color = MoonNavy, fontSize = 14.sp)
                        Switch(
                            checked = torchOn,
                            onCheckedChange = {
                                torchOn = it
                                onFlashlight(it)
                            }
                        )
                    }
                    Text("Media Volume: ${volume.toInt()}%", color = MoonNavySoft, fontSize = 12.sp)
                    Slider(
                        value = volume,
                        onValueChange = {
                            volume = it
                            onVolumeChange(it.toInt())
                        },
                        valueRange = 0f..100f
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = dialNumber,
                            onValueChange = { dialNumber = it },
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("Phone number") },
                            singleLine = true
                        )
                        Button(onClick = { onDial(dialNumber) }) { Text("Dialer") }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = alarmHour,
                            onValueChange = { alarmHour = it.filter(Char::isDigit).take(2) },
                            modifier = Modifier.weight(1f),
                            label = { Text("Hr") },
                            singleLine = true
                        )
                        OutlinedTextField(
                            value = alarmMinute,
                            onValueChange = { alarmMinute = it.filter(Char::isDigit).take(2) },
                            modifier = Modifier.weight(1f),
                            label = { Text("Min") },
                            singleLine = true
                        )
                        Button(onClick = { onSetAlarm(alarmHour.toIntOrNull() ?: 7, alarmMinute.toIntOrNull() ?: 0, "Moon Alarm") }) {
                            Text("Alarm")
                        }
                    }
                    OutlinedTextField(
                        value = waDraft,
                        onValueChange = { waDraft = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("WhatsApp draft (approval required)") }
                    )
                    OutlinedButton(onClick = { onWhatsAppDraft(waDraft) }, modifier = Modifier.fillMaxWidth()) {
                        Text("Approve & Open WhatsApp")
                    }
                }
            }

            item {
                GlassCard {
                    Text("Android Accessibility Control", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    StatusPillRow(
                        "MoonAccessibilityService",
                        status.accessibilityConnected,
                        "CONNECTED",
                        if (status.accessibilityEnabledInSettings) "BINDING..." else "DISABLED"
                    )
                    Button(
                        onClick = onOpenAccessibilitySettings,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = MoonLavender)
                    ) { Text("Open Android Accessibility Settings") }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { onAccessibilityAction("home", "") }) { Text("Home", fontSize = 12.sp) }
                        OutlinedButton(onClick = { onAccessibilityAction("back", "") }) { Text("Back", fontSize = 12.sp) }
                        OutlinedButton(onClick = { onAccessibilityAction("recents", "") }) { Text("Recents", fontSize = 12.sp) }
                        OutlinedButton(onClick = { onAccessibilityAction("notifications", "") }) { Text("Shade", fontSize = 12.sp) }
                        OutlinedButton(onClick = { onAccessibilityAction("scroll_down", "") }) { Text("Scroll ↓", fontSize = 12.sp) }
                        OutlinedButton(onClick = { onAccessibilityAction("scroll_up", "") }) { Text("Scroll ↑", fontSize = 12.sp) }
                        OutlinedButton(onClick = { onAccessibilityAction("read", "") }) { Text("Read Labels", fontSize = 12.sp) }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = tapTarget,
                            onValueChange = { tapTarget = it },
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("Exact text to click") },
                            singleLine = true
                        )
                        Button(onClick = { onAccessibilityAction("click", tapTarget) }) { Text("Click") }
                    }
                    if (screenLabels.isNotEmpty()) {
                        Text("Visible: ${screenLabels.joinToString(" · ")}", color = MoonNavySoft, fontSize = 11.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun HubTasksAndPrivacyScreen(
    status: NativeStatusSnapshot,
    taskLogs: List<TaskLogItem>,
    capturedNotifications: List<CapturedNotification>,
    onBack: () -> Unit,
    onToggleForegroundService: () -> Unit,
    onScheduleTask: (String, String, Long) -> Unit,
    onRefreshLogs: () -> Unit,
    onRequestPostPermission: () -> Unit,
    onSendTestNotification: () -> Unit,
    onOpenNotificationListenerSettings: () -> Unit,
    onOpenAccessibilitySettings: () -> Unit,
    onOpenAppNotificationSettings: () -> Unit,
    onClearCaptured: () -> Unit
) {
    var taskTitle by remember { mutableStateOf("Daily Briefing Check") }
    var taskDetail by remember { mutableStateOf("Run background check via Android WorkManager.") }
    val timeFmt = remember { SimpleDateFormat("HH:mm:ss", Locale.getDefault()) }

    Column(modifier = Modifier.fillMaxSize()) {
        OverlayHeader("Task Center & Privacy", onBack = onBack)
        LazyColumn(
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                GlassCard(strong = true) {
                    Text("Privacy & Permission Dashboard", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    StatusPillRow("Notifications (POST)", status.notificationPermission, "ALLOWED", "DENIED")
                    StatusPillRow("Notification Listener", status.notificationListenerConnected || status.notificationListenerEnabledInSettings, "ON", "OFF")
                    StatusPillRow("Accessibility Control", status.accessibilityConnected || status.accessibilityEnabledInSettings, "ON", "OFF")
                    StatusPillRow(
                        "Foreground Service",
                        status.foregroundRunning,
                        "ON · ${MoonForegroundService.formatUptime(status.foregroundUptimeSeconds)}",
                        "STOPPED"
                    )
                    Text("No hidden microphone recording, no silent screen capture, and no API keys stored in the APK.", color = MoonNavySoft, fontSize = 11.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { if (status.notificationPermission) onOpenAppNotificationSettings() else onRequestPostPermission() },
                            modifier = Modifier.weight(1f)
                        ) { Text(if (status.notificationPermission) "Alert Settings" else "Allow Alerts", fontSize = 12.sp) }
                        OutlinedButton(onClick = onOpenAccessibilitySettings, modifier = Modifier.weight(1f)) {
                            Text("Accessibility", fontSize = 12.sp)
                        }
                    }
                    Button(
                        onClick = onToggleForegroundService,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = if (status.foregroundRunning) MoonDanger else MoonBlue)
                    ) {
                        Text(if (status.foregroundRunning) "Stop Foreground Service" else "Start Foreground Service")
                    }
                }
            }

            item {
                GlassCard {
                    Text("Background Task Center (WorkManager)", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    OutlinedTextField(value = taskTitle, onValueChange = { taskTitle = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Task title") }, singleLine = true)
                    OutlinedTextField(value = taskDetail, onValueChange = { taskDetail = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Instruction") })
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { onScheduleTask(taskTitle, taskDetail, 0L) }, modifier = Modifier.weight(1f)) { Text("Run Now") }
                        OutlinedButton(onClick = { onScheduleTask(taskTitle, taskDetail, 10L) }, modifier = Modifier.weight(1f)) { Text("In 10 sec") }
                    }
                    OutlinedButton(onClick = onRefreshLogs, modifier = Modifier.fillMaxWidth()) {
                        Text("Refresh History (${taskLogs.size})")
                    }
                    taskLogs.take(5).forEach { log ->
                        Surface(
                            color = Color(0x99EEF5FF),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(log.title, color = MoonNavy, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                                    Text(log.status.uppercase(), color = if (log.status == "completed") MoonSuccess else MoonWarning, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                }
                                Text(log.result, color = MoonNavySoft, fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
            }

            item {
                GlassCard {
                    Text("Native Notifications Feed", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = onSendTestNotification,
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(containerColor = MoonPink)
                        ) { Text("Test Alert") }
                        OutlinedButton(onClick = onOpenNotificationListenerSettings, modifier = Modifier.weight(1f)) {
                            Text("Notif Access")
                        }
                    }
                    if (capturedNotifications.isEmpty()) {
                        Text("No notifications captured yet. Previews stay in memory on your phone only.", color = MoonMuted, fontSize = 11.sp)
                    } else {
                        Text(
                            "Clear feed (${capturedNotifications.size})",
                            color = MoonBlue,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.clickable { onClearCaptured() }
                        )
                        capturedNotifications.take(6).forEach { n ->
                            Surface(color = Color(0x99EEF5FF), shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(n.title, color = MoonNavy, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, modifier = Modifier.weight(1f))
                                        Text(timeFmt.format(Date(n.postedAt)), color = MoonMuted, fontSize = 10.sp)
                                    }
                                    if (n.text.isNotBlank()) {
                                        Text(n.text, color = MoonNavySoft, fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun HubOfflineToolsScreen(
    onBack: () -> Unit,
    onSaveQuickNote: (String) -> Unit
) {
    var inputA by remember { mutableStateOf("") }
    var inputB by remember { mutableStateOf("") }
    var op by remember { mutableStateOf("+") }
    var calcResult by remember { mutableStateOf("0") }
    var noteDraft by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize()) {
        OverlayHeader("Offline Tools", onBack = onBack)
        LazyColumn(
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                GlassCard(strong = true) {
                    Text("Quick Calculator (Offline)", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = inputA, onValueChange = { inputA = it }, modifier = Modifier.weight(1f), label = { Text("First") }, singleLine = true)
                        OutlinedTextField(value = inputB, onValueChange = { inputB = it }, modifier = Modifier.weight(1f), label = { Text("Second") }, singleLine = true)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("+", "-", "×", "÷").forEach { symbol ->
                            FilterChip(selected = op == symbol, onClick = { op = symbol }, label = { Text(symbol) })
                        }
                    }
                    Button(
                        onClick = {
                            val a = inputA.toDoubleOrNull()
                            val b = inputB.toDoubleOrNull()
                            calcResult = if (a == null || b == null) "Enter valid numbers" else evaluateSimpleCalc(a, b, op)
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Calculate") }
                    Text("Result: $calcResult", color = MoonNavy, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
                }
            }
            item {
                GlassCard {
                    Text("Offline Quick Note", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    OutlinedTextField(
                        value = noteDraft,
                        onValueChange = { noteDraft = it },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        placeholder = { Text("Write a note to save into Yaadein...") }
                    )
                    Button(
                        onClick = {
                            if (noteDraft.isNotBlank()) {
                                onSaveQuickNote(noteDraft.trim())
                                noteDraft = ""
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = MoonLavender)
                    ) { Text("Save Note Locally") }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HubSettingsScreen(
    settings: MoonSettings,
    installedSkillsCount: Int,
    connectionStatus: String,
    testingConnection: Boolean,
    onBack: () -> Unit,
    onSaveSettings: (MoonSettings) -> Unit,
    onTestConnection: (proxyUrl: String, apiKey: String, model: String) -> Unit,
    onOpenSkillsStore: () -> Unit,
    onOpenVoiceEngine: () -> Unit,
    onOpenPermissionsHub: () -> Unit
) {
    var nickname by remember(settings.nickname) { mutableStateOf(settings.nickname) }
    var proxyUrl by remember(settings.proxyUrl) { mutableStateOf(settings.proxyUrl) }
    var apiKey by remember(settings.geminiApiKey) { mutableStateOf(settings.geminiApiKey) }
    var apiKeyVisible by remember { mutableStateOf(false) }
    var model by remember(settings.geminiModel) { mutableStateOf(settings.geminiModel) }
    var mode by remember(settings.mode) { mutableStateOf(settings.mode) }
    var languageTag by remember(settings.languageTag) { mutableStateOf(settings.languageTag) }
    var memoryEnabled by remember(settings.memoryEnabled) { mutableStateOf(settings.memoryEnabled) }
    var autoSpeak by remember(settings.autoSpeak) { mutableStateOf(settings.autoSpeak) }

    fun currentDraft(): MoonSettings = settings.copy(
        nickname = nickname,
        proxyUrl = proxyUrl,
        geminiApiKey = apiKey,
        geminiModel = model,
        mode = mode,
        languageTag = languageTag,
        memoryEnabled = memoryEnabled,
        autoSpeak = autoSpeak
    )

    Column(modifier = Modifier.fillMaxSize()) {
        OverlayHeader("Settings", onBack = onBack)
        LazyColumn(
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                GlassCard(strong = true) {
                    Text("Gemini AI Connection", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)

                    OutlinedTextField(
                        value = apiKey,
                        onValueChange = { apiKey = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Gemini API Key (AI Studio)") },
                        placeholder = { Text("Paste your key here") },
                        singleLine = true,
                        visualTransformation = if (apiKeyVisible) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            TextButton(onClick = { apiKeyVisible = !apiKeyVisible }) {
                                Text(if (apiKeyVisible) "Hide" else "Show", fontSize = 11.sp, color = MoonBlue)
                            }
                        }
                    )
                    Text(
                        "Stored encrypted on-device with Android Keystore (AES-256-GCM). Never hardcoded in the APK.",
                        color = MoonMuted,
                        fontSize = 11.sp
                    )

                    Text("Gemini Model", color = MoonMuted, fontSize = 12.sp)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GeminiProxyClient.availableModels.forEach { m ->
                            FilterChip(
                                selected = model == m,
                                onClick = { model = m },
                                label = { Text(m, fontSize = 11.sp) }
                            )
                        }
                    }

                    OutlinedTextField(
                        value = proxyUrl,
                        onValueChange = { proxyUrl = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Backend Proxy URL (optional, overrides key)") },
                        placeholder = { Text("http://192.168.1.5:3000 or https://...") },
                        singleLine = true
                    )

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onSaveSettings(currentDraft()) },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Save Key & URL", fontSize = 12.sp)
                        }
                        if (apiKey.isNotBlank()) {
                            OutlinedButton(
                                onClick = {
                                    apiKey = ""
                                    onSaveSettings(currentDraft().copy(geminiApiKey = ""))
                                }
                            ) {
                                Text("Clear", fontSize = 12.sp, color = MoonDanger)
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { onTestConnection(proxyUrl, apiKey, model) },
                        enabled = !testingConnection,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (testingConnection) "Testing connection..." else "Test Connection")
                    }
                    if (connectionStatus.isNotBlank()) {
                        Text(
                            connectionStatus,
                            color = if (connectionStatus.startsWith("Connected")) MoonSuccess else MoonWarning,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }

            item {
                GlassCard {
                    Text("Profile & AI Personality", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    OutlinedTextField(
                        value = nickname,
                        onValueChange = { nickname = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Your nickname") },
                        singleLine = true
                    )
                    Text("Personality Mode", color = MoonMuted, fontSize = 12.sp)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        MoonMode.entries.forEach { m ->
                            FilterChip(selected = mode == m, onClick = { mode = m }, label = { Text(m.label) })
                        }
                    }
                    Text("Language", color = MoonMuted, fontSize = 12.sp)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("en-IN" to "English (IN)", "hi-IN" to "Hindi", "or-IN" to "Odia").forEach { (tag, label) ->
                            FilterChip(selected = languageTag == tag, onClick = { languageTag = tag }, label = { Text(label) })
                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Save Memories (Yaadein)", color = MoonNavy, fontSize = 13.sp)
                        Switch(checked = memoryEnabled, onCheckedChange = { memoryEnabled = it })
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Auto-speak replies", color = MoonNavy, fontSize = 13.sp)
                        Switch(checked = autoSpeak, onCheckedChange = { autoSpeak = it })
                    }
                    Button(
                        onClick = { onSaveSettings(currentDraft()) },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Save Settings") }
                }
            }

            item {
                GlassCard(onClick = onOpenVoiceEngine) {
                    Text("🎙  Voice Engine & Packs → (${settings.selectedVoiceTab})", color = MoonBlue, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("Choose real Android TTS voices, preview samples & switch Voice Packs.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }

            item {
                GlassCard(onClick = onOpenSkillsStore) {
                    Text("🧩  Skills Store → ($installedSkillsCount installed)", color = MoonBlue, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("Browse, install, auto-update, and preview Hinglish AI playbooks.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }

            item {
                GlassCard(onClick = onOpenPermissionsHub) {
                    Text("Permissions & Privacy Dashboard →", color = MoonBlue, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("Manage Notification Access, Accessibility Control & Foreground Service.", color = MoonNavySoft, fontSize = 12.sp)
                }
            }

            item {
                GlassCard {
                    Text("About YOUR MOON AI", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("Version 1.3.0 · Neumorphic Voice Engine & Packs + MOON Skills Store + Maya-style glass UI + Keystore-encrypted Gemini API key.", color = MoonNavySoft, fontSize = 11.sp)
                }
            }
        }
    }
}
