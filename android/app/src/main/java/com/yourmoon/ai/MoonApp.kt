package com.yourmoon.ai

import android.app.Application
import com.yourmoon.ai.service.MoonNotificationHelper

class MoonApp : Application() {
    override fun onCreate() {
        super.onCreate()
        MoonNotificationHelper.createChannels(this)
    }
}
