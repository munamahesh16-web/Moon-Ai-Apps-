package com.yourmoon.ai.data

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

data class MemoryItem(
    val id: Long,
    val category: String,
    val content: String,
    val createdAt: Long
)

data class TaskLogItem(
    val id: Long,
    val title: String,
    val detail: String,
    val status: String,
    val result: String,
    val updatedAt: Long
)

data class InstalledSkillItem(
    val name: String,
    val title: String,
    val category: String,
    val description: String,
    val filePath: String,
    val updatedStamp: String,
    val triggersCsv: String,
    val bodyMarkdown: String,
    val enabled: Boolean,
    val installedAt: Long
)

class MoonDatabaseHelper(context: Context) :
    SQLiteOpenHelper(context.applicationContext, "your_moon_ai.db", null, 2) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE memories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE task_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                detail TEXT NOT NULL,
                status TEXT NOT NULL,
                result TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        createSkillsTable(db)
    }

    private fun createSkillsTable(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS installed_skills (
                name TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                file_path TEXT NOT NULL,
                updated_stamp TEXT NOT NULL,
                triggers_csv TEXT NOT NULL,
                body_markdown TEXT NOT NULL,
                enabled INTEGER NOT NULL DEFAULT 1,
                installed_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        if (oldVersion < 2) {
            // Non-destructive migration preserving existing memories and task_logs.
            createSkillsTable(db)
        }
    }

    fun addMemory(category: String, content: String): Long {
        val values = ContentValues().apply {
            put("category", category.trim().ifBlank { "Note" })
            put("content", content.trim())
            put("created_at", System.currentTimeMillis())
        }
        return writableDatabase.insert("memories", null, values)
    }

    fun updateMemory(id: Long, category: String, content: String): Int {
        val values = ContentValues().apply {
            put("category", category.trim().ifBlank { "Note" })
            put("content", content.trim())
        }
        return writableDatabase.update("memories", values, "id = ?", arrayOf(id.toString()))
    }

    fun getMemories(): List<MemoryItem> {
        val items = mutableListOf<MemoryItem>()
        readableDatabase.rawQuery(
            "SELECT id, category, content, created_at FROM memories ORDER BY created_at DESC",
            null
        ).use { cursor ->
            while (cursor.moveToNext()) {
                items.add(
                    MemoryItem(
                        id = cursor.getLong(0),
                        category = cursor.getString(1),
                        content = cursor.getString(2),
                        createdAt = cursor.getLong(3)
                    )
                )
            }
        }
        return items
    }

    fun deleteMemory(id: Long) {
        writableDatabase.delete("memories", "id = ?", arrayOf(id.toString()))
    }

    fun upsertTaskLog(id: Long?, title: String, detail: String, status: String, result: String): Long {
        val values = ContentValues().apply {
            put("title", title)
            put("detail", detail)
            put("status", status)
            put("result", result)
            put("updated_at", System.currentTimeMillis())
        }
        return if (id != null && id > 0) {
            writableDatabase.update("task_logs", values, "id = ?", arrayOf(id.toString()))
            id
        } else {
            writableDatabase.insert("task_logs", null, values)
        }
    }

    fun getTaskLogs(): List<TaskLogItem> {
        val items = mutableListOf<TaskLogItem>()
        readableDatabase.rawQuery(
            "SELECT id, title, detail, status, result, updated_at FROM task_logs ORDER BY updated_at DESC LIMIT 50",
            null
        ).use { cursor ->
            while (cursor.moveToNext()) {
                items.add(
                    TaskLogItem(
                        id = cursor.getLong(0),
                        title = cursor.getString(1),
                        detail = cursor.getString(2),
                        status = cursor.getString(3),
                        result = cursor.getString(4),
                        updatedAt = cursor.getLong(5)
                    )
                )
            }
        }
        return items
    }

    fun upsertSkill(skill: InstalledSkillItem) {
        val values = ContentValues().apply {
            put("name", skill.name)
            put("title", skill.title)
            put("category", skill.category)
            put("description", skill.description)
            put("file_path", skill.filePath)
            put("updated_stamp", skill.updatedStamp)
            put("triggers_csv", skill.triggersCsv)
            put("body_markdown", skill.bodyMarkdown)
            put("enabled", if (skill.enabled) 1 else 0)
            put("installed_at", skill.installedAt)
        }
        writableDatabase.insertWithOnConflict(
            "installed_skills",
            null,
            values,
            SQLiteDatabase.CONFLICT_REPLACE
        )
    }

    fun setSkillEnabled(name: String, enabled: Boolean) {
        val values = ContentValues().apply {
            put("enabled", if (enabled) 1 else 0)
        }
        writableDatabase.update("installed_skills", values, "name = ?", arrayOf(name))
    }

    fun deleteSkill(name: String) {
        writableDatabase.delete("installed_skills", "name = ?", arrayOf(name))
    }

    fun getInstalledSkills(): List<InstalledSkillItem> {
        val items = mutableListOf<InstalledSkillItem>()
        readableDatabase.rawQuery(
            """
            SELECT name, title, category, description, file_path, updated_stamp,
                   triggers_csv, body_markdown, enabled, installed_at
            FROM installed_skills
            ORDER BY title ASC
            """.trimIndent(),
            null
        ).use { cursor ->
            while (cursor.moveToNext()) {
                items.add(
                    InstalledSkillItem(
                        name = cursor.getString(0),
                        title = cursor.getString(1),
                        category = cursor.getString(2),
                        description = cursor.getString(3),
                        filePath = cursor.getString(4),
                        updatedStamp = cursor.getString(5),
                        triggersCsv = cursor.getString(6),
                        bodyMarkdown = cursor.getString(7),
                        enabled = cursor.getInt(8) == 1,
                        installedAt = cursor.getLong(9)
                    )
                )
            }
        }
        return items
    }

    fun clearAllData() {
        writableDatabase.delete("memories", null, null)
        writableDatabase.delete("task_logs", null, null)
    }
}
