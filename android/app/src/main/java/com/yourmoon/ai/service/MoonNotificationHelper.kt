package com.yourmoon.ai.service

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.yourmoon.ai.MainActivity
import com.yourmoon.ai.R

object MoonNotificationHelper {
    const val CHANNEL_SERVICE = "moon_foreground_service"
    const val CHANNEL_TASKS = "moon_background_tasks"
    const val CHANNEL_ALERTS = "moon_companion_alerts"

    const val NOTIFICATION_ID_FOREGROUND = 1001

    fun createChannels(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val serviceChannel = NotificationChannel(
            CHANNEL_SERVICE,
            "Moon Background Service",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Keeps YOUR MOON AI companion status available in the background."
            setShowBadge(false)
        }

        val tasksChannel = NotificationChannel(
            CHANNEL_TASKS,
            "Background Task Completions",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Alerts when a WorkManager background task finishes."
        }

        val alertsChannel = NotificationChannel(
            CHANNEL_ALERTS,
            "Moon Reminders & Alerts",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Direct companion notifications and reminders."
        }

        manager.createNotificationChannels(listOf(serviceChannel, tasksChannel, alertsChannel))
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            NotificationManagerCompat.from(context).areNotificationsEnabled()
        }
    }

    private fun openAppPendingIntent(context: Context): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun buildForegroundNotification(context: Context, statusText: String): Notification {
        createChannels(context)
        val stopIntent = Intent(context, MoonForegroundService::class.java).apply {
            action = MoonForegroundService.ACTION_STOP
        }
        val stopPendingIntent = PendingIntent.getService(
            context,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(context, CHANNEL_SERVICE)
            .setSmallIcon(R.drawable.ic_moon_stat)
            .setContentTitle("YOUR MOON AI is active")
            .setContentText(statusText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openAppPendingIntent(context))
            .addAction(0, "Stop", stopPendingIntent)
            .build()
    }

    fun postNotification(
        context: Context,
        channelId: String,
        title: String,
        body: String,
        notificationId: Int = (System.currentTimeMillis() and 0x7FFFFFFF).toInt()
    ): Boolean {
        createChannels(context)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return false
        }
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            return false
        }

        val notification = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_moon_stat)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(openAppPendingIntent(context))
            .build()

        return try {
            NotificationManagerCompat.from(context).notify(notificationId, notification)
            true
        } catch (_: SecurityException) {
            false
        }
    }
}
