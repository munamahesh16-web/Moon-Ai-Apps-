package com.yourmoon.ai.ui

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yourmoon.ai.data.InstalledSkillItem
import com.yourmoon.ai.data.MoonSettings
import com.yourmoon.ai.data.SkillCatalogEntry
import com.yourmoon.ai.ui.theme.MoonBlue
import com.yourmoon.ai.ui.theme.MoonDanger
import com.yourmoon.ai.ui.theme.MoonLavender
import com.yourmoon.ai.ui.theme.MoonMuted
import com.yourmoon.ai.ui.theme.MoonNavy
import com.yourmoon.ai.ui.theme.MoonNavySoft
import com.yourmoon.ai.ui.theme.MoonPink
import com.yourmoon.ai.ui.theme.MoonSuccess
import com.yourmoon.ai.ui.theme.MoonWarning

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HubSkillsStoreScreen(
    catalogUrl: String,
    catalogSourceLabel: String,
    lastUpdatedSummary: String,
    isLoading: Boolean,
    catalogEntries: List<SkillCatalogEntry>,
    installedSkills: List<InstalledSkillItem>,
    previewTitle: String,
    previewMarkdown: String?,
    busySkillName: String?,
    onBack: () -> Unit,
    onRefresh: (url: String) -> Unit,
    onSaveCatalogUrl: (url: String) -> Unit,
    onInstall: (SkillCatalogEntry) -> Unit,
    onUninstall: (String) -> Unit,
    onToggleEnabled: (String, Boolean) -> Unit,
    onPreview: (SkillCatalogEntry, InstalledSkillItem?) -> Unit,
    onDismissPreview: () -> Unit,
    onUseInChat: (InstalledSkillItem) -> Unit
) {
    var selectedFilter by remember { mutableStateOf("All") }
    var showUrlConfig by remember { mutableStateOf(false) }
    var urlDraft by remember(catalogUrl) { mutableStateOf(catalogUrl) }

    val installedByName = remember(installedSkills) { installedSkills.associateBy { it.name } }
    val enabledCount = remember(installedSkills) { installedSkills.count { it.enabled } }

    val categories = remember(catalogEntries) {
        val dynamic = catalogEntries.map { it.category }.distinct()
        listOf("All", "Installed") + dynamic
    }

    val visibleEntries = remember(catalogEntries, installedByName, selectedFilter) {
        when (selectedFilter) {
            "All" -> catalogEntries
            "Installed" -> catalogEntries.filter { installedByName.containsKey(it.name) }
            else -> catalogEntries.filter { it.category.equals(selectedFilter, ignoreCase = true) }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Header
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                CircularGlassButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = MoonNavy, modifier = Modifier.size(20.dp))
                }
                Column {
                    Text("MOON Skills Store", color = MoonNavy, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                    Text("On-demand Hinglish playbooks", color = MoonMuted, fontSize = 11.sp)
                }
            }
            CircularGlassButton(onClick = { if (!isLoading) onRefresh(urlDraft) }) {
                if (isLoading) {
                    CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = MoonBlue)
                } else {
                    Icon(Icons.Default.Refresh, contentDescription = "Refresh Skills", tint = MoonBlue, modifier = Modifier.size(20.dp))
                }
            }
        }

        LazyColumn(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Status / Summary Card
            item {
                GlassCard(strong = true) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (catalogSourceLabel.isBlank()) "Ready to sync catalog" else catalogSourceLabel,
                                color = MoonNavy,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp
                            )
                            Text(
                                text = "${catalogEntries.size} available · ${installedSkills.size} installed · $enabledCount active",
                                color = MoonNavySoft,
                                fontSize = 11.sp
                            )
                        }
                        Surface(
                            color = if (catalogSourceLabel.contains("GitHub")) MoonSuccess.copy(alpha = 0.16f) else MoonBlue.copy(alpha = 0.14f),
                            shape = RoundedCornerShape(999.dp)
                        ) {
                            Text(
                                text = if (catalogSourceLabel.contains("GitHub")) "LIVE" else "OFFLINE",
                                color = if (catalogSourceLabel.contains("GitHub")) MoonSuccess else MoonBlue,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                            )
                        }
                    }

                    if (lastUpdatedSummary.isNotBlank()) {
                        Text(lastUpdatedSummary, color = MoonPink, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    }

                    TextButton(
                        onClick = { showUrlConfig = !showUrlConfig },
                        contentPadding = PaddingValues(0.dp)
                    ) {
                        Text(
                            if (showUrlConfig) "Hide Catalog Source URL" else "Configure Catalog Source URL",
                            color = MoonBlue,
                            fontSize = 12.sp
                        )
                    }

                    if (showUrlConfig) {
                        OutlinedTextField(
                            value = urlDraft,
                            onValueChange = { urlDraft = it },
                            modifier = Modifier.fillMaxWidth(),
                            label = { Text("index.json URL") },
                            singleLine = true
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    onSaveCatalogUrl(urlDraft)
                                    onRefresh(urlDraft)
                                },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Save & Refresh", fontSize = 12.sp)
                            }
                            OutlinedButton(
                                onClick = {
                                    urlDraft = MoonSettings.DEFAULT_SKILLS_CATALOG_URL
                                    onSaveCatalogUrl(urlDraft)
                                }
                            ) {
                                Text("Default", fontSize = 12.sp)
                            }
                        }
                    }
                }
            }

            // Filter Chips
            item {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    categories.forEach { cat ->
                        FilterChip(
                            selected = selectedFilter == cat,
                            onClick = { selectedFilter = cat },
                            label = { Text(cat, fontSize = 12.sp) }
                        )
                    }
                }
            }

            if (visibleEntries.isEmpty()) {
                item {
                    GlassCard {
                        Text(
                            text = if (selectedFilter == "Installed") {
                                "No skills installed yet. Switch to All and install any skill to use it in Chat."
                            } else {
                                "No skills found in this category. Tap Refresh above to reload catalog."
                            },
                            color = MoonMuted,
                            fontSize = 13.sp
                        )
                    }
                }
            } else {
                items(visibleEntries, key = { it.name }) { entry ->
                    val installed = installedByName[entry.name]
                    val isBusy = busySkillName == entry.name
                    val hasUpdate = installed != null && installed.updatedStamp != entry.updated

                    GlassCard(padding = 14.dp) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(entry.title, color = MoonNavy, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                    Surface(
                                        color = MoonLavender.copy(alpha = 0.14f),
                                        shape = RoundedCornerShape(999.dp)
                                    ) {
                                        Text(
                                            entry.category,
                                            color = MoonLavender,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                                Text(
                                    "/${entry.name} · Updated ${entry.updated}",
                                    color = MoonMuted,
                                    fontSize = 10.sp
                                )
                            }

                            if (installed != null) {
                                Switch(
                                    checked = installed.enabled,
                                    onCheckedChange = { onToggleEnabled(entry.name, it) }
                                )
                            }
                        }

                        Text(entry.description, color = MoonNavySoft, fontSize = 12.sp)

                        if (hasUpdate) {
                            Text(
                                "Update available (${installed?.updatedStamp} → ${entry.updated}) — tap Refresh to auto-update.",
                                color = MoonWarning,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }

                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            if (installed == null) {
                                Button(
                                    onClick = { onInstall(entry) },
                                    enabled = !isBusy,
                                    colors = ButtonDefaults.buttonColors(containerColor = MoonBlue)
                                ) {
                                    Text(if (isBusy) "Installing..." else "Install", fontSize = 12.sp)
                                }
                            } else {
                                Button(
                                    onClick = { onUseInChat(installed) },
                                    enabled = installed.enabled,
                                    colors = ButtonDefaults.buttonColors(containerColor = MoonPink)
                                ) {
                                    Text("Use in Chat", fontSize = 12.sp)
                                }
                                OutlinedButton(
                                    onClick = { onUninstall(entry.name) },
                                    border = BorderStroke(1.dp, MoonDanger.copy(alpha = 0.45f))
                                ) {
                                    Text("Uninstall", fontSize = 12.sp, color = MoonDanger)
                                }
                            }

                            OutlinedButton(onClick = { onPreview(entry, installed) }) {
                                Text("Playbook", fontSize = 12.sp)
                            }
                        }
                    }
                }
            }

            item { Spacer(modifier = Modifier.height(12.dp)) }
        }
    }

    if (previewMarkdown != null) {
        AlertDialog(
            onDismissRequest = onDismissPreview,
            title = { Text(previewTitle, color = MoonNavy, fontWeight = FontWeight.Bold) },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    Text(previewMarkdown, color = MoonNavySoft, fontSize = 12.sp, lineHeight = 18.sp)
                }
            },
            confirmButton = {
                TextButton(onClick = onDismissPreview) { Text("Close") }
            }
        )
    }
}
