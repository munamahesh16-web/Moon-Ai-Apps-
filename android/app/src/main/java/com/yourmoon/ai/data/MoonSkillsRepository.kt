package com.yourmoon.ai.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

data class SkillCatalogEntry(
    val name: String,
    val title: String,
    val category: String,
    val description: String,
    val file: String,
    val updated: String,
    val triggers: List<String>
)

data class CatalogRefreshResult(
    val entries: List<SkillCatalogEntry>,
    val sourceLabel: String,
    val updatedCount: Int,
    val catalogVersion: Int
)

object MoonSkillsRepository {

    private const val MAX_PLAYBOOK_CHARS = 6_000

    fun parseCatalogJson(rawJson: String): Pair<Int, List<SkillCatalogEntry>> {
        val root = JSONObject(rawJson)
        val version = root.optInt("version", 1)
        val array = root.optJSONArray("skills") ?: return version to emptyList()
        val list = mutableListOf<SkillCatalogEntry>()
        for (i in 0 until array.length()) {
            val obj = array.optJSONObject(i) ?: continue
            val name = obj.optString("name").trim()
            val file = obj.optString("file").trim()
            if (name.isEmpty() || file.isEmpty()) continue
            val title = obj.optString("title").trim().ifBlank {
                name.split('-').joinToString(" ") { part ->
                    part.replaceFirstChar { it.uppercase() }
                }
            }
            val category = obj.optString("category").trim().ifBlank { "General" }
            val description = obj.optString("description").trim().take(160)
            val updated = obj.optString("updated").trim().ifBlank { "unknown" }
            val triggersArr = obj.optJSONArray("triggers")
            val triggers = mutableListOf<String>()
            if (triggersArr != null) {
                for (j in 0 until triggersArr.length()) {
                    val t = triggersArr.optString(j).trim()
                    if (t.isNotEmpty()) triggers.add(t)
                }
            }
            list.add(
                SkillCatalogEntry(
                    name = name,
                    title = title,
                    category = category,
                    description = description,
                    file = file,
                    updated = updated,
                    triggers = triggers
                )
            )
        }
        return version to list
    }

    fun stripFrontmatter(rawMarkdown: String): String {
        val normalized = rawMarkdown.replace("\r\n", "\n").trim()
        val body = if (normalized.startsWith("---\n")) {
            val endIdx = normalized.indexOf("\n---\n", startIndex = 4)
            if (endIdx != -1) normalized.substring(endIdx + 5).trim() else normalized
        } else {
            normalized
        }
        return body.take(MAX_PLAYBOOK_CHARS)
    }

    private fun resolveRawSkillUrl(catalogUrl: String, filePath: String): String {
        val base = catalogUrl.trim().substringBeforeLast('/', "")
        val cleanFile = filePath.trimStart('/')
        return "$base/$cleanFile"
    }

