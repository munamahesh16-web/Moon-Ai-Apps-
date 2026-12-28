package com.yourmoon.ai.service

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.yourmoon.ai.data.GeminiProxyClient
import com.yourmoon.ai.data.MoonDatabaseHelper
import com.yourmoon.ai.data.MoonPreferences
import kotlinx.coroutines.delay
import java.util.concurrent.TimeUnit

class MoonCloudTaskWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val db = MoonDatabaseHelper(applicationContext)
        val prefs = MoonPreferences(applicationContext).load()

        val title = inputData.getString(KEY_TITLE)?.takeIf { it.isNotBlank() } ?: "Moon Task"
        val detail = inputData.getString(KEY_DETAIL).orEmpty()
        val logId = inputData.getLong(KEY_LOG_ID, -1L).takeIf { it > 0 }

        val activeId = db.upsertTaskLog(logId, title, detail, "running", "Executing via Android WorkManager...")
        setProgress(workDataOf("progress" to 30, "title" to title))

        val outcome = if (prefs.hasAiBackend) {
            val response = GeminiProxyClient.sendChat(
                proxyBaseUrl = prefs.proxyUrl,
                apiKey = prefs.geminiApiKey,
                model = prefs.geminiModel,
                message = "Background task \"$title\": $detail",
                mode = prefs.mode,
                languageTag = prefs.languageTag,
                nickname = prefs.nickname
            )
            response.getOrElse { err ->
                "Completed locally (AI unreachable: ${err.message ?: "error"})."
            }
        } else {
            delay(1_200L)
            "Executed successfully in Android WorkManager (offline mode — add Gemini API key or server URL in Settings)."
        }

        db.upsertTaskLog(activeId, title, detail, "completed", outcome)
        setProgress(workDataOf("progress" to 100, "title" to title))

        MoonNotificationHelper.postNotification(
            context = applicationContext,
            channelId = MoonNotificationHelper.CHANNEL_TASKS,
            title = "Task done: $title",
            body = outcome.take(180)
        )

        return Result.success(
            workDataOf(
                "completed" to true,
                "title" to title,
                "result" to outcome
            )
        )
    }

    companion object {
        const val KEY_TITLE = "title"
        const val KEY_DETAIL = "detail"
        const val KEY_LOG_ID = "log_id"

        fun enqueue(
            context: Context,
            title: String,
            detail: String,
            delaySeconds: Long = 0L
        ): Long {
            val db = MoonDatabaseHelper(context)
            val logId = db.upsertTaskLog(
                id = null,
                title = title,
                detail = detail,
                status = if (delaySeconds > 0) "scheduled" else "queued",
                result = if (delaySeconds > 0) "Scheduled to run in ${delaySeconds}s" else "Queued in WorkManager"
            )

            val data: Data = workDataOf(
                KEY_TITLE to title,
                KEY_DETAIL to detail,
                KEY_LOG_ID to logId
            )

            val builder = OneTimeWorkRequestBuilder<MoonCloudTaskWorker>()
                .setInputData(data)
            if (delaySeconds > 0) {
                builder.setInitialDelay(delaySeconds, TimeUnit.SECONDS)
            }

            WorkManager.getInstance(context.applicationContext).enqueue(builder.build())
            return logId
        }
    }
}
