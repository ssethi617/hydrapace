// Native SwiftUI WidgetKit & AppIntents template for Continuous Native Generation.
// Attach this target via an Xcode widget extension using App Group: group.com.hydrapace.app
// Reads JSON written by src/data/widgetSnapshot.ts under key "hydrapace_widget_snapshot".

import AppIntents
import SwiftUI
import WidgetKit

private let hydraAppGroup = "group.com.hydrapace.app"
private let hydraSnapshotKey = "hydrapace_widget_snapshot"
private let hydraPendingLogsKey = "hydrapace_pending_widget_logs"
private let hydraMlPerOz = 29.5735295625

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
    let streakDays: Int
    let isSleepMode: Bool
    let fishTier: String

    static let placeholder = HydraPaceSnapshot(
        updatedAt: "",
        effectiveVolumeMl: 1560,
        goalMl: 2400,
        percentComplete: 65,
        primaryContainerMl: 750,
        unit: "ml",
        activeWindowLabel: "Afternoon",
        activeWindowRemainingMl: 400,
        nextReminderTime: "2:15 PM",
        cutoffTime: "10 PM",
        paceState: "on_track",
        streakDays: 5,
        isSleepMode: false,
        fishTier: "tetras"
    )

    init(
        updatedAt: String,
        effectiveVolumeMl: Int,
        goalMl: Int,
        percentComplete: Int,
        primaryContainerMl: Int,
        unit: String,
        activeWindowLabel: String,
        activeWindowRemainingMl: Int,
        nextReminderTime: String?,
        cutoffTime: String,
        paceState: String,
        streakDays: Int = 0,
        isSleepMode: Bool = false,
        fishTier: String = "base"
    ) {
        self.updatedAt = updatedAt
        self.effectiveVolumeMl = effectiveVolumeMl
        self.goalMl = goalMl
        self.percentComplete = percentComplete
        self.primaryContainerMl = primaryContainerMl
        self.unit = unit
        self.activeWindowLabel = activeWindowLabel
        self.activeWindowRemainingMl = activeWindowRemainingMl
        self.nextReminderTime = nextReminderTime
        self.cutoffTime = cutoffTime
        self.paceState = paceState
        self.streakDays = streakDays
        self.isSleepMode = isSleepMode
        self.fishTier = fishTier
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        updatedAt = try container.decodeIfPresent(String.self, forKey: .updatedAt) ?? ""
        effectiveVolumeMl = max(
            0,
            try container.decodeIfPresent(Int.self, forKey: .effectiveVolumeMl) ?? 0
        )
        goalMl = max(
            1,
            try container.decodeIfPresent(Int.self, forKey: .goalMl) ?? 2400
        )
        let fallbackPercent = Int(
            min(100, max(0, (Double(effectiveVolumeMl) / Double(goalMl) * 100.0).rounded()))
        )
        percentComplete = min(
            100,
            max(0, try container.decodeIfPresent(Int.self, forKey: .percentComplete) ?? fallbackPercent)
        )
        primaryContainerMl = max(
            50,
            try container.decodeIfPresent(Int.self, forKey: .primaryContainerMl) ?? 750
        )
        let rawUnit = try container.decodeIfPresent(String.self, forKey: .unit) ?? "ml"
        unit = rawUnit == "oz" ? "oz" : "ml"
        activeWindowLabel =
            try container.decodeIfPresent(String.self, forKey: .activeWindowLabel) ?? "Morning"
        activeWindowRemainingMl = max(
            0,
            try container.decodeIfPresent(Int.self, forKey: .activeWindowRemainingMl) ?? 0
        )
        nextReminderTime = try container.decodeIfPresent(String.self, forKey: .nextReminderTime)
        cutoffTime = try container.decodeIfPresent(String.self, forKey: .cutoffTime) ?? "9:00 PM"
        paceState = try container.decodeIfPresent(String.self, forKey: .paceState) ?? "on_track"
        streakDays = max(0, try container.decodeIfPresent(Int.self, forKey: .streakDays) ?? 0)
        isSleepMode = try container.decodeIfPresent(Bool.self, forKey: .isSleepMode) ?? false
        fishTier = try container.decodeIfPresent(String.self, forKey: .fishTier) ?? "base"
    }

    func formattedVolume(_ volumeMl: Int) -> String {
        if unit == "oz" {
            let oz = Int((Double(volumeMl) / hydraMlPerOz).rounded())
            return "\(oz)oz"
        }
        return "\(volumeMl)ml"
    }

    var pacingCopy: String {
        if isSleepMode {
            return "\(activeWindowLabel) · Sleep"
        }
        if percentComplete >= 100 && activeWindowRemainingMl <= 0 {
            return "\(activeWindowLabel): Goal met"
        }
        if activeWindowRemainingMl <= 0 {
            return "\(activeWindowLabel): On track"
        }
        return "\(activeWindowLabel): \(formattedVolume(activeWindowRemainingMl)) left"
    }
}

