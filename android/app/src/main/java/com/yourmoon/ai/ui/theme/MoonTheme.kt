package com.yourmoon.ai.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Maya-inspired pastel light-blue glassmorphism palette for YOUR MOON AI
val MoonBgTop = Color(0xFFEAF3FF)
val MoonBgMid = Color(0xFFDCEBFF)
val MoonBgBottom = Color(0xFFF3ECFF)

val MoonGlass = Color(0xBFFFFFFF)         // Translucent white card
val MoonGlassStrong = Color(0xE6FFFFFF)   // High-clarity white card
val MoonGlassBorder = Color(0xCCFFFFFF)   // Crisp white specular rim
val MoonSoftBlueBorder = Color(0x406090F0)

val MoonNavy = Color(0xFF0F2147)          // Primary typography
val MoonNavySoft = Color(0xFF3A5282)      // Secondary labels
val MoonMuted = Color(0xFF6B7FA6)         // Captions / hints

val MoonBlue = Color(0xFF3B82F6)          // Primary electric pastel blue
val MoonBlueLight = Color(0xFF93C5FD)
val MoonPink = Color(0xFFEC4899)          // Signature pink orb glow
val MoonPinkSoft = Color(0xFFFF8ED0)
val MoonLavender = Color(0xFF8B5CF6)      // Subtle cosmic accent

val MoonSuccess = Color(0xFF10B981)
val MoonWarning = Color(0xFFF59E0B)
val MoonDanger = Color(0xFFEF4444)

private val MoonLightScheme = lightColorScheme(
    primary = MoonBlue,
    secondary = MoonPink,
    tertiary = MoonLavender,
    background = MoonBgTop,
    surface = MoonGlassStrong,
    surfaceVariant = Color(0xFFE8F0FF),
    onPrimary = Color.White,
    onSecondary = Color.White,
    onTertiary = Color.White,
    onBackground = MoonNavy,
    onSurface = MoonNavy,
    onSurfaceVariant = MoonNavySoft,
    error = MoonDanger
)

@Composable
fun YourMoonTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = MoonLightScheme,
        content = content
    )
}
