package com.yourmoon.ai.control

import android.content.Context
import android.media.AudioManager
import com.yourmoon.ai.accessibility.MoonAccessibilityService
import com.yourmoon.ai.service.MoonCloudTaskWorker
import com.yourmoon.ai.service.MoonForegroundService
import com.yourmoon.ai.service.MoonNotificationHelper

data class CommandResult(
    val handled: Boolean,
    val reply: String
)

object LocalCommandRouter {

    fun tryExecute(context: Context, input: String): CommandResult {
        val trimmed = input.trim()
        val lower = trimmed.lowercase()

        // Accessibility global navigation
        if (lower in listOf("go home", "home", "home screen", "home jao")) {
            val svc = MoonAccessibilityService.activeInstance
                ?: return CommandResult(true, "Accessibility Service abhi ON nahi hai. Control tab ya Android Settings se enable karein.")
            val ok = svc.goHome()
            return CommandResult(true, if (ok) "Home screen par chala gaya." else "Home action execute nahi hua.")
        }
        if (lower in listOf("go back", "back", "peeche jao", "back karo")) {
            val svc = MoonAccessibilityService.activeInstance
                ?: return CommandResult(true, "Back action ke liye Accessibility Service enable karein (Control tab).")
            val ok = svc.goBack()
            return CommandResult(true, if (ok) "Back action execute kar diya." else "Back action execute nahi hua.")
        }
        if (lower in listOf("recents", "recent apps", "open recents")) {
            val svc = MoonAccessibilityService.activeInstance
                ?: return CommandResult(true, "Recents ke liye Accessibility Service enable karein.")
            val ok = svc.openRecents()
            return CommandResult(true, if (ok) "Recent apps open kar diya." else "Recents action execute nahi hua.")
        }
        if (lower.contains("read screen") || lower.contains("screen padho")) {
            val svc = MoonAccessibilityService.activeInstance
                ?: return CommandResult(true, "Screen read karne ke liye Accessibility Service enable karein.")
            val labels = svc.collectVisibleLabels(12)
            val reply = if (labels.isEmpty()) "Current window mein koi text labels nahi mile." else "Screen labels: ${labels.joinToString(", ")}"
            return CommandResult(true, reply)
        }

        // Flashlight
        if (lower.contains("torch on") || lower.contains("flashlight on") || lower.contains("light on")) {
            val (_, msg) = PhoneController.setFlashlight(context, true)
            return CommandResult(true, msg)
        }
        if (lower.contains("torch off") || lower.contains("flashlight off") || lower.contains("light off")) {
            val (_, msg) = PhoneController.setFlashlight(context, false)
            return CommandResult(true, msg)
        }

        // Volume
        if (lower.contains("volume up") || lower.contains("awaaz badhao") || lower.contains("sound badhao")) {
            val pct = PhoneController.adjustMediaVolume(context, AudioManager.ADJUST_RAISE)
            return CommandResult(true, "Media volume badha diya ($pct%).")
        }
        if (lower.contains("volume down") || lower.contains("awaaz kam") || lower.contains("sound kam")) {
            val pct = PhoneController.adjustMediaVolume(context, AudioManager.ADJUST_LOWER)
            return CommandResult(true, "Media volume kam kar diya ($pct%).")
        }

        // Background service & notifications
        if (lower.contains("start service") || lower.contains("start background")) {
            MoonForegroundService.start(context)
            return CommandResult(true, "Real Android Foreground Service start kar di gayi hai.")
        }
        if (lower.contains("stop service") || lower.contains("stop background")) {
            MoonForegroundService.stop(context)
            return CommandResult(true, "Foreground Service band kar di gayi hai.")
        }
        if (lower.contains("test notification") || lower.contains("send notification")) {
            val ok = MoonNotificationHelper.postNotification(
                context,
                MoonNotificationHelper.CHANNEL_ALERTS,
                "YOUR MOON AI",
                "Native Android notification kaam kar rahi hai!"
            )
            return CommandResult(
                true,
                if (ok) "Test notification bhej di gayi hai." else "Notification permission allowed nahi hai. Settings se enable karein."
            )
        }
        if (lower.startsWith("schedule task") || lower.startsWith("background task")) {
            val detail = trimmed.substringAfter("task", "").trim().ifBlank { "Quick background check" }
            MoonCloudTaskWorker.enqueue(context, "Voice Task", detail, delaySeconds = 5L)
            return CommandResult(true, "WorkManager background task 5 seconds ke liye schedule kar diya: \"$detail\".")
        }

        // YouTube / Music search
        if (lower.contains("youtube") || lower.contains("gana") || lower.contains("song") || lower.startsWith("play ")) {
            val query = trimmed
                .replace(Regex("(?i)\\b(open|launch|play|search|on|in|youtube|music|gana|chalao|sunao|karo|please)\\b"), "")
                .trim()
            val (_, msg) = if (lower.contains("music") || lower.contains("gana") || lower.contains("song") || lower.startsWith("play ")) {
                PhoneController.openYouTubeMusicSearch(context, query)
            } else {
                PhoneController.openYouTubeSearch(context, query)
            }
            return CommandResult(true, msg)
        }

        // WhatsApp draft
        if (lower.contains("whatsapp")) {
            val text = trimmed.replace(Regex("(?i)\\b(open|send|message|on|whatsapp|to)\\b"), "").trim()
            val (_, msg) = PhoneController.openWhatsAppDraft(context, text)
            return CommandResult(true, msg)
        }

        // Built-in system apps & weather
        if (lower.contains("open camera") || lower.contains("camera kholo")) {
            return CommandResult(true, PhoneController.openCamera(context).second)
        }
        if (lower.contains("open gallery") || lower.contains("gallery kholo")) {
            return CommandResult(true, PhoneController.openGallery(context).second)
        }
        if (lower.contains("open settings") || lower.contains("settings kholo")) {
            return CommandResult(true, PhoneController.openDeviceSettings(context).second)
        }
        if (lower.contains("weather") || lower.contains("mausam")) {
            return CommandResult(true, PhoneController.openWeatherSearch(context).second)
        }

        // Direct app launchers
        PhoneController.quickApps.forEach { app ->
            if (lower.contains("open ${app.name.lowercase()}") || lower.contains("launch ${app.name.lowercase()}")) {
                val (_, msg) = PhoneController.launchApp(context, app)
                return CommandResult(true, msg)
            }
        }

        // Dialer
        if (lower.startsWith("call ") || lower.startsWith("dial ")) {
            val number = trimmed.filter { it.isDigit() || it == '+' }
            val (_, msg) = PhoneController.openDialer(context, number)
            return CommandResult(true, msg)
        }

        // Alarm
        if (lower.contains("alarm")) {
            val timeMatch = Regex("(\\d{1,2})(?::(\\d{2}))?").find(lower)
            val hour = timeMatch?.groupValues?.get(1)?.toIntOrNull() ?: 7
            val minute = timeMatch?.groupValues?.getOrNull(2)?.toIntOrNull() ?: 0
            val (_, msg) = PhoneController.setAlarm(context, hour, minute, "Moon Alarm")
            return CommandResult(true, msg)
        }

        return CommandResult(false, "")
    }
}