private func loadHydraSnapshot() -> HydraPaceSnapshot {
    guard
        let defaults = UserDefaults(suiteName: hydraAppGroup),
        let raw = defaults.string(forKey: hydraSnapshotKey),
        let data = raw.data(using: .utf8),
        let decoded = try? JSONDecoder().decode(HydraPaceSnapshot.self, from: data)
    else {
        return .placeholder
    }
    return decoded
}

private func saveHydraSnapshot(_ snapshot: HydraPaceSnapshot, to defaults: UserDefaults) {
    if let encoded = try? JSONEncoder().encode(snapshot),
       let jsonString = String(data: encoded, encoding: .utf8) {
        defaults.set(jsonString, forKey: hydraSnapshotKey)
    }
}

@available(iOS 17.0, *)
struct LogHydrationIntent: AppIntent {
    static var title: LocalizedStringResource = "Log Hydration"
    static var description = IntentDescription("Logs your primary container directly to HydraPace.")

    @Parameter(title: "Volume (ml)")
    var amountMl: Int?

    init() {}

    init(amountMl: Int?) {
        self.amountMl = amountMl
    }

    func perform() async throws -> some IntentResult {
        guard let defaults = UserDefaults(suiteName: hydraAppGroup) else {
            return .result()
        }

        let current = loadHydraSnapshot()
        let loggedMl = max(50, amountMl ?? current.primaryContainerMl)
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let timestamp = formatter.string(from: Date())
        let logId = "widget-\(Int(Date().timeIntervalSince1970 * 1000))-\(Int.random(in: 1000...9999))"

        var pending: [[String: Any]] = []
        if let rawPending = defaults.string(forKey: hydraPendingLogsKey),
           let data = rawPending.data(using: .utf8),
           let parsed = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] {
            pending = parsed
        }
        pending.append([
            "id": logId,
            "timestamp": timestamp,
            "rawVolumeMl": loggedMl,
            "beverageType": "water",
        ])
        if let encodedPending = try? JSONSerialization.data(withJSONObject: pending),
           let pendingString = String(data: encodedPending, encoding: .utf8) {
            defaults.set(pendingString, forKey: hydraPendingLogsKey)
        }

        let nextEffective = current.effectiveVolumeMl + loggedMl
        let safeGoal = max(1, current.goalMl)
        let nextPercent = min(100, max(0, Int((Double(nextEffective) / Double(safeGoal) * 100.0).rounded())))
        let nextRemaining = max(0, current.activeWindowRemainingMl - loggedMl)

