package com.yourmoon.ai.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yourmoon.ai.data.MemoryItem
import com.yourmoon.ai.data.MoonMode
import com.yourmoon.ai.data.MoonSettings
import com.yourmoon.ai.ui.theme.MoonBlue
import com.yourmoon.ai.ui.theme.MoonDanger
import com.yourmoon.ai.ui.theme.MoonGlassBorder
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

data class ChatBubble(
    val id: String,
    val fromUser: Boolean,
    val text: String,
    val tag: String = ""
)

data class NativeStatusSnapshot(
    val notificationPermission: Boolean,
    val notificationListenerConnected: Boolean,
    val notificationListenerEnabledInSettings: Boolean,
    val accessibilityConnected: Boolean,
    val accessibilityEnabledInSettings: Boolean,
    val foregroundRunning: Boolean,
    val foregroundUptimeSeconds: Long,
    val lastActivePackage: String
)

data class ScannedAttachment(
    val name: String,
    val mimeType: String,
    val uriString: String
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MayaHomeScreen(
    settings: MoonSettings,
    status: NativeStatusSnapshot,
    orbState: MoonOrbState,
    memoryCount: Int,
    taskCount: Int,
    notificationCount: Int,
    onOpenMenu: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenSettings: () -> Unit,
    onOrbClick: () -> Unit,
    onQuickGaane: () -> Unit,
    onQuickPadhai: () -> Unit,
    onQuickJournalSave: (String) -> Unit,
    onOpenWeather: () -> Unit,
    onOpenCalendar: () -> Unit,
    onMoodSelect: (String) -> Unit,
    onOpenTasks: () -> Unit,
    onAttachDocument: () -> Unit,
    onSendPrompt: (String) -> Unit
) {
    var draft by remember { mutableStateOf("") }
    var showJournalDialog by remember { mutableStateOf(false) }
    var journalText by remember { mutableStateOf("") }
    var showMoodDialog by remember { mutableStateOf(false) }

    val dateStr = remember { SimpleDateFormat("dd MMM", Locale.getDefault()).format(Date()) }
    val dayStr = remember { SimpleDateFormat("EEEE", Locale.getDefault()).format(Date()) }
    val activeServiceCount = listOf(
        status.foregroundRunning,
        status.notificationPermission,
        status.notificationListenerConnected || status.notificationListenerEnabledInSettings,
        status.accessibilityConnected || status.accessibilityEnabledInSettings
    ).count { it }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // A. Top Header: Circular menu, YOUR MOON AI logo, Notification bell
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                CircularGlassButton(onClick = onOpenMenu) {
                    Icon(Icons.Default.Menu, contentDescription = "Menu", tint = MoonNavy)
                }

                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = "YOUR MOON AI",
                        color = MoonNavy,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 0.8.sp
                    )
                    Text(
                        text = "${settings.mode.label} · ${settings.mode.subtitle}",
                        color = MoonMuted,
                        fontSize = 10.sp
                    )
                }

                CircularGlassButton(
                    onClick = onOpenNotifications,
                    badgeDot = notificationCount > 0 || status.foregroundRunning
                ) {
                    Icon(Icons.Default.Notifications, contentDescription = "Notifications", tint = MoonNavy)
                }
            }
        }

        // B. Honest Mode / Usage Banner (NO fake subscription limits)
        item {
            GlassCard(
                cornerRadius = 18.dp,
                padding = 12.dp,
                onClick = onOpenSettings
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        val bannerTitle = when {
                            settings.proxyUrl.isNotBlank() -> "Backend Proxy Connected"
                            settings.geminiApiKey.isNotBlank() -> "Gemini API Key Active"
                            else -> "Free · Local On-Device Mode"
                        }
                        Text(
                            text = bannerTitle,
                            color = MoonNavy,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (settings.hasAiBackend) {
                                "Model: ${settings.geminiModel} · Chats today: ${settings.messagesToday}"
                            } else {
                                "Chats today: ${settings.messagesToday} · Tap to add Gemini API key"
                            },
                            color = MoonNavySoft,
                            fontSize = 11.sp
                        )
                    }
                    Surface(
                        color = if (settings.hasAiBackend) MoonSuccess.copy(alpha = 0.16f) else MoonBlue.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text(
                            text = when {
                                settings.proxyUrl.isNotBlank() -> "PROXY"
                                settings.geminiApiKey.isNotBlank() -> "API KEY"
                                else -> "LOCAL"
                            },
                            color = if (settings.hasAiBackend) MoonSuccess else MoonBlue,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }
                }
            }
        }

        // C. Dynamic Greeting Section
        item {
            Column(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = greetingForCurrentTime(settings.nickname),
                    color = MoonNavy,
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Friendly, caring & supportive companion — always ready to help.",
                    color = MoonNavySoft,
                    fontSize = 12.sp
                )
            }
        }

        // D. Energy / Activity Card (Real local stats only — no fake battery/energy %)
        item {
            GlassCard(cornerRadius = 20.dp, padding = 13.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Daily Activity", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        Text("Real on-device usage metrics", color = MoonMuted, fontSize = 10.sp)
                    }
                    Surface(
                        color = MoonPink.copy(alpha = 0.12f),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text(
                            text = "$activeServiceCount/4 Services ON",
                            color = MoonPink,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    ActivityStatChip("Chats Today", settings.messagesToday.toString(), Modifier.weight(1f))
                    Spacer(modifier = Modifier.width(8.dp))
                    ActivityStatChip("Memories", memoryCount.toString(), Modifier.weight(1f))
                    Spacer(modifier = Modifier.width(8.dp))
                    ActivityStatChip("Tasks", taskCount.toString(), Modifier.weight(1f))
                }
            }
        }

        // E. Central Animated Glowing Moon AI Neural-Network Orb
        item {
            Box(
                modifier = Modifier.fillMaxWidth(),
                contentAlignment = Alignment.Center
            ) {
                MoonAiOrb(
                    state = orbState,
                    size = 208.dp,
                    onClick = onOrbClick
                )
            }
        }

        // F. Quick Action Buttons: Gaane, Padhai, Journal
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                QuickActionPill("🎵", "Gaane", MoonPink, Modifier.weight(1f), onClick = onQuickGaane)
                QuickActionPill("📚", "Padhai", MoonBlue, Modifier.weight(1f), onClick = onQuickPadhai)
                QuickActionPill("📔", "Journal", MoonLavender, Modifier.weight(1f), onClick = { showJournalDialog = true })
            }
        }

        // G. Information Cards 2x2 Grid: Mausam, Aaj, Mood, Daily Tasks
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    InfoGlassTile(
                        title = "Mausam",
                        value = "Live Search",
                        subtitle = "Tap for weather",
                        accent = MoonBlue,
                        modifier = Modifier.weight(1f),
                        onClick = onOpenWeather
                    )
                    InfoGlassTile(
                        title = "Aaj",
                        value = dateStr,
                        subtitle = dayStr,
                        accent = MoonLavender,
                        modifier = Modifier.weight(1f),
                        onClick = onOpenCalendar
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    InfoGlassTile(
                        title = "Mood",
                        value = settings.currentMood,
                        subtitle = "Tap to update",
                        accent = MoonPink,
                        modifier = Modifier.weight(1f),
                        onClick = { showMoodDialog = true }
                    )
                    InfoGlassTile(
                        title = "Daily Tasks",
                        value = "$taskCount logged",
                        subtitle = if (status.foregroundRunning) "Service ON" else "Tap to manage",
                        accent = MoonSuccess,
                        modifier = Modifier.weight(1f),
                        onClick = onOpenTasks
                    )
                }
            }
        }

        // H. AI Message Input with Attachment, Voice & Send
        item {
            GlassCard(cornerRadius = 26.dp, strong = true, padding = 8.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    TextButton(
                        onClick = onAttachDocument,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text("📎", fontSize = 18.sp)
                    }
                    OutlinedTextField(
                        value = draft,
                        onValueChange = { draft = it },
                        modifier = Modifier.weight(1f),
                        placeholder = { Text("Ask Moon anything...", fontSize = 13.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(18.dp)
                    )
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(listOf(MoonBlue, MoonPink)))
                            .clickable {
                                if (draft.isNotBlank()) {
                                    onSendPrompt(draft)
                                    draft = ""
                                } else {
                                    onOrbClick()
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        if (draft.isNotBlank()) {
                            Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send", tint = Color.White, modifier = Modifier.size(18.dp))
                        } else {
                            Text("🎙", fontSize = 16.sp)
                        }
                    }
                }
            }
        }
    }

    if (showJournalDialog) {
        AlertDialog(
            onDismissRequest = { showJournalDialog = false },
            title = { Text("Quick Journal Entry", color = MoonNavy, fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = journalText,
                    onValueChange = { journalText = it },
                    placeholder = { Text("Aaj kaisa raha? Write a short note...") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (journalText.isNotBlank()) {
                            onQuickJournalSave(journalText.trim())
                            journalText = ""
                        }
                        showJournalDialog = false
                    }
                ) {
                    Text("Save to Yaadein")
                }
            },
            dismissButton = {
                TextButton(onClick = { showJournalDialog = false }) { Text("Cancel") }
            }
        )
    }

    if (showMoodDialog) {
        val moods = listOf("Happy", "Calm", "Focused", "Tired", "Stressed", "Motivated")
        AlertDialog(
            onDismissRequest = { showMoodDialog = false },
            title = { Text("How are you feeling?", color = MoonNavy, fontWeight = FontWeight.Bold) },
            text = {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    moods.forEach { mood ->
                        FilterChip(
                            selected = settings.currentMood == mood,
                            onClick = {
                                onMoodSelect(mood)
                                showMoodDialog = false
                            },
                            label = { Text(mood) }
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showMoodDialog = false }) { Text("Close") }
            }
        )
    }
}

