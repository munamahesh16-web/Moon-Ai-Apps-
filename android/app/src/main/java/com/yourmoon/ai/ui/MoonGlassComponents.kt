package com.yourmoon.ai.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yourmoon.ai.ui.theme.MoonBgBottom
import com.yourmoon.ai.ui.theme.MoonBgMid
import com.yourmoon.ai.ui.theme.MoonBgTop
import com.yourmoon.ai.ui.theme.MoonBlue
import com.yourmoon.ai.ui.theme.MoonGlass
import com.yourmoon.ai.ui.theme.MoonGlassBorder
import com.yourmoon.ai.ui.theme.MoonGlassStrong
import com.yourmoon.ai.ui.theme.MoonNavy
import com.yourmoon.ai.ui.theme.MoonPink
import com.yourmoon.ai.ui.theme.MoonSuccess
import com.yourmoon.ai.ui.theme.MoonWarning
import java.util.Calendar

@Composable
fun PastelMoonBackground(content: @Composable () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(MoonBgTop, MoonBgMid, MoonBgBottom)
                )
            )
    ) {
        content()
    }
}

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 22.dp,
    strong: Boolean = false,
    padding: Dp = 14.dp,
    onClick: (() -> Unit)? = null,
    content: @Composable () -> Unit
) {
    val shape = RoundedCornerShape(cornerRadius)
    val baseModifier = modifier
        .shadow(
            elevation = 8.dp,
            shape = shape,
            ambientColor = MoonBlue.copy(alpha = 0.16f),
            spotColor = MoonBlue.copy(alpha = 0.18f)
        )
    Surface(
        modifier = if (onClick != null) baseModifier.clickable(onClick = onClick) else baseModifier,
        shape = shape,
        color = if (strong) MoonGlassStrong else MoonGlass,
        border = BorderStroke(1.dp, MoonGlassBorder)
    ) {
        Column(
            modifier = Modifier.padding(padding),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            content()
        }
    }
}

@Composable
fun CircularGlassButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    badgeDot: Boolean = false,
    content: @Composable () -> Unit
) {
    Box(modifier = modifier) {
        Surface(
            modifier = Modifier
                .size(42.dp)
                .shadow(
                    elevation = 6.dp,
                    shape = CircleShape,
                    ambientColor = MoonBlue.copy(alpha = 0.18f),
                    spotColor = MoonBlue.copy(alpha = 0.18f)
                )
                .clickable(onClick = onClick),
            shape = CircleShape,
            color = MoonGlassStrong,
            border = BorderStroke(1.dp, Color.White)
        ) {
            Box(contentAlignment = Alignment.Center) {
                content()
            }
        }
        if (badgeDot) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .size(10.dp)
                    .background(MoonPink, CircleShape)
            )
        }
    }
}

@Composable
fun StatusPillRow(
    label: String,
    active: Boolean,
    activeText: String = "ACTIVE",
    offText: String = "OFF"
) {
    val accent = if (active) MoonSuccess else MoonWarning
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(text = label, color = MoonNavy, fontSize = 13.sp, modifier = Modifier.weight(1f))
        Surface(
            color = accent.copy(alpha = 0.15f),
            shape = RoundedCornerShape(999.dp),
            border = BorderStroke(1.dp, accent.copy(alpha = 0.35f))
        ) {
            Text(
                text = if (active) activeText else offText,
                color = accent,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
            )
        }
    }
}

fun greetingForCurrentTime(nickname: String): String {
    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    val prefix = when (hour) {
        in 4..11 -> "Good Morning"
        in 12..16 -> "Good Afternoon"
        in 17..20 -> "Good Evening"
        else -> "Good Night"
    }
    return "$prefix, ${nickname.ifBlank { "Friend" }}"
}

fun evaluateSimpleCalc(a: Double, b: Double, op: String): String {
    val res = when (op) {
        "+" -> a + b
        "-" -> a - b
        "×" -> a * b
        "÷" -> if (b == 0.0) return "Cannot divide by 0" else a / b
        else -> return "0"
    }
    return if (res == res.toLong().toDouble()) res.toLong().toString() else "%.4f".format(res).trimEnd('0').trimEnd('.')
}