        let updated = HydraPaceSnapshot(
            updatedAt: timestamp,
            effectiveVolumeMl: nextEffective,
            goalMl: safeGoal,
            percentComplete: nextPercent,
            primaryContainerMl: current.primaryContainerMl,
            unit: current.unit,
            activeWindowLabel: current.activeWindowLabel,
            activeWindowRemainingMl: nextRemaining,
            nextReminderTime: current.nextReminderTime,
            cutoffTime: current.cutoffTime,
            paceState: nextPercent >= 100 ? "complete" : current.paceState,
            streakDays: current.streakDays,
            isSleepMode: current.isSleepMode,
            fishTier: current.fishTier
        )
        saveHydraSnapshot(updated, to: defaults)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

struct HydraPaceEntry: TimelineEntry {
    let date: Date
    let snapshot: HydraPaceSnapshot
}

struct HydraPaceProvider: TimelineProvider {
    func placeholder(in context: Context) -> HydraPaceEntry {
        HydraPaceEntry(date: Date(), snapshot: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (HydraPaceEntry) -> Void) {
        completion(HydraPaceEntry(date: Date(), snapshot: loadHydraSnapshot()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HydraPaceEntry>) -> Void) {
        let entry = HydraPaceEntry(date: Date(), snapshot: loadHydraSnapshot())
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }
}

private struct AquariumBackdrop: View {
    let percentComplete: Int
    let isSleepMode: Bool
    let fishTier: String

    private var accentColor: Color {
        if isSleepMode {
            return Color(red: 0.22, green: 0.74, blue: 0.97)
        }
        if fishTier == "golden_koi" {
            return Color(red: 0.98, green: 0.80, blue: 0.08)
        }
        return Color(red: 0.13, green: 0.83, blue: 0.93)
    }

    var body: some View {
        GeometryReader { geo in
            let ratio = CGFloat(min(100, max(0, percentComplete))) / 100.0
            let fillHeight = geo.size.height * ratio

            ZStack(alignment: .bottom) {
                LinearGradient(
                    colors: [
                        Color(red: 0.012, green: 0.035, blue: 0.078),
                        Color(red: 0.020, green: 0.090, blue: 0.169),
                        Color(red: 0.031, green: 0.157, blue: 0.243),
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )

                // Clipped bioluminescent water fill level matching percentComplete
                VStack(spacing: 0) {
                    Rectangle()
                        .fill(accentColor.opacity(isSleepMode ? 0.35 : 0.65))
                        .frame(height: 1.5)
                    LinearGradient(
                        colors: [
                            Color(red: 0.024, green: 0.714, blue: 0.831).opacity(isSleepMode ? 0.16 : 0.30),
                            Color(red: 0.031, green: 0.569, blue: 0.698).opacity(isSleepMode ? 0.24 : 0.44),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                }
                .frame(height: max(0, fillHeight))
                .animation(.easeInOut(duration: 0.4), value: percentComplete)
            }
        }
    }
}

private struct HydrationProgressBar: View {
    let percentComplete: Int
    let isSleepMode: Bool
    let fishTier: String

    private var barColor: Color {
        if isSleepMode {
            return Color(red: 0.22, green: 0.74, blue: 0.97)
        }
        if fishTier == "golden_koi" {
            return Color(red: 0.98, green: 0.80, blue: 0.08)
        }
        return Color(red: 0.13, green: 0.83, blue: 0.93)
    }

    var body: some View {
        GeometryReader { geo in
            let ratio = CGFloat(min(100, max(0, percentComplete))) / 100.0
            ZStack(alignment: .leading) {
                Capsule()
                    .fill(Color.white.opacity(0.14))
                Capsule()
                    .fill(barColor)
                    .frame(width: max(6, geo.size.width * ratio))
            }
        }
        .frame(height: 6)
    }
}

private struct QuickLogPillView: View {
    let snapshot: HydraPaceSnapshot

    private var pillLabel: some View {
        Text("+ \(snapshot.formattedVolume(snapshot.primaryContainerMl))")
            .font(.system(size: 12, weight: .bold, design: .rounded))
            .foregroundColor(snapshot.isSleepMode ? .white : Color(red: 0.012, green: 0.035, blue: 0.078))
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(
                Capsule()
                    .fill(
                        snapshot.isSleepMode
                            ? Color(red: 0.055, green: 0.455, blue: 0.565)
                            : Color(red: 0.024, green: 0.714, blue: 0.831)
                    )
            )
            .shadow(
                color: Color(red: 0.13, green: 0.83, blue: 0.93).opacity(snapshot.isSleepMode ? 0.15 : 0.4),
                radius: 6,
                x: 0,
                y: 2
            )
    }

    var body: some View {
        if #available(iOS 17.0, *) {
            Button(intent: LogHydrationIntent(amountMl: snapshot.primaryContainerMl)) {
                pillLabel
            }
            .buttonStyle(.plain)
        } else {
            pillLabel
        }
    }
}

struct HydraPaceWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    var entry: HydraPaceProvider.Entry

    private var snapshot: HydraPaceSnapshot {
        entry.snapshot
    }

    private var fishTint: Color {
        if snapshot.fishTier == "golden_koi" && !snapshot.isSleepMode {
            return Color(red: 0.99, green: 0.88, blue: 0.28)
        }
        return snapshot.isSleepMode
            ? Color(red: 0.40, green: 0.80, blue: 0.95)
            : Color(red: 0.13, green: 0.83, blue: 0.93)
    }

    var body: some View {
        switch family {
        case .accessoryCircular:
            circularLockScreenView
        case .accessoryRectangular:
            rectangularLockScreenView
        case .systemSmall:
            smallHomeView
        default:
            mediumHomeView
        }
    }

    private var circularLockScreenView: some View {
        Gauge(value: Double(snapshot.percentComplete), in: 0...100) {
            Image(systemName: "fish.fill")
                .font(.caption2)
        } currentValueLabel: {
            Text("\(snapshot.percentComplete)%")
                .font(.system(size: 13, weight: .bold, design: .rounded))
        }
        .gaugeStyle(.accessoryCircular)
        .applyHydraClearContainerBackground()
    }

    private var rectangularLockScreenView: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 4) {
                Image(systemName: "fish.fill")
                    .font(.caption2)
                Text("HydraPace")
                    .font(.caption2.weight(.semibold))
                Spacer()
                Text("\(snapshot.percentComplete)%")
                    .font(.caption.weight(.bold).monospacedDigit())
            }
            ProgressView(value: Double(snapshot.percentComplete), total: 100)
            HStack(spacing: 4) {
                Text(snapshot.pacingCopy)
                    .lineLimit(1)
                Spacer(minLength: 2)
                Image(systemName: "moon.fill")
                    .font(.system(size: 8))
                Text(snapshot.cutoffTime)
            }
            .font(.system(size: 10))
            .foregroundStyle(.secondary)
        }
        .applyHydraClearContainerBackground()
    }

