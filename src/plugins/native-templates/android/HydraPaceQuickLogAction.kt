package com.hydrapace.app.widget

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.updateAll
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.math.max
import kotlin.math.roundToInt
import org.json.JSONArray
import org.json.JSONObject

class HydraPaceQuickLogAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters
    ) {
        val prefs = context.getSharedPreferences(WIDGET_PREFS_NAME, Context.MODE_PRIVATE)
        val rawSnapshot = prefs.getString(WIDGET_SNAPSHOT_KEY, null)
        val snapshotJson = try {
            if (!rawSnapshot.isNullOrBlank()) JSONObject(rawSnapshot) else JSONObject()
        } catch (_: Exception) {
            JSONObject()
        }

        val state = resolveLiveWidgetState(context, rawSnapshot)
        val rawVolumeMl = state.primaryContainerMl
        val id = "widget-${System.currentTimeMillis()}-${(1000..9999).random()}"
        val timestamp = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
            .apply { timeZone = TimeZone.getTimeZone("UTC") }
            .format(Date())

        val insertedIntoDb = insertDrinkLogIntoSqlite(
            context = context,
            id = id,
            timestamp = timestamp,
            rawVolumeMl = rawVolumeMl
        )

        val editor = prefs.edit()
        if (!insertedIntoDb) {
            val existingPendingRaw = prefs.getString(PENDING_LOGS_KEY, null)
            val pendingArray = try {
                if (!existingPendingRaw.isNullOrBlank()) {
                    JSONArray(existingPendingRaw)
                } else {
                    JSONArray()
                }
            } catch (_: Exception) {
                JSONArray()
            }
            val pendingEntry = JSONObject().apply {
                put("id", id)
                put("timestamp", timestamp)
                put("rawVolumeMl", rawVolumeMl)
                put("beverageType", "water")
            }
            pendingArray.put(pendingEntry)
            editor.putString(PENDING_LOGS_KEY, pendingArray.toString())
        }

        val nextEffectiveMl = state.effectiveVolumeMl + rawVolumeMl
        val safeGoalMl = state.goalMl.coerceAtLeast(1)
        val nextPercent = ((nextEffectiveMl.toDouble() / safeGoalMl.toDouble()) * 100.0)
            .roundToInt()
            .coerceIn(0, 100)
        val nextRemainingMl = max(0, state.activeWindowRemainingMl - rawVolumeMl)

        snapshotJson.apply {
            put("updatedAt", timestamp)
            put("effectiveVolumeMl", nextEffectiveMl)
            put("goalMl", safeGoalMl)
            put("percentComplete", nextPercent)
            put("primaryContainerMl", rawVolumeMl)
            put("unit", state.unit)
            put("activeWindowLabel", state.activeWindowLabel)
            put("activeWindowRemainingMl", nextRemainingMl)
            put("cutoffTime", state.cutoffTime)
            put("isSleepMode", state.isSleepMode)
            put("streakDays", state.streakDays)
            put("fishTier", state.fishTier)
            put("tankTheme", state.tankTheme)
        }

        editor.putString(WIDGET_SNAPSHOT_KEY, snapshotJson.toString())
        editor.commit()

        HydraPaceGlanceWidget().updateAll(context)
    }

    private fun insertDrinkLogIntoSqlite(
        context: Context,
        id: String,
        timestamp: String,
        rawVolumeMl: Int
    ): Boolean {
        val dbFile = File(context.filesDir, "SQLite/hydrapace.db")
        if (!dbFile.exists()) return false

        var db: SQLiteDatabase? = null
        return try {
            db = SQLiteDatabase.openDatabase(
                dbFile.absolutePath,
                null,
                SQLiteDatabase.OPEN_READWRITE
            )
            val values = ContentValues().apply {
                put("id", id)
                put("timestamp", timestamp)
                put("beverage_type", "water")
                put("raw_volume_ml", rawVolumeMl)
                put("multiplier", 1.0)
                put("effective_volume_ml", rawVolumeMl)
                put("source", "widget")
                putNull("external_sync_id")
            }
            db.insertOrThrow("drink_logs", null, values)
            true
        } catch (_: Exception) {
            false
        } finally {
            try {
                db?.close()
            } catch (_: Exception) {
                // Ignore close error after DB transaction attempt.
            }
        }
    }
}
