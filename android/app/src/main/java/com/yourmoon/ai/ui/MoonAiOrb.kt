package com.yourmoon.ai.ui

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yourmoon.ai.ui.theme.MoonBlue
import com.yourmoon.ai.ui.theme.MoonLavender
import com.yourmoon.ai.ui.theme.MoonNavy
import com.yourmoon.ai.ui.theme.MoonPink
import com.yourmoon.ai.ui.theme.MoonPinkSoft
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

enum class MoonOrbState(val label: String) {
    IDLE("Tap to talk"),
    LISTENING("Listening..."),
    THINKING("Thinking..."),
    SPEAKING("Speaking...")
}

private data class NeuralNode(
    val angleOffset: Float,
    val radiusRatio: Float,
    val speedFactor: Float,
    val sizeDp: Float
)

@Composable
fun MoonAiOrb(
    state: MoonOrbState,
    modifier: Modifier = Modifier,
    size: Dp = 196.dp,
    onClick: () -> Unit = {}
) {
    val transition = rememberInfiniteTransition(label = "moon_orb")

    val rotationDuration = when (state) {
        MoonOrbState.IDLE -> 14000
        MoonOrbState.LISTENING -> 5000
        MoonOrbState.THINKING -> 2600
        MoonOrbState.SPEAKING -> 6000
    }
    val orbitAngle by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = rotationDuration, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "orbit_angle"
    )

    val pulseDuration = when (state) {
        MoonOrbState.IDLE -> 2800
        MoonOrbState.LISTENING -> 750
        MoonOrbState.THINKING -> 1000
        MoonOrbState.SPEAKING -> 550
    }
    val pulse by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = if (state == MoonOrbState.IDLE) 1.04f else 1.11f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = pulseDuration, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse"
    )

    val nodes = remember {
        listOf(
            NeuralNode(0f, 0.31f, 1.0f, 4.2f),
            NeuralNode(52f, 0.37f, -0.8f, 3.2f),
            NeuralNode(110f, 0.29f, 1.3f, 3.8f),
            NeuralNode(165f, 0.36f, -1.1f, 2.8f),
            NeuralNode(215f, 0.32f, 0.9f, 4.0f),
            NeuralNode(268f, 0.38f, -1.2f, 3.0f),
            NeuralNode(318f, 0.30f, 1.1f, 3.5f)
        )
    }

    val interactionSource = remember { MutableInteractionSource() }

    Box(
        modifier = modifier
            .size(size)
            .clickable(interactionSource = interactionSource, indication = null, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.size(size)) {
            val center = Offset(this.size.width / 2f, this.size.height / 2f)
            val maxR = this.size.minDimension / 2f

            // 1. Soft pastel pink-blue outer ambient glow
            val haloAlpha = when (state) {
                MoonOrbState.IDLE -> 0.28f
                MoonOrbState.LISTENING -> 0.45f
                MoonOrbState.THINKING -> 0.42f
                MoonOrbState.SPEAKING -> 0.48f
            }
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        MoonPinkSoft.copy(alpha = haloAlpha),
                        MoonBlue.copy(alpha = haloAlpha * 0.55f),
                        Color.Transparent
                    ),
                    center = center,
                    radius = maxR * 0.98f * pulse.coerceAtMost(1.02f)
                ),
                radius = maxR,
                center = center
            )

            // 2. Ripple ring for active states (Listening / Speaking / Thinking)
            if (state != MoonOrbState.IDLE) {
                drawCircle(
                    color = if (state == MoonOrbState.LISTENING) {
                        MoonPink.copy(alpha = 0.32f)
                    } else {
                        MoonBlue.copy(alpha = 0.28f)
                    },
                    radius = maxR * 0.78f * pulse.coerceAtMost(1.08f),
                    center = center,
                    style = Stroke(width = 2.5.dp.toPx())
                )
            }

            // 3. Glowing pink-to-blue outer ring
            val ringRadius = maxR * 0.67f
            val sweepColors = when (state) {
                MoonOrbState.THINKING -> listOf(MoonBlue, MoonPink, MoonLavender, Color.White, MoonBlue)
                MoonOrbState.LISTENING -> listOf(MoonPink, MoonPinkSoft, MoonBlue, MoonPink)
                MoonOrbState.SPEAKING -> listOf(MoonLavender, MoonPink, MoonBlue, MoonLavender)
                MoonOrbState.IDLE -> listOf(MoonPinkSoft, MoonBlue.copy(alpha = 0.85f), MoonLavender, MoonPinkSoft)
            }
            val startRad = (orbitAngle * PI / 180.0).toFloat()
            drawCircle(
                brush = Brush.linearGradient(
                    colors = sweepColors,
                    start = Offset(
                        center.x + cos(startRad) * ringRadius,
                        center.y + sin(startRad) * ringRadius
                    ),
                    end = Offset(
                        center.x - cos(startRad) * ringRadius,
                        center.y - sin(startRad) * ringRadius
                    )
                ),
                radius = ringRadius,
                center = center,
                style = Stroke(width = 5.dp.toPx(), cap = StrokeCap.Round)
            )

            // 4. Translucent glass core sphere
            val coreR = maxR * 0.60f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.96f),
                        Color(0xFFE7F1FF).copy(alpha = 0.92f),
                        Color(0xFFCCE2FF).copy(alpha = 0.86f)
                    ),
                    center = Offset(center.x - coreR * 0.22f, center.y - coreR * 0.25f),
                    radius = coreR * 1.45f
                ),
                radius = coreR,
                center = center
            )

            // Specular white glass rim
            drawCircle(
                color = Color.White.copy(alpha = 0.88f),
                radius = coreR,
                center = center,
                style = Stroke(width = 1.5.dp.toPx())
            )

            // 5. Moving neural-network particles & connecting lines
            val positions = nodes.map { node ->
                val deg = node.angleOffset + orbitAngle * node.speedFactor
                val rad = deg * PI / 180.0
                val rr = this.size.minDimension * node.radiusRatio
                Offset(
                    x = center.x + (cos(rad) * rr).toFloat(),
                    y = center.y + (sin(rad) * rr).toFloat()
                )
            }
            for (i in positions.indices) {
                val a = positions[i]
                val b = positions[(i + 1) % positions.size]
                val c = positions[(i + 2) % positions.size]
                drawLine(
                    color = MoonBlue.copy(alpha = 0.22f),
                    start = a,
                    end = b,
                    strokeWidth = 1.2.dp.toPx()
                )
                drawLine(
                    color = MoonPink.copy(alpha = 0.16f),
                    start = a,
                    end = c,
                    strokeWidth = 1.dp.toPx()
                )
                drawCircle(
                    color = if (i % 2 == 0) MoonPink.copy(alpha = 0.8f) else MoonBlue.copy(alpha = 0.85f),
                    radius = nodes[i].sizeDp.dp.toPx(),
                    center = a
                )
            }

            // 6. Central glowing crescent moon emblem
            val moonPath = Path().apply {
                val mr = coreR * 0.42f
                val cx = center.x
                val cy = center.y - coreR * 0.08f
                addOval(
                    androidx.compose.ui.geometry.Rect(
                        left = cx - mr,
                        top = cy - mr,
                        right = cx + mr,
                        bottom = cy + mr
                    )
                )
            }
            val cutPath = Path().apply {
                val mr = coreR * 0.35f
                val cx = center.x + coreR * 0.18f
                val cy = center.y - coreR * 0.16f
                addOval(
                    androidx.compose.ui.geometry.Rect(
                        left = cx - mr,
                        top = cy - mr,
                        right = cx + mr,
                        bottom = cy + mr
                    )
                )
            }
            val crescent = Path.combine(androidx.compose.ui.graphics.PathOperation.Difference, moonPath, cutPath)
            drawPath(
                path = crescent,
                brush = Brush.linearGradient(
                    colors = listOf(MoonBlue, MoonLavender, MoonPink),
                    start = Offset(center.x - coreR * 0.4f, center.y - coreR * 0.4f),
                    end = Offset(center.x + coreR * 0.4f, center.y + coreR * 0.4f)
                )
            )
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(modifier = Modifier.size(66.dp))
            Text(
                text = state.label,
                color = MoonNavy.copy(alpha = 0.72f),
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}
