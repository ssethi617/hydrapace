package com.hydrapace.app.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import androidx.glance.appwidget.updateAll
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class HydraPaceWidgetBridgeModule(
    reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "HydraPaceWidgetBridge"

    @ReactMethod
    fun syncSnapshot(json: String, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences(
                WIDGET_PREFS_NAME,
                Context.MODE_PRIVATE
            )
            prefs.edit().putString(WIDGET_SNAPSHOT_KEY, json).commit()

            CoroutineScope(Dispatchers.IO).launch {
                try {
                    HydraPaceGlanceWidget().updateAll(reactApplicationContext)
                    promise.resolve(true)
                } catch (e: Exception) {
                    promise.reject("WIDGET_UPDATE_ERROR", e.message, e)
                }
            }
        } catch (e: Exception) {
            promise.reject("WIDGET_SYNC_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun consumePendingLogs(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences(
                WIDGET_PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val rawPending = prefs.getString(PENDING_LOGS_KEY, null)
            prefs.edit().remove(PENDING_LOGS_KEY).commit()
            promise.resolve(if (rawPending.isNullOrBlank()) "[]" else rawPending)
        } catch (e: Exception) {
            promise.reject("WIDGET_PENDING_READ_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestPinWidget(promise: Promise) {
        try {
            val ctx = reactApplicationContext
            val manager = AppWidgetManager.getInstance(ctx)
            if (!manager.isRequestPinAppWidgetSupported) {
                promise.resolve(false)
                return
            }
            val provider = ComponentName(ctx, HydraPaceWidgetReceiver::class.java)
            val requested = manager.requestPinAppWidget(provider, null, null)
            promise.resolve(requested)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }
}
