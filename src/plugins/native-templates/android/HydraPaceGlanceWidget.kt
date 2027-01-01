// Android Jetpack Glance AppWidget for HydraPace.
// Reads JSON written by src/data/widgetSnapshot.ts under key "hydrapace_widget_snapshot".

package com.hydrapace.app.widget

import android.content.Context
import android.content.Intent
import android.database.sqlite.SQLiteDatabase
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
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

internal const val WIDGET_PREFS_NAME = "hydrapace_widget_prefs"
internal const val WIDGET_SNAPSHOT_KEY = "hydrapace_widget_snapshot"
internal const val PENDING_LOGS_KEY = "hydrapace_pending_widget_logs"
internal const val ML_PER_OZ = 29.5735295625
private const val MORNING_WINDOW_SHARE = 0.4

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
    val fishTier: String,
    val tankTheme: String
)

private data class WidgetThemePalette(
    val accent: Color,
    val textSecondary: Color,
    val trackColor: Color,
    val waterFillActive: Color,
    val waterFillSurface: Color,
    val emptySegment: Color,
    val buttonBg: Color,
    val buttonFg: Color,
    val surfaceTint: Color?
)

internal fun normalizeTankTheme(raw: String?): String = when (raw) {
    "glacier" -> "glacier"
    "zen" -> "zen"
    else -> "reef"
}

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
    fishTier = "base",
    tankTheme = "reef"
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
            fishTier = json.optString("fishTier", "base").ifBlank { "base" },
            tankTheme = normalizeTankTheme(json.optString("tankTheme", "reef"))
        )
    } catch (_: Exception) {
        defaultWidgetState()
    }
}

private fun parseLocalDateFromIso(rawIso: String?, zoneId: ZoneId): LocalDate? {
    if (rawIso.isNullOrBlank()) return null
    return try {
        OffsetDateTime.parse(rawIso).atZoneSameInstant(zoneId).toLocalDate()
    } catch (_: Exception) {
        try {
            Instant.parse(rawIso).atZone(zoneId).toLocalDate()
        } catch (_: Exception) {
            try {
                LocalDate.parse(rawIso.take(10))
            } catch (_: Exception) {
                null
            }
        }
    }
}

private fun queryTodaySqliteEffectiveMl(
    context: Context,
    today: LocalDate,
    zoneId: ZoneId
): Int {
    val dbFile = File(context.filesDir, "SQLite/hydrapace.db")
    if (!dbFile.exists()) return 0

    var db: SQLiteDatabase? = null
    return try {
        db = SQLiteDatabase.openDatabase(
            dbFile.absolutePath,
            null,
            SQLiteDatabase.OPEN_READONLY
        )
        val minDate = today.minusDays(1).toString()
        val maxDate = today.plusDays(1).toString()
        db.rawQuery(
            "SELECT timestamp, effective_volume_ml FROM drink_logs " +
                "WHERE substr(timestamp, 1, 10) >= ? AND substr(timestamp, 1, 10) <= ?",
            arrayOf(minDate, maxDate)
        ).use { cursor ->
            var signedSum = 0
            while (cursor.moveToNext()) {
                val timestamp = cursor.getString(0)
                val effectiveMl = cursor.getInt(1)
                if (parseLocalDateFromIso(timestamp, zoneId) == today) {
                    signedSum += effectiveMl
                }
            }
            signedSum
        }
    } catch (_: Exception) {
        0
    } finally {
        try {
            db?.close()
        } catch (_: Exception) {
            // Ignore close error after read-only query attempt.
        }
    }
}

private fun queryTodayPendingEffectiveMl(
    context: Context,
    today: LocalDate,
    zoneId: ZoneId
): Int {
    val prefs = context.getSharedPreferences(WIDGET_PREFS_NAME, Context.MODE_PRIVATE)
    val rawPending = prefs.getString(PENDING_LOGS_KEY, null)
    if (rawPending.isNullOrBlank()) return 0

    return try {
        val pendingArray = JSONArray(rawPending)
        var total = 0
        for (index in 0 until pendingArray.length()) {
            val item = pendingArray.optJSONObject(index) ?: continue
            val timestamp = item.optString("timestamp", "")
            val rawVolumeMl = item.optInt("rawVolumeMl", 0)
            if (rawVolumeMl > 0 && parseLocalDateFromIso(timestamp, zoneId) == today) {
                total += rawVolumeMl
            }
        }
        total
    } catch (_: Exception) {
        0
    }
}

internal fun resolveLiveWidgetState(
    context: Context,
    rawSnapshot: String?
): HydraPaceWidgetState {
    val parsed = parseWidgetSnapshotJson(rawSnapshot)
    val zoneId = ZoneId.systemDefault()
    val today = LocalDate.now(zoneId)
    val updatedAtRaw = try {
        if (!rawSnapshot.isNullOrBlank()) {
            JSONObject(rawSnapshot).optString("updatedAt", "")
        } else {
            ""
        }
    } catch (_: Exception) {
        ""
    }

    val snapshotDate = parseLocalDateFromIso(updatedAtRaw, zoneId)
    if (snapshotDate == today) {
        return parsed
    }

    val todaySignedDbMl = queryTodaySqliteEffectiveMl(context, today, zoneId)
    val todayPendingMl = queryTodayPendingEffectiveMl(context, today, zoneId)
    val todayEffectiveMl = (todaySignedDbMl + todayPendingMl).coerceAtLeast(0)
    val safeGoalMl = parsed.goalMl.coerceAtLeast(1)
    val percentComplete = ((todayEffectiveMl.toDouble() / safeGoalMl.toDouble()) * 100.0)
        .roundToInt()
        .coerceIn(0, 100)
    val morningTargetMl = (safeGoalMl * MORNING_WINDOW_SHARE).roundToInt().coerceAtLeast(0)
    val activeWindowRemainingMl = (morningTargetMl - todayEffectiveMl).coerceAtLeast(0)

    return parsed.copy(
        percentComplete = percentComplete,
        effectiveVolumeMl = todayEffectiveMl,
        activeWindowLabel = "Morning",
        activeWindowRemainingMl = activeWindowRemainingMl,
        isSleepMode = false
    )
}