@Composable
private fun ActivityStatChip(label: String, value: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        color = Color(0x99EEF5FF),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, Color.White)
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(value, color = MoonNavy, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
            Text(label, color = MoonMuted, fontSize = 10.sp)
        }
    }
}

@Composable
private fun QuickActionPill(
    emoji: String,
    label: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        modifier = modifier
            .shadow(6.dp, RoundedCornerShape(18.dp), ambientColor = accent.copy(alpha = 0.2f))
            .clickable(onClick = onClick),
        color = MoonGlassStrong,
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.28f))
    ) {
        Column(
            modifier = Modifier.padding(vertical = 12.dp, horizontal = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(emoji, fontSize = 20.sp)
            Text(label, color = MoonNavy, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
        }
    }
}

@Composable
private fun InfoGlassTile(
    title: String,
    value: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    GlassCard(
        modifier = modifier,
        cornerRadius = 20.dp,
        padding = 13.dp,
        onClick = onClick
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(title, color = MoonMuted, fontSize = 11.sp, fontWeight = FontWeight.Medium)
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .background(accent, CircleShape)
            )
        }
        Text(value, color = MoonNavy, fontSize = 16.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(subtitle, color = MoonNavySoft, fontSize = 10.sp)
    }
}

@Composable
fun ScanScreen(
    selectedAttachment: ScannedAttachment?,
    onPickDocument: () -> Unit,
    onOpenCamera: () -> Unit,
    onReadScreenViaAccessibility: () -> Unit,
    screenLabels: List<String>
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            GlassCard(strong = true) {
                Text("Scan & Screen Vision", color = MoonNavy, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text(
                    "Pick a document/photo explicitly, open the camera, or read visible window text via authorized AccessibilityService. No hidden screen recording ever happens.",
                    color = MoonNavySoft,
                    fontSize = 12.sp
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = onPickDocument,
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(containerColor = MoonBlue)
                    ) {
                        Text("Pick File / Photo")
                    }
                    OutlinedButton(onClick = onOpenCamera, modifier = Modifier.weight(1f)) {
                        Text("Open Camera")
                    }
                }
            }
        }

        if (selectedAttachment != null) {
            item {
                GlassCard {
                    Text("Selected File", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Name: ${selectedAttachment.name}", color = MoonNavy, fontSize = 13.sp)
                    Text("Type: ${selectedAttachment.mimeType}", color = MoonNavySoft, fontSize = 12.sp)
                    Text(
                        "Honest note: On-device OCR/vision inference is not bundled inside this 1.1 MB APK yet (scheduled for Stage 5 with secure Gemini Vision backend endpoint).",
                        color = MoonWarning,
                        fontSize = 11.sp
                    )
                }
            }
        }

        item {
            GlassCard {
                Text("Authorized UI Text Reader", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text("Reads visible labels from the active window only when you tap below (requires Accessibility enabled).", color = MoonNavySoft, fontSize = 12.sp)
                Button(
                    onClick = onReadScreenViaAccessibility,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = MoonLavender)
                ) {
                    Text("Read Visible Screen Labels")
                }
                if (screenLabels.isNotEmpty()) {
                    Surface(
                        color = Color(0x99EEF5FF),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = screenLabels.joinToString(" · "),
                            color = MoonNavy,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun VoiceScreen(
    settings: MoonSettings,
    orbState: MoonOrbState,
    lastReply: String,
    isListening: Boolean,
    isSpeaking: Boolean,
    onToggleListening: () -> Unit,
    onStopSpeaking: () -> Unit,
    onReplayLast: () -> Unit,
    onOpenVoiceEngine: () -> Unit,
    onUpdateSettings: (MoonSettings) -> Unit
) {
    var rate by remember(settings.ttsRate) { mutableFloatStateOf(settings.ttsRate) }
    var pitch by remember(settings.ttsPitch) { mutableFloatStateOf(settings.ttsPitch) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        item {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Voice Assistant", color = MoonNavy, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text("Uses installed Android SpeechRecognizer & TTS engines", color = MoonNavySoft, fontSize = 12.sp)
            }
        }

        item {
            MoonAiOrb(
                state = orbState,
                size = 240.dp,
                onClick = {
                    if (isSpeaking) onStopSpeaking() else onToggleListening()
                }
            )
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = onToggleListening,
                    colors = ButtonDefaults.buttonColors(containerColor = if (isListening) MoonDanger else MoonBlue)
                ) {
                    Text(if (isListening) "Stop Mic" else "Speak to Moon")
                }
                OutlinedButton(onClick = { if (isSpeaking) onStopSpeaking() else onReplayLast() }) {
                    Text(if (isSpeaking) "Stop Voice" else "Replay Reply")
                }
            }
        }

        item {
            GlassCard(strong = true, onClick = onOpenVoiceEngine) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Voice Engine & Packs →", color = MoonBlue, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text(
                            text = "Tab: ${settings.selectedVoiceTab} · ${if (settings.selectedVoiceId.isNotBlank()) settings.selectedVoiceId else "Default Android voice"}",
                            color = MoonNavySoft,
                            fontSize = 11.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }

        if (lastReply.isNotBlank()) {
            item {
                GlassCard {
                    Text("Latest Reply", color = MoonMuted, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    Text(lastReply, color = MoonNavy, fontSize = 14.sp)
                }
            }
        }

        item {
            GlassCard {
                Text("Voice Language", color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("en-IN" to "English (IN)", "hi-IN" to "Hindi", "or-IN" to "Odia").forEach { (tag, label) ->
                        FilterChip(
                            selected = settings.languageTag == tag,
                            onClick = { onUpdateSettings(settings.copy(languageTag = tag)) },
                            label = { Text(label) }
                        )
                    }
                }
                Text("Speed: ${"%.2f".format(rate)}x", color = MoonNavySoft, fontSize = 12.sp)
                Slider(
                    value = rate,
                    onValueChange = { rate = it },
                    onValueChangeFinished = { onUpdateSettings(settings.copy(ttsRate = rate)) },
                    valueRange = 0.7f..1.5f
                )
                Text("Pitch: ${"%.2f".format(pitch)}", color = MoonNavySoft, fontSize = 12.sp)
                Slider(
                    value = pitch,
                    onValueChange = { pitch = it },
                    onValueChangeFinished = { onUpdateSettings(settings.copy(ttsPitch = pitch)) },
                    valueRange = 0.7f..1.5f
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Auto-speak replies", color = MoonNavy, fontSize = 13.sp)
                    Switch(
                        checked = settings.autoSpeak,
                        onCheckedChange = { onUpdateSettings(settings.copy(autoSpeak = it)) }
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MemoriesScreen(
    memoryEnabled: Boolean,
    memories: List<MemoryItem>,
    onToggleMemory: (Boolean) -> Unit,
    onAddMemory: (String, String) -> Unit,
    onEditMemory: (Long, String, String) -> Unit,
    onDeleteMemory: (Long) -> Unit,
    onClearAll: () -> Unit
) {
    var filter by remember { mutableStateOf("All") }
    var newCategory by remember { mutableStateOf("Note") }
    var newText by remember { mutableStateOf("") }
    var editingItem by remember { mutableStateOf<MemoryItem?>(null) }
    var editDraft by remember { mutableStateOf("") }

    val filtered = remember(memories, filter) {
        if (filter == "All") memories else memories.filter { it.category.equals(filter, ignoreCase = true) }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            GlassCard(strong = true) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Yaadein (Smart Memory)", color = MoonNavy, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                        Text("Only user-approved notes & journal entries stored locally in SQLite.", color = MoonNavySoft, fontSize = 11.sp)
                    }
                    Switch(checked = memoryEnabled, onCheckedChange = onToggleMemory)
                }

                if (!memoryEnabled) {
                    Text("Memory saving is currently paused.", color = MoonWarning, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                } else {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Note", "Journal", "Study").forEach { cat ->
                            FilterChip(
                                selected = newCategory == cat,
                                onClick = { newCategory = cat },
                                label = { Text(cat) }
                            )
                        }
                    }
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = newText,
                            onValueChange = { newText = it },
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("Add a memory or journal line...") },
                            singleLine = true
                        )
                        IconButton(
                            onClick = {
                                if (newText.isNotBlank()) {
                                    onAddMemory(newCategory, newText.trim())
                                    newText = ""
                                }
                            },
                            modifier = Modifier.size(44.dp).clip(CircleShape).background(MoonBlue)
                        ) {
                            Icon(Icons.Default.Add, contentDescription = "Add", tint = Color.White)
                        }
                    }
                }
            }
        }

        item {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("All", "Note", "Journal", "Study").forEach { cat ->
                    FilterChip(
                        selected = filter == cat,
                        onClick = { filter = cat },
                        label = { Text(cat) }
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                GlassCard {
                    Text("No saved items yet. Add a note, study tip, or journal entry above.", color = MoonMuted, fontSize = 13.sp)
                }
            }
        } else {
            items(filtered, key = { it.id }) { item ->
                GlassCard(padding = 12.dp) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(item.category.uppercase(), color = MoonBlue, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                            Text(item.content, color = MoonNavy, fontSize = 13.sp)
                        }
                        IconButton(
                            onClick = {
                                editingItem = item
                                editDraft = item.content
                            },
                            modifier = Modifier.size(34.dp)
                        ) {
                            Icon(Icons.Default.Edit, contentDescription = "Edit", tint = MoonNavySoft, modifier = Modifier.size(18.dp))
                        }
                        IconButton(
                            onClick = { onDeleteMemory(item.id) },
                            modifier = Modifier.size(34.dp)
                        ) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete", tint = MoonDanger, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }

        if (memories.isNotEmpty()) {
            item {
                OutlinedButton(onClick = onClearAll, modifier = Modifier.fillMaxWidth()) {
                    Text("Clear All Memories", color = MoonDanger)
                }
            }
        }
    }

    val target = editingItem
    if (target != null) {
        AlertDialog(
            onDismissRequest = { editingItem = null },
            title = { Text("Edit ${target.category}", color = MoonNavy, fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = editDraft,
                    onValueChange = { editDraft = it },
                    modifier = Modifier.fillMaxWidth(),
                    minLines = 2
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (editDraft.isNotBlank()) {
                            onEditMemory(target.id, target.category, editDraft.trim())
                        }
                        editingItem = null
                    }
                ) { Text("Update") }
            },
            dismissButton = {
                TextButton(onClick = { editingItem = null }) { Text("Cancel") }
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MoonChatScreen(
    settings: MoonSettings,
    messages: List<ChatBubble>,
    isSending: Boolean,
    isListening: Boolean,
    activeSkillLabel: String,
    onClearActiveSkill: () -> Unit,
    onModeChange: (MoonMode) -> Unit,
    onSend: (String) -> Unit,
    onToggleVoice: () -> Unit,
    onSpeakText: (String) -> Unit,
    onOpenSettings: () -> Unit
) {
    var draft by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text("Moon Chat", color = MoonNavy, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            IconButton(onClick = onOpenSettings) {
                Icon(Icons.Default.Settings, contentDescription = "Settings", tint = MoonNavy)
            }
        }

        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MoonMode.entries.forEach { mode ->
                FilterChip(
                    selected = settings.mode == mode,
                    onClick = { onModeChange(mode) },
                    label = { Text(mode.label, fontSize = 12.sp) }
                )
            }
            if (activeSkillLabel.isNotBlank()) {
                FilterChip(
                    selected = true,
                    onClick = onClearActiveSkill,
                    label = { Text("Skill: $activeSkillLabel ✕", fontSize = 11.sp) }
                )
            }
        }

        LazyColumn(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(messages, key = { it.id }) { msg ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = if (msg.fromUser) Arrangement.End else Arrangement.Start
                ) {
                    Surface(
                        color = if (msg.fromUser) Color(0xFFDCEBFF) else MoonGlassStrong,
                        shape = RoundedCornerShape(18.dp),
                        border = BorderStroke(1.dp, if (msg.fromUser) MoonBlue.copy(alpha = 0.35f) else MoonGlassBorder),
                        modifier = Modifier.fillMaxWidth(0.86f)
                    ) {
                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            if (msg.tag.isNotBlank()) {
                                Text(msg.tag, color = MoonPink, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                            }
                            Text(msg.text, color = MoonNavy, fontSize = 14.sp)
                            if (!msg.fromUser) {
                                Text(
                                    text = "Speak aloud",
                                    color = MoonBlue,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.clickable { onSpeakText(msg.text) }
                                )
                            }
                        }
                    }
                }
            }
            if (isSending) {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = MoonPink)
                        Text("Moon is thinking...", color = MoonNavySoft, fontSize = 12.sp)
                    }
                }
            }
        }

        GlassCard(cornerRadius = 24.dp, strong = true, padding = 8.dp) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(if (isListening) MoonDanger else Color(0xFFE8F0FF))
                        .clickable { onToggleVoice() },
                    contentAlignment = Alignment.Center
                ) {
                    Text(if (isListening) "■" else "🎙", fontSize = 16.sp)
                }
                OutlinedTextField(
                    value = draft,
                    onValueChange = { draft = it },
                    modifier = Modifier.weight(1f),
                    placeholder = { Text("Write a command or message...") },
                    singleLine = true,
                    shape = RoundedCornerShape(18.dp)
                )
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(Brush.linearGradient(listOf(MoonBlue, MoonPink)))
                        .clickable {
                            if (draft.isNotBlank()) {
                                onSend(draft)
                                draft = ""
                            }
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send", tint = Color.White, modifier = Modifier.size(18.dp))
                }
            }
        }
    }
}
