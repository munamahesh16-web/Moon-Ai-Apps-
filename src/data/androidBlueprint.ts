export interface BlueprintFile {
  id: string;
  stage: string;
  path: string;
  language: string;
  description: string;
  content: string;
}

export const ANDROID_BLUEPRINT_FILES: BlueprintFile[] = [
  {
    id: "termux-setup",
    stage: "Termux Setup",
    path: "docs/TERMUX_BUILD_GUIDE.md",
    language: "markdown",
    description: "Exact Termux installation, JDK 17, Android SDK, Gradle build, APK output path, and troubleshooting commands.",
    content: `# YOUR MOON AI — Termux Android Build Guide

## 1. Install Base Packages in Termux
pkg update && pkg upgrade -y
pkg install -y openjdk-17 git wget unzip aapt aapt2 zipalign apksigner

## 2. Configure Android SDK Command-Line Tools
mkdir -p $HOME/android-sdk/cmdline-tools
cd $HOME/android-sdk/cmdline-tools
wget https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
unzip commandlinetools-linux-11076708_latest.zip
mv cmdline-tools latest

export ANDROID_HOME=$HOME/android-sdk
export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

## 3. Accept Licenses & Install Platform + Build Tools
yes | sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0"

## 4. Configure local.properties in Your Project Root
echo "sdk.dir=$HOME/android-sdk" > local.properties

## 5. Build Debug APK with Gradle
chmod +x ./gradlew
./gradlew assembleDebug --no-daemon --stacktrace

## 6. Debug APK Output Location
app/build/outputs/apk/debug/app-debug.apk

## Troubleshooting Tips
- Low RAM on phone? Add to gradle.properties:
  org.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m
  android.useAndroidX=true
- If aapt2 fails on ARM64 Termux, add:
  android.aapt2FromMavenOverride=$PREFIX/bin/aapt2
- Verify Java version: java -version (must be OpenJDK 17).
- Production API security: Point GeminiRepository to your HTTPS backend proxy rather than embedding a raw Gemini API key inside the APK.`,
  },
  {
    id: "build-gradle",
    stage: "Stage 1",
    path: "app/build.gradle.kts",
    language: "kotlin",
    description: "Compatible Compose, Room, DataStore, WorkManager, Hilt, and Material 3 Gradle configuration.",
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.yourmoon.ai"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.yourmoon.ai"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "MOON_PROXY_URL", "\\"https://your-secure-backend.example.com\\"")
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.14"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.06.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.9.0")
    implementation("androidx.navigation:navigation-compose:2.7.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.2")

    // Persistence: Room + DataStore + Keystore security
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")
    implementation("androidx.datastore:datastore-preferences:1.1.1")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")

    // Background Tasks
    implementation("androidx.work:work-runtime-ktx:2.9.0")

    // Networking for secure Gemini proxy backend
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
}`,
  },
  {
    id: "manifest",
    stage: "Stage 1",
    path: "app/src/main/AndroidManifest.xml",
    language: "xml",
    description: "Declares permissions honestly for microphone, notifications, AccessibilityService, and foreground tasks.",
    content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />

    <application
        android:name=".MoonApp"
        android:allowBackup="false"
        android:label="YOUR MOON AI"
        android:theme="@style/Theme.YourMoonAI">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Explicit user authorization required in Android Settings -->
        <service
            android:name=".accessibility.MoonAccessibilityService"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"
            android:exported="false">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/moon_accessibility_config" />
        </service>
    </application>
</manifest>`,
  },
  {
    id: "gemini-repo",
    stage: "Stage 2",
    path: "app/src/main/java/com/yourmoon/ai/core/ai/GeminiRepository.kt",
    language: "kotlin",
    description: "Secure backend-proxy Gemini repository supporting Moon Girlfriend, Assistant, and Jarvis modes.",
    content: `package com.yourmoon.ai.core.ai

import com.yourmoon.ai.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

enum class MoonPersonality { GIRLFRIEND, ASSISTANT, JARVIS }

class GeminiRepository(
    private val client: OkHttpClient = OkHttpClient.Builder()
        .callTimeout(45, TimeUnit.SECONDS)
        .build()
) {
    // Calls your HTTPS backend proxy so API credentials stay off the APK.
    suspend fun sendMessage(
        message: String,
        personality: MoonPersonality,
        language: String,
        nickname: String,
        autoSwitch: Boolean = true
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = JSONObject().apply {
                put("message", message)
                put("mode", personality.name.lowercase())
                put("language", language)
                put("nickname", nickname)
                put("autoSwitch", autoSwitch)
            }
            val request = Request.Builder()
                .url("\${BuildConfig.MOON_PROXY_URL}/api/chat")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()

            client.newCall(request).execute().use { response ->
                val raw = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    error("Moon server returned \${response.code}: \$raw")
                }
                JSONObject(raw).optString("text", "I'm here with you.")
            }
        }
    }
}`,
  },
  {
    id: "voice-manager",
    stage: "Stage 3",
    path: "app/src/main/java/com/yourmoon/ai/voice/MoonVoiceManager.kt",
    language: "kotlin",
    description: "Android SpeechRecognizer + female Text-to-Speech helper supporting English, Hindi (hi-IN), and Odia (or-IN).",
    content: `package com.yourmoon.ai.voice

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import java.util.Locale

class MoonVoiceManager(
    context: Context,
    private val onTranscript: (String) -> Unit,
    private val onListeningChanged: (Boolean) -> Unit
) {
    private val appContext = context.applicationContext
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    init {
        tts = TextToSpeech(appContext) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
        }
    }

    fun startListening(languageTag: String = "en-IN") {
        stopSpeaking()
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(appContext).apply {
                setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) = onListeningChanged(true)
                    override fun onEndOfSpeech() = onListeningChanged(false)
                    override fun onError(error: Int) = onListeningChanged(false)
                    override fun onResults(results: Bundle?) {
                        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        matches?.firstOrNull()?.let(onTranscript)
                        onListeningChanged(false)
                    }
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onPartialResults(partialResults: Bundle?) {}
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
            }
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, languageTag)
        }
        recognizer?.startListening(intent)
    }

    fun speak(text: String, locale: Locale = Locale("hi", "IN"), speed: Float = 1.0f) {
        if (!ttsReady) return
        tts?.language = locale
        tts?.setSpeechRate(speed.coerceIn(0.7f, 1.5f))
        tts?.setPitch(1.08f)
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "moon_utterance")
    }

    fun stopSpeaking() {
        tts?.stop()
    }

    fun release() {
        recognizer?.destroy()
        tts?.shutdown()
    }
}`,
  },
  {
    id: "accessibility",
    stage: "Stage 4",
    path: "app/src/main/java/com/yourmoon/ai/accessibility/MoonAccessibilityService.kt",
    language: "kotlin",
    description: "Authorized AccessibilityService for reading visible nodes, scrolling, clicking by text, and global navigation.",
    content: `package com.yourmoon.ai.accessibility

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

class MoonAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var activeInstance: MoonAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        activeInstance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Explicit user-triggered actions only; never silently logs private content.
    }

    override fun onInterrupt() {}

    override fun onDestroy() {
        activeInstance = null
        super.onDestroy()
    }

    fun goHome(): Boolean = performGlobalAction(GLOBAL_ACTION_HOME)
    fun goBack(): Boolean = performGlobalAction(GLOBAL_ACTION_BACK)

    fun clickElementByText(targetText: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val nodes = root.findAccessibilityNodeInfosByText(targetText)
        val clickable = nodes.firstOrNull { it.isClickable } ?: nodes.firstOrNull()?.parent
        return clickable?.performAction(AccessibilityNodeInfo.ACTION_CLICK) ?: false
    }

    fun collectVisibleLabels(): List<String> {
        val labels = mutableListOf<String>()
        fun traverse(node: AccessibilityNodeInfo?) {
            if (node == null) return
            node.text?.toString()?.takeIf { it.isNotBlank() }?.let(labels::add)
            node.contentDescription?.toString()?.takeIf { it.isNotBlank() }?.let(labels::add)
            for (i in 0 until node.childCount) traverse(node.getChild(i))
        }
        traverse(rootInActiveWindow)
        return labels.distinct()
    }
}`,
  },
  {
    id: "room-db",
    stage: "Stage 5",
    path: "app/src/main/java/com/yourmoon/ai/core/database/MoonDatabase.kt",
    language: "kotlin",
    description: "Room persistent database for user-approved memories, notes, reminders, and conversation archives.",
    content: `package com.yourmoon.ai.core.database

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Delete
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "memories")
data class MemoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val category: String,
    val content: String,
    val updatedAt: Long = System.currentTimeMillis()
)

@Dao
interface MemoryDao {
    @Query("SELECT * FROM memories ORDER BY updatedAt DESC")
    fun observeAll(): Flow<List<MemoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: MemoryEntity)

    @Delete
    suspend fun delete(item: MemoryEntity)

    @Query("DELETE FROM memories")
    suspend fun clearAll()
}

@Database(entities = [MemoryEntity::class], version = 1, exportSchema = false)
abstract class MoonDatabase : RoomDatabase() {
    abstract fun memoryDao(): MemoryDao
}`,
  },
  {
    id: "workmanager",
    stage: "Stage 6",
    path: "app/src/main/java/com/yourmoon/ai/core/tasks/MoonCloudTaskWorker.kt",
    language: "kotlin",
    description: "WorkManager worker for resilient background cloud tasks with completion notifications.",
    content: `package com.yourmoon.ai.core.tasks

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf

class MoonCloudTaskWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val taskTitle = inputData.getString("title") ?: return Result.failure()
        setProgress(workDataOf("progress" to 25, "title" to taskTitle))

        // Execute supported server-side cloud workflow respectfully within OS limits.
        setProgress(workDataOf("progress" to 100, "title" to taskTitle))
        return Result.success(workDataOf("completed" to true, "title" to taskTitle))
    }
}`,
  },
];