    private var smallHomeView: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 5) {
                Image(systemName: "fish.fill")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(fishTint)
                    .shadow(color: fishTint.opacity(0.65), radius: 4)
                Text("HydraPace")
                    .font(.system(size: 11, weight: .semibold, design: .rounded))
                    .foregroundColor(.white.opacity(0.9))
                Spacer()
            }

            Spacer(minLength: 2)

            Text("\(snapshot.percentComplete)%")
                .font(.system(size: 30, weight: .bold, design: .rounded))
                .foregroundColor(.white)
                .monospacedDigit()

            Text(snapshot.pacingCopy)
                .font(.system(size: 10, weight: .medium))
                .foregroundColor(Color(red: 0.40, green: 0.91, blue: 0.98))
                .lineLimit(1)

            HydrationProgressBar(
                percentComplete: snapshot.percentComplete,
                isSleepMode: snapshot.isSleepMode,
                fishTier: snapshot.fishTier
            )

            HStack(spacing: 4) {
                QuickLogPillView(snapshot: snapshot)
                Spacer(minLength: 0)
            }
        }
        .padding(12)
        .applyHydraAquariumBackground(snapshot: snapshot)
    }

    private var mediumHomeView: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                HStack(spacing: 6) {
                    Image(systemName: "fish.fill")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(fishTint)
                        .shadow(color: fishTint.opacity(0.75), radius: 6)
                    Text("HydraPace")
                        .font(.system(size: 13, weight: .bold, design: .rounded))
                        .foregroundColor(.white)
                }
                Spacer()
                HStack(spacing: 4) {
                    Image(systemName: "moon.fill")
                        .font(.system(size: 10))
                        .foregroundColor(Color(red: 0.58, green: 0.64, blue: 0.72))
                    Text("Cutoff \(snapshot.cutoffTime)")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(Color(red: 0.79, green: 0.83, blue: 0.88))
                }
            }

            Spacer(minLength: 0)

            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text("\(snapshot.percentComplete)%")
                    .font(.system(size: 34, weight: .bold, design: .rounded))
                    .foregroundColor(.white)
                    .monospacedDigit()
                VStack(alignment: .leading, spacing: 2) {
                    Text(snapshot.pacingCopy)
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(Color(red: 0.40, green: 0.91, blue: 0.98))
                        .lineLimit(1)
                    Text("\(snapshot.formattedVolume(snapshot.effectiveVolumeMl)) / \(snapshot.formattedVolume(snapshot.goalMl))")
                        .font(.system(size: 11).monospacedDigit())
                        .foregroundColor(Color.white.opacity(0.70))
                }
                Spacer()
            }

            HydrationProgressBar(
                percentComplete: snapshot.percentComplete,
                isSleepMode: snapshot.isSleepMode,
                fishTier: snapshot.fishTier
            )

            HStack {
                if snapshot.streakDays > 0 {
                    Text("\(snapshot.streakDays)d streak")
                        .font(.system(size: 11, weight: .semibold, design: .rounded))
                        .foregroundColor(
                            snapshot.fishTier == "golden_koi"
                                ? Color(red: 0.99, green: 0.88, blue: 0.28)
                                : Color.white.opacity(0.72)
                        )
                } else {
                    Text(snapshot.paceState.replacingOccurrences(of: "_", with: " ").capitalized)
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(Color.white.opacity(0.68))
                }
                Spacer()
                QuickLogPillView(snapshot: snapshot)
            }
        }
        .padding(14)
        .applyHydraAquariumBackground(snapshot: snapshot)
    }
}

