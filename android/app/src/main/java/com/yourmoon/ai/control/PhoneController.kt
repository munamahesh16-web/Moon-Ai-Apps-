package com.yourmoon.ai.control

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.provider.AlarmClock
import android.provider.Settings
import android.text.TextUtils
import androidx.core.app.NotificationManagerCompat
import com.yourmoon.ai.accessibility.MoonAccessibilityService

data class QuickAppTarget(
    val name: String,
    val packageName: String,
    val fallbackUrl: String
)

object PhoneController {

    val quickApps: List<QuickAppTarget> = listOf(
        QuickAppTarget("YouTube", "com.google.android.youtube", "https://www.youtube.com"),
        QuickAppTarget("YT Music", "com.google.android.apps.youtube.music", "https://music.youtube.com"),
        QuickAppTarget("WhatsApp", "com.whatsapp", "https://web.whatsapp.com"),
        QuickAppTarget("Chrome", "com.android.chrome", "https://www.google.com"),
        QuickAppTarget("Instagram", "com.instagram.android", "https://www.instagram.com"),
        QuickAppTarget("Gmail", "com.google.android.gm", "https://mail.google.com"),
        QuickAppTarget("Calendar", "com.google.android.calendar", "https://calendar.google.com"),
        QuickAppTarget("Clock", "com.google.android.deskclock", ""),
        QuickAppTarget("Maps", "com.google.android.apps.maps", "https://maps.google.com")
    )

    fun openCamera(context: Context): Pair<Boolean, String> {
        val intent = Intent(android.provider.MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true to "Opened Camera app."
        }.getOrElse { false to "Could not open Camera: ${it.message}" }
    }

    fun openGallery(context: Context): Pair<Boolean, String> {
        val intent = Intent(Intent.ACTION_VIEW).apply {
            type = "image/*"
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true to "Opened Gallery."
        }.getOrElse { false to "Could not open Gallery: ${it.message}" }
    }

    fun openDeviceSettings(context: Context): Pair<Boolean, String> {
        val intent = Intent(Settings.ACTION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true to "Opened Android Settings."
        }.getOrElse { false to "Could not open Settings: ${it.message}" }
    }

    fun openWeatherSearch(context: Context): Pair<Boolean, String> {
        return openUrl(context, "https://www.google.com/search?q=weather+today", "Opened live weather search.")
    }

    fun launchApp(context: Context, target: QuickAppTarget): Pair<Boolean, String> {
        val pm = context.packageManager
        val launchIntent = pm.getLaunchIntentForPackage(target.packageName)
        if (launchIntent != null) {
            return runCatching {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(launchIntent)
                true to "Opened ${target.name} natively."
            }.getOrElse { false to "Could not launch ${target.name}: ${it.message}" }
        }
        if (target.fallbackUrl.isNotBlank()) {
            return openUrl(context, target.fallbackUrl, "${target.name} app not installed — opened web link.")
        }
        return false to "${target.name} is not installed on this device."
    }

    fun openYouTubeSearch(context: Context, query: String): Pair<Boolean, String> {
        val trimmed = query.trim()
        val url = if (trimmed.isBlank()) {
            "https://www.youtube.com"
        } else {
            "https://www.youtube.com/results?search_query=${Uri.encode(trimmed)}"
        }
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            setPackage("com.google.android.youtube")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return if (intent.resolveActivity(context.packageManager) != null) {
            runCatching {
                context.startActivity(intent)
                true to "Opened YouTube search for \"$trimmed\"."
            }.getOrElse { openUrl(context, url, "Opened YouTube search in browser.") }
        } else {
            openUrl(context, url, "Opened YouTube search in browser.")
        }
    }

