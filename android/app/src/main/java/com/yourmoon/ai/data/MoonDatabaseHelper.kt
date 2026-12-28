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

class MoonDatabaseHelper(context: Context) :
    SQLiteOpenHelper(context.applicationContext, "your_moon_ai.db", null, 1) {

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
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        db.execSQL("DROP TABLE IF EXISTS memories")
        db.execSQL("DROP TABLE IF EXISTS task_logs")
        onCreate(db)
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

    fun clearAllData() {
        writableDatabase.delete("memories", null, null)
        writableDatabase.delete("task_logs", null, null)
    }
}