private extension View {
    @ViewBuilder
    func applyHydraAquariumBackground(snapshot: HydraPaceSnapshot) -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) {
                AquariumBackdrop(
                    percentComplete: snapshot.percentComplete,
                    isSleepMode: snapshot.isSleepMode,
                    fishTier: snapshot.fishTier
                )
            }
        } else {
            self.background(
                AquariumBackdrop(
                    percentComplete: snapshot.percentComplete,
                    isSleepMode: snapshot.isSleepMode,
                    fishTier: snapshot.fishTier
                )
            )
        }
    }

    @ViewBuilder
    func applyHydraClearContainerBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) {
                Color.clear
            }
        } else {
            self
        }
    }
}

struct HydraPaceWidget: Widget {
    let kind: String = "HydraPaceWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HydraPaceProvider()) { entry in
            HydraPaceWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("HydraPace")
        .description("Track your bioluminescent hydration pace and quick-log directly from your Home or Lock Screen.")
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .accessoryRectangular,
            .accessoryCircular,
        ])
        .contentMarginsDisabledIfAvailable()
    }
}

private extension WidgetConfiguration {
    func contentMarginsDisabledIfAvailable() -> some WidgetConfiguration {
        if #available(iOS 17.0, *) {
            return self.contentMarginsDisabled()
        }
        return self
    }
}

// If your Xcode widget extension already defines a @main WidgetBundle, remove @main here
// and include HydraPaceWidget() in your existing bundle.
@main
struct HydraPaceWidgetBundle: WidgetBundle {
    var body: some Widget {
        HydraPaceWidget()
    }
}
