// Native SwiftUI WidgetKit & Live Activity template for Continuous Native Generation.
// Attach this target via an Xcode widget extension using App Group: group.com.hydrapace.app
// Reads JSON written by src/data/widgetSnapshot.ts under key "hydrapace_widget_snapshot".

import WidgetKit
import SwiftUI

struct HydraPaceSnapshot: Codable {
    let updatedAt: String
    let effectiveVolumeMl: Int
    let goalMl: Int
    let percentComplete: Int
    let primaryContainerMl: Int
    let unit: String
    let activeWindowLabel: String
    let activeWindowRemainingMl: Int
    let nextReminderTime: String?
    let cutoffTime: String
    let paceState: String
}

struct HydraPaceEntry: TimelineEntry {
    let date: Date
    let snapshot: HydraPaceSnapshot
}

struct HydraPaceProvider: TimelineProvider {
    private let appGroup = "group.com.hydrapace.app"
    private let key = "hydrapace_widget_snapshot"

    func placeholder(in context: Context) -> HydraPaceEntry {
        HydraPaceEntry(
            date: Date(),
            snapshot: HydraPaceSnapshot(
                updatedAt: "",
                effectiveVolumeMl: 1250,
                goalMl: 2450,
                percentComplete: 51,
                primaryContainerMl: 750,
                unit: "ml",
                activeWindowLabel: "Afternoon",
                activeWindowRemainingMl: 450,
                nextReminderTime: "2:15 PM",
                cutoffTime: "9:00 PM",
                paceState: "on_track"
            )
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (HydraPaceEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HydraPaceEntry>) -> Void) {
        let entry = loadEntry()
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }

    private func loadEntry() -> HydraPaceEntry {
        if let defaults = UserDefaults(suiteName: appGroup),
           let raw = defaults.string(forKey: key),
           let data = raw.data(using: .utf8),
           let decoded = try? JSONDecoder().decode(HydraPaceSnapshot.self, from: data) {
            return HydraPaceEntry(date: Date(), snapshot: decoded)
        }
        return placeholder(in: Context())
    }
}

struct HydraPaceWidgetEntryView: View {
    var entry: HydraPaceProvider.Entry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("\(entry.snapshot.percentComplete)%")
                    .font(.system(size: 28, weight: .bold, design: .rounded))
                    .foregroundColor(Color(red: 0.01, green: 0.52, blue: 0.78))
                Spacer()
                Text(entry.snapshot.activeWindowLabel)
                    .font(.caption.weight(.semibold))
                    .foregroundColor(.secondary)
            }
            Text("\(entry.snapshot.effectiveVolumeMl) / \(entry.snapshot.goalMl) \(entry.snapshot.unit)")
                .font(.caption2.monospacedDigit())
                .foregroundColor(.secondary)
            Spacer()
            if let next = entry.snapshot.nextReminderTime {
                Text("Next: \(next) · Cutoff \(entry.snapshot.cutoffTime)")
                    .font(.caption2)
                    .foregroundColor(.secondary)
            } else {
                Text("Cutoff \(entry.snapshot.cutoffTime)")
                    .font(.caption2)
                    .foregroundColor(.secondary)
            }
        }
        .padding(12)
    }
}
