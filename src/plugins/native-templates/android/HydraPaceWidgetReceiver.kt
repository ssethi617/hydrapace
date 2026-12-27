// Android Jetpack Glance AppWidget template for HydraPace.
// Reads JSON written by src/data/widgetSnapshot.ts under key "hydrapace_widget_snapshot".

package com.hydrapace.app.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.provideContent
import androidx.glance.layout.Column
import androidx.glance.layout.Spacer
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import org.json.JSONObject

data class WidgetState(
    val percentComplete: Int,
    val volumeLabel: String,
    val windowLabel: String,
    val cutoffTime: String
)

class HydraPaceGlanceWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val prefs = context.getSharedPreferences("hydrapace_widget_prefs", Context.MODE_PRIVATE)
        val raw = prefs.getString("hydrapace_widget_snapshot", null)
        val state = if (raw != null) {
            val json = JSONObject(raw)
            WidgetState(
                percentComplete = json.optInt("percentComplete", 0),
                volumeLabel = "${json.optInt("effectiveVolumeMl", 0)} / ${json.optInt("goalMl", 2400)} ${json.optString("unit", "ml")}",
                windowLabel = json.optString("activeWindowLabel", "Morning"),
                cutoffTime = json.optString("cutoffTime", "21:00")
            )
        } else {
            WidgetState(0, "0 / 2400 ml", "Morning", "21:00")
        }

        provideContent {
            HydraPaceWidgetBody(state)
        }
    }

    @Composable
    private fun HydraPaceWidgetBody(state: WidgetState) {
        Column(modifier = GlanceModifier.padding(14.dp)) {
            Text(
                text = "${state.percentComplete}%",
                style = TextStyle(fontSize = 26.sp, fontWeight = FontWeight.Bold)
            )
            Text(text = state.volumeLabel, style = TextStyle(fontSize = 12.sp))
            Spacer(modifier = GlanceModifier.height(6.dp))
            Text(
                text = "${state.windowLabel} · Cutoff ${state.cutoffTime}",
                style = TextStyle(fontSize = 11.sp)
            )
        }
    }
}

class HydraPaceWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = HydraPaceGlanceWidget()
}
