package com.yourmoon.ai.service

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class MoonForegroundService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var heartbeatJob: Job? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelfCleanly()
            return START_NOT_STICKY
        }

        val initialNote = MoonNotificationHelper.buildForegroundNotification(
            this,
            "Companion service ready (0s uptime)"
        )

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                MoonNotificationHelper.NOTIFICATION_ID_FOREGROUND,
                initialNote,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            )
        } else {
            startForeground(MoonNotificationHelper.NOTIFICATION_ID_FOREGROUND, initialNote)
        }

        if (!_isRunning.value) {
            _startedAtMs.value = System.currentTimeMillis()
            _isRunning.value = true
            startHeartbeat()
        }

        return START_STICKY
    }

    private fun startHeartbeat() {
        heartbeatJob?.cancel()
        heartbeatJob = serviceScope.launch {
            while (isActive) {
                val secs = ((System.currentTimeMillis() - _startedAtMs.value) / 1000L).coerceAtLeast(0L)
                _uptimeSeconds.value = secs
                val statusText = "Running in background · ${formatUptime(secs)}"
                if (MoonNotificationHelper.hasNotificationPermission(this@MoonForegroundService)) {
                    val manager = getSystemService(android.app.NotificationManager::class.java)
                    manager?.notify(
                        MoonNotificationHelper.NOTIFICATION_ID_FOREGROUND,
                        MoonNotificationHelper.buildForegroundNotification(this@MoonForegroundService, statusText)
                    )
                }
                delay(15_000L)
            }
        }
    }

    private fun stopSelfCleanly() {
        heartbeatJob?.cancel()
        _isRunning.value = false
        _uptimeSeconds.value = 0L
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        heartbeatJob?.cancel()
        serviceScope.cancel()
        _isRunning.value = false
        _uptimeSeconds.value = 0L
        super.onDestroy()
    }

    companion object {
        const val ACTION_START = "com.yourmoon.ai.action.START_SERVICE"
        const val ACTION_STOP = "com.yourmoon.ai.action.STOP_SERVICE"

        private val _isRunning = MutableStateFlow(false)
        val isRunning: StateFlow<Boolean> = _isRunning.asStateFlow()

        private val _startedAtMs = MutableStateFlow(0L)
        val startedAtMs: StateFlow<Long> = _startedAtMs.asStateFlow()

        private val _uptimeSeconds = MutableStateFlow(0L)
        val uptimeSeconds: StateFlow<Long> = _uptimeSeconds.asStateFlow()

        fun start(context: Context) {
            val intent = Intent(context, MoonForegroundService::class.java).apply {
                action = ACTION_START
            }
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            val intent = Intent(context, MoonForegroundService::class.java).apply {
                action = ACTION_STOP
            }
            context.startService(intent)
        }

        fun formatUptime(totalSeconds: Long): String {
            val hrs = totalSeconds / 3600
            val mins = (totalSeconds % 3600) / 60
            val secs = totalSeconds % 60
            return when {
                hrs > 0 -> "${hrs}h ${mins}m"
                mins > 0 -> "${mins}m ${secs}s"
                else -> "${secs}s"
            }
        }
    }
}