    private fun fetchText(urlString: String): String {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 8_000
            readTimeout = 10_000
            setRequestProperty("Accept", "text/plain, application/json")
        }
        return try {
            val code = conn.responseCode
            if (code !in 200..299) error("HTTP $code")
            BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun readAsset(context: Context, relativePath: String): String {
        val clean = relativePath.trimStart('/')
        return context.assets.open("moon-skills/$clean").bufferedReader(Charsets.UTF_8).use { it.readText() }
    }

    suspend fun loadCatalogAndAutoUpdate(
        context: Context,
        db: MoonDatabaseHelper,
        catalogUrl: String
    ): CatalogRefreshResult = withContext(Dispatchers.IO) {
        val cleanUrl = catalogUrl.trim()
        val remoteAttempt = if (cleanUrl.startsWith("https://") || cleanUrl.startsWith("http://")) {
            runCatching { fetchText(cleanUrl) }
        } else {
            Result.failure(IllegalArgumentException("Invalid URL"))
        }

        val (sourceLabel, rawJson, isRemote) = if (remoteAttempt.isSuccess) {
            Triple("Synced from GitHub", remoteAttempt.getOrThrow(), true)
        } else {
            Triple(
                "Bundled offline catalog (online sync unavailable)",
                runCatching { readAsset(context, "index.json") }.getOrDefault("""{"version":1,"skills":[]}"""),
                false
            )
        }

        val (version, entries) = runCatching { parseCatalogJson(rawJson) }
            .getOrDefault(1 to emptyList())

        // Auto-update installed skills whenever the remote `updated` stamp changes.
        val installedByName = db.getInstalledSkills().associateBy { it.name }
        var updatedCount = 0
        for (entry in entries) {
            val existing = installedByName[entry.name] ?: continue
            if (existing.updatedStamp != entry.updated) {
                val md = fetchSkillMarkdown(context, cleanUrl, entry.file, preferRemote = isRemote)
                if (md != null) {
                    db.upsertSkill(
                        existing.copy(
                            title = entry.title,
                            category = entry.category,
                            description = entry.description,
                            filePath = entry.file,
                            updatedStamp = entry.updated,
                            triggersCsv = entry.triggers.joinToString(","),
                            bodyMarkdown = stripFrontmatter(md)
                        )
                    )
                    updatedCount++
                }
            }
        }

        CatalogRefreshResult(
            entries = entries,
            sourceLabel = sourceLabel,
            updatedCount = updatedCount,
            catalogVersion = version
        )
    }

    private fun fetchSkillMarkdown(
        context: Context,
        catalogUrl: String,
        filePath: String,
        preferRemote: Boolean
    ): String? {
        if (preferRemote && (catalogUrl.startsWith("https://") || catalogUrl.startsWith("http://"))) {
            val remote = runCatching { fetchText(resolveRawSkillUrl(catalogUrl, filePath)) }.getOrNull()
            if (!remote.isNullOrBlank()) return remote
        }
        return runCatching { readAsset(context, filePath) }.getOrNull()
    }

    suspend fun installSkill(
        context: Context,
        db: MoonDatabaseHelper,
        catalogUrl: String,
        entry: SkillCatalogEntry
    ): Result<InstalledSkillItem> = withContext(Dispatchers.IO) {
        runCatching {
            val raw = fetchSkillMarkdown(context, catalogUrl.trim(), entry.file, preferRemote = true)
                ?: error("Could not download or load skill file: ${entry.file}")
            val body = stripFrontmatter(raw)
            val item = InstalledSkillItem(
                name = entry.name,
                title = entry.title,
                category = entry.category,
                description = entry.description,
                filePath = entry.file,
                updatedStamp = entry.updated,
                triggersCsv = entry.triggers.joinToString(","),
                bodyMarkdown = body,
                enabled = true,
                installedAt = System.currentTimeMillis()
            )
            db.upsertSkill(item)
            item
        }
    }

    suspend fun loadPreviewMarkdown(
        context: Context,
        catalogUrl: String,
        entry: SkillCatalogEntry,
        installed: InstalledSkillItem?
    ): String = withContext(Dispatchers.IO) {
        if (installed != null && installed.bodyMarkdown.isNotBlank()) {
            installed.bodyMarkdown
        } else {
            val raw = fetchSkillMarkdown(context, catalogUrl.trim(), entry.file, preferRemote = true)
            if (raw.isNullOrBlank()) "Skill playbook unavailable offline." else stripFrontmatter(raw)
        }
    }

    fun buildPromptIndex(installed: List<InstalledSkillItem>): String {
        val active = installed.filter { it.enabled }
        if (active.isEmpty()) return ""
        val lines = active.joinToString("\n") { "- ${it.name}: ${it.description}" }
        return "Installed user-approved MOON skills (follow relevant playbook when triggered):\n$lines"
    }

    fun findTriggeredSkill(
        message: String,
        installed: List<InstalledSkillItem>,
        forcedSkillName: String? = null
    ): InstalledSkillItem? {
        val active = installed.filter { it.enabled }
        if (active.isEmpty()) return null

        if (!forcedSkillName.isNullOrBlank()) {
            active.firstOrNull { it.name.equals(forcedSkillName, ignoreCase = true) }?.let { return it }
        }

        val lower = message.trim().lowercase()
        // Explicit slash command: /daily-briefing ...
        if (lower.startsWith("/")) {
            val cmd = lower.removePrefix("/").substringBefore(' ').trim()
            active.firstOrNull { it.name.equals(cmd, ignoreCase = true) }?.let { return it }
        }

        // Trigger keyword match
        return active.firstOrNull { skill ->
            val triggers = skill.triggersCsv.split(",").map { it.trim().lowercase() }.filter { it.isNotEmpty() }
            triggers.any { trigger -> lower.contains(trigger) }
        }
    }

    fun composeSkillPromptContext(
        installed: List<InstalledSkillItem>,
        activeSkill: InstalledSkillItem?
    ): String {
        val index = buildPromptIndex(installed)
        val playbook = if (activeSkill != null) {
            "\n\nACTIVE SKILL PLAYBOOK (${activeSkill.name}):\n${activeSkill.bodyMarkdown.take(MAX_PLAYBOOK_CHARS)}"
        } else {
            ""
        }
        return (index + playbook).trim()
    }
}