private fun resolveThemePalette(state: HydraPaceWidgetState): WidgetThemePalette {
    val isGoldenKoi = !state.isSleepMode && state.fishTier == "golden_koi"
    return when (normalizeTankTheme(state.tankTheme)) {
        "glacier" -> WidgetThemePalette(
            accent = if (isGoldenKoi) Color(0xFFFACC15) else Color(0xFF7DD3FC),
            textSecondary = if (state.isSleepMode) Color(0xFF94A3B8) else Color(0xFFBAE6FD),
            trackColor = Color(0xFF0F2D4A),
            waterFillActive = if (state.isSleepMode) Color(0xFF1E3A5F) else Color(0xFF0284C7),
            waterFillSurface = if (state.isSleepMode) Color(0xFF7DD3FC) else Color(0xFFE0F2FE),
            emptySegment = Color(0xFF0B2238),
            buttonBg = if (state.isSleepMode) Color(0xFF0369A1) else Color(0xFF38BDF8),
            buttonFg = if (state.isSleepMode) Color(0xFFE2E8F0) else Color(0xFF030914),
            surfaceTint = Color(0x18BAE6FD)
        )
        "zen" -> WidgetThemePalette(
            accent = if (isGoldenKoi) Color(0xFFFACC15) else Color(0xFF2DD4BF),
            textSecondary = if (state.isSleepMode) Color(0xFF94A3B8) else Color(0xFF5EEAD4),
            trackColor = Color(0xFF0B2E2F),
            waterFillActive = if (state.isSleepMode) Color(0xFF115E59) else Color(0xFF0D9488),
            waterFillSurface = if (state.isSleepMode) Color(0xFF5EEAD4) else Color(0xFF99F6E4),
            emptySegment = Color(0xFF0A2426),
            buttonBg = if (state.isSleepMode) Color(0xFF0F766E) else Color(0xFF14B8A6),
            buttonFg = if (state.isSleepMode) Color(0xFFE2E8F0) else Color(0xFF030914),
            surfaceTint = Color(0x142DD4BF)
        )
        else -> WidgetThemePalette(
            accent = when {
                state.isSleepMode -> Color(0xFF38BDF8)
                isGoldenKoi -> Color(0xFFFACC15)
                else -> Color(0xFF22D3EE)
            },
            textSecondary = if (state.isSleepMode) Color(0xFF94A3B8) else Color(0xFF67E8F9),
            trackColor = Color(0xFF0E2942),
            waterFillActive = if (state.isSleepMode) Color(0xFF155E75) else Color(0xFF0891B2),
            waterFillSurface = if (state.isSleepMode) Color(0xFF38BDF8) else Color(0xFF67E8F9),
            emptySegment = Color(0xFF0B1F33),
            buttonBg = if (state.isSleepMode) Color(0xFF0E7490) else Color(0xFF06B6D4),
            buttonFg = if (state.isSleepMode) Color(0xFFE2E8F0) else Color(0xFF030914),
            surfaceTint = null
        )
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
        val state = resolveLiveWidgetState(context, prefs.getString(WIDGET_SNAPSHOT_KEY, null))

        provideContent {
            HydraPaceWidgetContent(state = state)
        }
    }

    @Composable
    private fun HydraPaceWidgetContent(state: HydraPaceWidgetState) {
        val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse("hydrapace://")).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }

        val palette = resolveThemePalette(state)
        val textPrimary = if (state.isSleepMode) Color(0xFFCBD5E1) else Color(0xFFF8FAFC)
        val textMuted = Color(0xFF94A3B8)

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
        val innerModifier = GlanceModifier
            .fillMaxSize()
            .let { base ->
                if (palette.surfaceTint != null) {
                    base.background(ColorProvider(palette.surfaceTint)).cornerRadius(20.dp)
                } else {
                    base
                }
            }
            .clickable(actionStartActivity(launchIntent))
            .padding(14.dp)

        Box(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(ImageProvider(R.drawable.widget_bg_aquarium))
                .cornerRadius(20.dp)
        ) {
            Column(modifier = innerModifier) {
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

                // Center: bold luminous percentage + active pacing readout + themed progress bar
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
                                color = ColorProvider(palette.textSecondary),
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
                    color = ColorProvider(palette.accent),
                    backgroundColor = ColorProvider(palette.trackColor)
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
                                isCrest -> palette.waterFillSurface
                                isFilled -> palette.waterFillActive
                                else -> palette.emptySegment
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
                            backgroundColor = ColorProvider(palette.buttonBg),
                            contentColor = ColorProvider(palette.buttonFg)
                        ),
                        modifier = GlanceModifier.cornerRadius(999.dp)
                    )
                }
            }
        }
    }
}
