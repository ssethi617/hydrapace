// Android Jetpack Glance AppWidget for HydraPace.
// Reads JSON written by src/data/widgetSnapshot.ts under key "hydrapace_widget_snapshot".

package com.hydrapace.app.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.Button
import androidx.glance.ButtonDefaults
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.hydrapace.app.R
import kotlin.math.roundToInt
import org.json.JSONObject

internal const val WIDGET_PREFS_NAME = "hydrapace_widget_prefs"
internal const val WIDGET_SNAPSHOT_KEY = "hydrapace_widget_snapshot"
internal const val PENDING_LOGS_KEY = "hydrapace_pending_widget_logs"
internal const val ML_PER_OZ = 29.5735295625

internal data class HydraPaceWidgetState(
    val percentComplete: Int,
    val effectiveVolumeMl: Int,
    val goalMl: Int,
    val primaryContainerMl: Int,
    val unit: String,
    val activeWindowLabel: String,
    val activeWindowRemainingMl: Int,
    val cutoffTime: String,
    val isSleepMode: Boolean,
    val streakDays: Int,
    val fishTier: String
)

internal fun defaultWidgetState(): HydraPaceWidgetState = HydraPaceWidgetState(
    percentComplete = 0,
    effectiveVolumeMl = 0,
    goalMl = 2400,
    primaryContainerMl = 750,
    unit = "ml",
    activeWindowLabel = "Morning",
    activeWindowRemainingMl = 720,
    cutoffTime = "9:00 PM",
    isSleepMode = false,
    streakDays = 0,
    fishTier = "base"
)

internal fun parseWidgetSnapshotJson(raw: String?): HydraPaceWidgetState {
    if (raw.isNullOrBlank()) return defaultWidgetState()
    return try {
        val json = JSONObject(raw)
        val goalMl = json.optInt("goalMl", 2400).coerceAtLeast(1)
        val effectiveVolumeMl = json.optInt("effectiveVolumeMl", 0).coerceAtLeast(0)
        val fallbackPercent = ((effectiveVolumeMl.toDouble() / goalMl.toDouble()) * 100.0)
            .roundToInt()
            .coerceIn(0, 100)
        HydraPaceWidgetState(
            percentComplete = json.optInt("percentComplete", fallbackPercent).coerceIn(0, 100),
            effectiveVolumeMl = effectiveVolumeMl,
            goalMl = goalMl,
            primaryContainerMl = json.optInt("primaryContainerMl", 750).coerceAtLeast(50),
            unit = if (json.optString("unit", "ml") == "oz") "oz" else "ml",
            activeWindowLabel = json.optString("activeWindowLabel", "Morning")
                .ifBlank { "Morning" },
            activeWindowRemainingMl = json.optInt("activeWindowRemainingMl", 0).coerceAtLeast(0),
            cutoffTime = json.optString("cutoffTime", "9:00 PM").ifBlank { "9:00 PM" },
            isSleepMode = json.optBoolean("isSleepMode", false),
            streakDays = json.optInt("streakDays", 0).coerceAtLeast(0),
            fishTier = json.optString("fishTier", "base").ifBlank { "base" }
        )
    } catch (_: Exception) {
        defaultWidgetState()
    }
}

internal fun formatWidgetVolume(volumeMl: Int, unit: String): String {
    return if (unit == "oz") {
        "${(volumeMl / ML_PER_OZ).roundToInt()}oz"
    } else {
        "${volumeMl}ml"
    }
}

class HydraPaceGlanceWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val prefs = context.getSharedPreferences(WIDGET_PREFS_NAME, Context.MODE_PRIVATE)
        val state = parseWidgetSnapshotJson(prefs.getString(WIDGET_SNAPSHOT_KEY, null))

        provideContent {
            HydraPaceWidgetContent(state = state)
        }
    }

    @Composable
    private fun HydraPaceWidgetContent(state: HydraPaceWidgetState) {
        val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse("hydrapace://")).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }

        val accentCyan = when {
            state.isSleepMode -> Color(0xFF38BDF8)
            state.fishTier == "golden_koi" -> Color(0xFFFACC15)
            else -> Color(0xFF22D3EE)
        }
        val textPrimary = if (state.isSleepMode) Color(0xFFCBD5E1) else Color(0xFFF8FAFC)
        val textSecondary = if (state.isSleepMode) Color(0xFF94A3B8) else Color(0xFF67E8F9)
        val textMuted = Color(0xFF94A3B8)
        val trackColor = Color(0xFF0E2942)
        val waterFillActive = if (state.isSleepMode) Color(0xFF155E75) else Color(0xFF0891B2)
        val waterFillSurface = if (state.isSleepMode) Color(0xFF38BDF8) else Color(0xFF67E8F9)
        val buttonBg = if (state.isSleepMode) Color(0xFF0E7490) else Color(0xFF06B6D4)
        val buttonFg = if (state.isSleepMode) Color(0xFFE2E8F0) else Color(0xFF030914)

        val primaryLabel = formatWidgetVolume(state.primaryContainerMl, state.unit)
        val remainingLabel = formatWidgetVolume(state.activeWindowRemainingMl, state.unit)
        val consumedLabel = formatWidgetVolume(state.effectiveVolumeMl, state.unit)
        val goalLabel = formatWidgetVolume(state.goalMl, state.unit)
        val pacingCopy = when {
            state.isSleepMode -> "${state.activeWindowLabel} · Sleep"
            state.percentComplete >= 100 && state.activeWindowRemainingMl <= 0 ->
                "${state.activeWindowLabel}: Goal met"
            state.activeWindowRemainingMl <= 0 -> "${state.activeWindowLabel}: On track"
            else -> "${state.activeWindowLabel}: $remainingLabel left"
        }

        val filledSegments = ((state.percentComplete / 20.0).roundToInt()).coerceIn(0, 5)

        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(ImageProvider(R.drawable.widget_bg_aquarium))
                .cornerRadius(20.dp)
                .clickable(actionStartActivity(launchIntent))
                .padding(14.dp)
        ) {
            // Top row: fish glyph + brand + moon icon & cutoff time
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Image(
                    provider = ImageProvider(R.drawable.ic_hydra_fish),
                    contentDescription = "HydraPace aquarium fish",
                    modifier = GlanceModifier.size(18.dp)
                )
                Spacer(modifier = GlanceModifier.width(6.dp))
                Text(
                    text = "HydraPace",
                    style = TextStyle(
                        color = ColorProvider(textPrimary),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
                Spacer(modifier = GlanceModifier.defaultWeight())
                Image(
                    provider = ImageProvider(R.drawable.ic_hydra_moon),
                    contentDescription = "Bedtime cutoff",
                    modifier = GlanceModifier.size(12.dp)
                )
                Spacer(modifier = GlanceModifier.width(4.dp))
                Text(
                    text = "Cutoff ${state.cutoffTime}",
                    style = TextStyle(
                        color = ColorProvider(textMuted),
                        fontSize = 11.sp
                    )
                )
            }

            Spacer(modifier = GlanceModifier.defaultWeight())

            // Center: bold luminous percentage + active pacing readout + cyan progress bar
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                verticalAlignment = Alignment.Bottom
            ) {
                Text(
                    text = "${state.percentComplete}%",
                    style = TextStyle(
                        color = ColorProvider(textPrimary),
                        fontSize = 28.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
                Spacer(modifier = GlanceModifier.width(10.dp))
                Column(modifier = GlanceModifier.defaultWeight()) {
                    Text(
                        text = pacingCopy,
                        style = TextStyle(
                            color = ColorProvider(textSecondary),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                    )
                    Text(
                        text = "$consumedLabel / $goalLabel",
                        style = TextStyle(
                            color = ColorProvider(textMuted),
                            fontSize = 11.sp
                        )
                    )
                }
            }

            Spacer(modifier = GlanceModifier.height(6.dp))

            LinearProgressIndicator(
                progress = (state.percentComplete / 100f).coerceIn(0f, 1f),
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .cornerRadius(999.dp),
                color = ColorProvider(accentCyan),
                backgroundColor = ColorProvider(trackColor)
            )

            Spacer(modifier = GlanceModifier.defaultWeight())

            // Bottom row: compact water fill strip + quick-log pill button
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = GlanceModifier.defaultWeight(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    for (index in 1..5) {
                        val isFilled = index <= filledSegments
                        val isCrest = index == filledSegments && filledSegments > 0
                        val tint = when {
                            isCrest -> waterFillSurface
                            isFilled -> waterFillActive
                            else -> Color(0xFF0B1F33)
                        }
                        Box(
                            modifier = GlanceModifier
                                .width(16.dp)
                                .height(8.dp)
                                .cornerRadius(4.dp)
                                .background(ColorProvider(tint))
                        ) {}
                        if (index < 5) {
                            Spacer(modifier = GlanceModifier.width(3.dp))
                        }
                    }
                    if (state.streakDays > 0) {
                        Spacer(modifier = GlanceModifier.width(6.dp))
                        Text(
                            text = "${state.streakDays}d",
                            style = TextStyle(
                                color = ColorProvider(
                                    if (state.fishTier == "golden_koi") {
                                        Color(0xFFFDE047)
                                    } else {
                                        textMuted
                                    }
                                ),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                        )
                    }
                }
                Spacer(modifier = GlanceModifier.width(8.dp))
                Button(
                    text = "+ $primaryLabel",
                    onClick = actionRunCallback<HydraPaceQuickLogAction>(),
                    colors = ButtonDefaults.buttonColors(
                        backgroundColor = ColorProvider(buttonBg),
                        contentColor = ColorProvider(buttonFg)
                    ),
                    modifier = GlanceModifier.cornerRadius(999.dp)
                )
            }
        }
    }
}