    fun openYouTubeMusicSearch(context: Context, query: String): Pair<Boolean, String> {
        val trimmed = query.trim()
        val url = if (trimmed.isBlank()) {
            "https://music.youtube.com"
        } else {
            "https://music.youtube.com/search?q=${Uri.encode(trimmed)}"
        }
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            setPackage("com.google.android.apps.youtube.music")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return if (intent.resolveActivity(context.packageManager) != null) {
            runCatching {
                context.startActivity(intent)
                true to "Opened YouTube Music for \"$trimmed\"."
            }.getOrElse { openUrl(context, url, "Opened YouTube Music search in browser.") }
        } else {
            openUrl(context, url, "Opened YouTube Music search in browser.")
        }
    }

    fun openWhatsAppDraft(context: Context, message: String): Pair<Boolean, String> {
        val trimmed = message.trim()
        val waUri = Uri.parse("https://wa.me/?text=${Uri.encode(trimmed)}")
        val intent = Intent(Intent.ACTION_VIEW, waUri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true to "Opened WhatsApp draft for your approval."
        }.getOrElse { false to "Could not open WhatsApp: ${it.message}" }
    }

    fun openDialer(context: Context, number: String): Pair<Boolean, String> {
        val clean = number.filter { it.isDigit() || it == '+' || it == '*' || it == '#' }
        val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true to "Opened phone dialer${if (clean.isNotBlank()) " with $clean" else ""}."
        }.getOrElse { false to "Could not open dialer: ${it.message}" }
    }

    fun setAlarm(context: Context, hour: Int, minute: Int, label: String): Pair<Boolean, String> {
        val intent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
            putExtra(AlarmClock.EXTRA_HOUR, hour.coerceIn(0, 23))
            putExtra(AlarmClock.EXTRA_MINUTES, minute.coerceIn(0, 59))
            putExtra(AlarmClock.EXTRA_MESSAGE, label.ifBlank { "Moon Alarm" })
            putExtra(AlarmClock.EXTRA_SKIP_UI, false)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true to "Alarm intent sent for %02d:%02d.".format(hour.coerceIn(0, 23), minute.coerceIn(0, 59))
        }.getOrElse { false to "Could not open Clock alarm screen: ${it.message}" }
    }

    fun setFlashlight(context: Context, enabled: Boolean): Pair<Boolean, String> {
        return runCatching {
            val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val cameraId = cameraManager.cameraIdList.firstOrNull { id ->
                val chars = cameraManager.getCameraCharacteristics(id)
                chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            } ?: return false to "No flashlight found on this device."
            cameraManager.setTorchMode(cameraId, enabled)
            true to if (enabled) "Flashlight turned ON." else "Flashlight turned OFF."
        }.getOrElse { false to "Flashlight unavailable: ${it.message}" }
    }

    fun getMediaVolumePercent(context: Context): Int {
        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
        val cur = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
        return ((cur.toFloat() / max.toFloat()) * 100f).toInt().coerceIn(0, 100)
    }

    fun setMediaVolumePercent(context: Context, percent: Int): Int {
        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
        val target = ((percent.coerceIn(0, 100) / 100f) * max).toInt().coerceIn(0, max)
        audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)
        return ((target.toFloat() / max.toFloat()) * 100f).toInt()
    }

    fun adjustMediaVolume(context: Context, direction: Int): Int {
        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, direction, AudioManager.FLAG_SHOW_UI)
        return getMediaVolumePercent(context)
    }

    fun openUrl(context: Context, url: String, message: String = "Opened link."): Pair<Boolean, String> {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true to message
        }.getOrElse { false to "Could not open link: ${it.message}" }
    }

    fun openAccessibilitySettings(context: Context) {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun openNotificationListenerSettings(context: Context) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun openAppNotificationSettings(context: Context) {
        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun isAccessibilityEnabledInSettings(context: Context): Boolean {
        val expected = ComponentName(context, MoonAccessibilityService::class.java).flattenToString()
        val enabledServices = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        val splitter = TextUtils.SimpleStringSplitter(':')
        splitter.setString(enabledServices)
        while (splitter.hasNext()) {
            if (splitter.next().equals(expected, ignoreCase = true)) return true
        }
        return false
    }

    fun isNotificationListenerEnabled(context: Context): Boolean {
        return NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
    }
}
