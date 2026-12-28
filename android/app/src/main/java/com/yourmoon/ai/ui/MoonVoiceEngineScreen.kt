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
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yourmoon.ai.ui.theme.MoonBlue
import com.yourmoon.ai.ui.theme.MoonMuted
import com.yourmoon.ai.ui.theme.MoonNavy
import com.yourmoon.ai.ui.theme.MoonNavySoft
import com.yourmoon.ai.ui.theme.MoonSuccess
import com.yourmoon.ai.ui.theme.MoonWarning
import com.yourmoon.ai.voice.AndroidVoiceInfo
import com.yourmoon.ai.voice.MoonVoiceCatalog
import com.yourmoon.ai.voice.VoicePackPreset
import com.yourmoon.ai.voice.VoiceProfileTab

private val VenomMint = Color(0xFF10B981)
private val VenomSoftBg = Color(0xFFE3FBF1)
private val VoiceBlueSoftBg = Color(0xFFDCEEFF)
private val VoiceSegmentBg = Color(0xFFE4EEFC)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HubVoiceEngineScreen(
    selectedTabId: String,
    selectedPackId: String,
    selectedVoiceId: String,
    activePreviewVoiceId: String?,
    availableVoices: List<AndroidVoiceInfo>,
    activeEngineName: String,
    ttsReady: Boolean,
    fallbackNotice: String,
    onBack: () -> Unit,
    onOpenNotifications: () -> Unit,
    onSelectTab: (VoiceProfileTab) -> Unit,
    onSelectPack: (VoicePackPreset) -> Unit,
    onSelectVoice: (AndroidVoiceInfo) -> Unit,
    onPreviewVoice: (AndroidVoiceInfo, VoiceProfileTab) -> Unit,
    onRefreshVoices: () -> Unit,
    onOpenTtsSettings: () -> Unit
) {
    val activeTab = MoonVoiceCatalog.tabForId(selectedTabId)
    val accentColor = if (activeTab.isGreenAccent) VenomMint else MoonBlue
    val accentBg = if (activeTab.isGreenAccent) VenomSoftBg else VoiceBlueSoftBg

    var localeFilter by remember { mutableStateOf("All") }

    val filteredVoices = remember(availableVoices, localeFilter) {
        when (localeFilter) {
            "Hindi" -> availableVoices.filter { it.localeTag.startsWith("hi", ignoreCase = true) }
            "English" -> availableVoices.filter { it.localeTag.startsWith("en", ignoreCase = true) }
            "Odia" -> availableVoices.filter { it.localeTag.startsWith("or", ignoreCase = true) }
            else -> availableVoices
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Neumorphic header matching reference screenshots (←  Voice engine  🔔)
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                CircularGlassButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = MoonNavy, modifier = Modifier.size(20.dp))
                }
                Text(
                    text = "Voice engine",
                    color = MoonNavy,
                    fontSize = 21.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
            CircularGlassButton(onClick = onOpenNotifications) {
                Icon(Icons.Default.Notifications, contentDescription = "Notifications", tint = MoonNavy, modifier = Modifier.size(20.dp))
            }
        }

        // Main elevated white Neumorphic container
        Surface(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 4.dp)
                .shadow(
                    elevation = 14.dp,
                    shape = RoundedCornerShape(28.dp),
                    ambientColor = MoonBlue.copy(alpha = 0.2f),
                    spotColor = MoonBlue.copy(alpha = 0.22f)
                ),
            shape = RoundedCornerShape(28.dp),
            color = Color(0xF5F6FAFF),
            border = BorderStroke(1.dp, Color.White)
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Segmented 4-tab switcher: Maya | Friday | Venom | Jarvis
                item {
                    Surface(
                        color = VoiceSegmentBg,
                        shape = RoundedCornerShape(18.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(4.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            MoonVoiceCatalog.tabs.forEach { tab ->
                                val isSelected = tab.id == activeTab.id
                                val pillBg = when {
                                    isSelected && tab.isGreenAccent -> VenomSoftBg
                                    isSelected -> Color(0xFFCFE4FF)
                                    else -> Color.Transparent
                                }
                                val pillText = when {
                                    isSelected && tab.isGreenAccent -> VenomMint
                                    isSelected -> MoonBlue
                                    else -> MoonNavySoft
                                }
                                Surface(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .clickable { onSelectTab(tab) },
                                    color = pillBg,
                                    shape = RoundedCornerShape(14.dp)
                                ) {
                                    Box(
                                        modifier = Modifier.padding(vertical = 10.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = tab.label,
                                            color = pillText,
                                            fontSize = 13.sp,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.SemiBold,
                                            maxLines = 1
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Voice Packs Section (Maya Swift, Maya Soul, Maya Mind, Advanced Agentic)
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Voice Packs",
                            color = MoonNavy,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 2.dp)
                        )
                        val rows = MoonVoiceCatalog.voicePacks.chunked(2)
                        rows.forEach { pair ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                pair.forEach { pack ->
                                    val selected = pack.id == selectedPackId
                                    Surface(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clickable { onSelectPack(pack) },
                                        shape = RoundedCornerShape(16.dp),
                                        color = if (selected) accentBg else Color.White,
                                        border = BorderStroke(
                                            width = if (selected) 1.5.dp else 1.dp,
                                            color = if (selected) accentColor else Color(0xFFD5E3F8)
                                        )
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(28.dp)
                                                    .clip(RoundedCornerShape(9.dp))
                                                    .background(
                                                        if (selected) accentColor.copy(alpha = 0.2f)
                                                        else Color(0xFFEAF2FF)
                                                    ),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Default.Star,
                                                    contentDescription = null,
                                                    tint = if (selected) accentColor else MoonBlue,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                            }
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = pack.title,
                                                    color = MoonNavy,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Text(
                                                    text = pack.subtitle,
                                                    color = MoonMuted,
                                                    fontSize = 9.sp,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                            if (selected) {
                                                Icon(
                                                    imageVector = Icons.Default.Check,
                                                    contentDescription = "Selected",
                                                    tint = accentColor,
                                                    modifier = Modifier.size(15.dp)
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Filter chips + Refresh + Android TTS Settings shortcut
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            listOf("All", "Hindi", "English", "Odia").forEach { f ->
                                FilterChip(
                                    selected = localeFilter == f,
                                    onClick = { localeFilter = f },
                                    label = { Text(f, fontSize = 11.sp) }
                                )
                            }
                        }
                        TextButton(
                            onClick = onRefreshVoices,
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = MoonBlue, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(3.dp))
                            Text("Reload", fontSize = 11.sp, color = MoonBlue)
                        }
                    }
                }

                // Scrollable Real Android TTS Voice Rows
                if (!ttsReady) {
                    item {
                        Surface(
                            color = Color.White,
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, Color(0xFFD5E3F8)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "Initializing Android Text-to-Speech engine...",
                                color = MoonNavySoft,
                                fontSize = 13.sp,
                                modifier = Modifier.padding(14.dp)
                            )
                        }
                    }
                } else if (filteredVoices.isEmpty()) {
                    item {
                        Surface(
                            color = Color.White,
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, Color(0xFFD5E3F8)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = if (localeFilter == "All") {
                                        "No installed Android TTS voices were returned by $activeEngineName."
                                    } else {
                                        "No $localeFilter voices found on this device. Install more voices in Android TTS Settings."
                                    },
                                    color = MoonNavySoft,
                                    fontSize = 12.sp
                                )
                                OutlinedButton(onClick = onOpenTtsSettings) {
                                    Text("Open Android TTS Settings", fontSize = 12.sp)
                                }
                            }
                        }
                    }
                } else {
                    items(filteredVoices, key = { it.id }) { voice ->
                        val isSelected = selectedVoiceId == voice.id
                        val isPreviewing = activePreviewVoiceId == voice.id
                        val borderColor = if (isSelected) accentColor else Color(0xFFD5E3F8)
                        val rowBg = if (isSelected) accentBg.copy(alpha = 0.55f) else Color.White

                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onSelectVoice(voice) },
                            shape = RoundedCornerShape(16.dp),
                            color = rowBg,
                            border = BorderStroke(if (isSelected) 1.5.dp else 1.dp, borderColor)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text(
                                        text = voice.displayTitle,
                                        color = MoonNavy,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${voice.id} · ${voice.localeLabel}",
                                        color = MoonMuted,
                                        fontSize = 11.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }

                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    // Circular Play / Stop Preview Button
                                    Box(
                                        modifier = Modifier
                                            .size(34.dp)
                                            .clip(CircleShape)
                                            .background(if (isPreviewing) accentColor else accentBg)
                                            .clickable { onPreviewVoice(voice, activeTab) },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = if (isPreviewing) Icons.Default.Close else Icons.Default.PlayArrow,
                                            contentDescription = if (isPreviewing) "Stop preview" else "Play preview",
                                            tint = if (isPreviewing) Color.White else accentColor,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }

                                    // Selected checkmark badge
                                    if (isSelected) {
                                        Box(
                                            modifier = Modifier
                                                .size(22.dp)
                                                .clip(CircleShape)
                                                .background(accentColor),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Check,
                                                contentDescription = "Selected voice",
                                                tint = Color.White,
                                                modifier = Modifier.size(14.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Install more voices button at bottom of list
                item {
                    OutlinedButton(
                        onClick = onOpenTtsSettings,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Download More Voices (Android TTS Settings)", fontSize = 12.sp)
                    }
                }
            }
        }

        // Bottom glowing-dot footer card (matching reference screenshot 3)
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp)
                .shadow(8.dp, RoundedCornerShape(20.dp), ambientColor = accentColor.copy(alpha = 0.16f)),
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, Color.White)
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(11.dp)
                        .clip(CircleShape)
                        .background(if (fallbackNotice.isNotBlank()) MoonWarning else if (activeTab.isGreenAccent) MoonSuccess else MoonBlue)
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (fallbackNotice.isNotBlank()) fallbackNotice else activeTab.footerNote,
                        color = MoonNavy,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        lineHeight = 15.sp
                    )
                    Text(
                        text = "Engine: $activeEngineName · ${availableVoices.size} real voice(s) loaded",
                        color = MoonMuted,
                        fontSize = 10.sp
                    )
                }
            }
        }
    }
}
