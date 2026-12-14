import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

enum HeatLevel: Int, CaseIterable, Identifiable, Codable {
    case light = 0
    case medium = 1
    case hardcore = 2

    var id: Int { rawValue }

    var key: String {
        switch self {
        case .light: return "light"
        case .medium: return "medium"
        case .hardcore: return "hardcore"
        }
    }

    var title: String {
        switch self {
        case .light: return "Лёгкий"
        case .medium: return "Средний"
        case .hardcore: return "Хардкор 18+"
        }
    }

    var badge: String {
        switch self {
        case .light: return "❄️ Лёгкий"
        case .medium: return "⚡ Средний"
        case .hardcore: return "🔥 Хардкор 18+"
        }
    }

    var rayA: Color {
        switch self {
        case .light: return Color(hex: 0x22C7B8)
        case .medium: return Color(hex: 0xFF5B2E)
        case .hardcore: return Color(hex: 0xD91656)
        }
    }

    var rayB: Color {
        switch self {
        case .light: return Color(hex: 0x16A6C4)
        case .medium: return Color(hex: 0xF7441A)
        case .hardcore: return Color(hex: 0x7A1CAC)
        }
    }

    var sparkFill: Color {
        switch self {
        case .light: return Color(hex: 0xFFF176)
        case .medium: return Color(hex: 0xE8FF47)
        case .hardcore: return Color(hex: 0xFF9F1C)
        }
    }
}

enum MoodTheme: String, CaseIterable, Identifiable {
    case original, aurora, sunset, berry, obsidian
    var id: String { rawValue }

    var swatch: Color {
        switch self {
        case .original: return Color(hex: 0xFF5B2E)
        case .aurora: return Color(hex: 0x0F9D8A)
        case .sunset: return Color(hex: 0xFF785A)
        case .berry: return Color(hex: 0x9B23EA)
        case .obsidian: return Color(hex: 0x22222B)
        }
    }

    func rays(for heat: HeatLevel) -> (Color, Color) {
        switch self {
        case .original: return (heat.rayA, heat.rayB)
        case .aurora: return (Color(hex: 0x0F9D8A), Color(hex: 0x1E3A8A))
        case .sunset: return (Color(hex: 0xFF785A), Color(hex: 0xD6336C))
        case .berry: return (Color(hex: 0x9B23EA), Color(hex: 0xFF2E93))
        case .obsidian: return (Color(hex: 0x22222B), Color(hex: 0x121218))
        }
    }
}

enum AppTab: String, CaseIterable {
    case arena, rooms, hub, wall, profile
}

enum PlayMode: String {
    case offline, online
}

enum SparkColors {
    static let ink = Color(hex: 0x141417)
    static let acidLime = Color(hex: 0xE8FF47)
    static let neonGreen = Color(hex: 0x38EF7D)
}

extension Color {
    init(hex: UInt, alpha: Double = 1.0) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0,
            opacity: alpha
        )
    }
}

enum Haptics {
    static func light() {
        #if canImport(UIKit)
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        #endif
    }
    static func medium() {
        #if canImport(UIKit)
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        #endif
    }
    static func selection() {
        #if canImport(UIKit)
        UISelectionFeedbackGenerator().selectionChanged()
        #endif
    }
    static func success() {
        #if canImport(UIKit)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        #endif
    }
    static func error() {
        #if canImport(UIKit)
        UINotificationFeedbackGenerator().notificationOccurred(.error)
        #endif
    }
}

struct GlassPillStyle: ViewModifier {
    var accent: Bool = false
    func body(content: Content) -> some View {
        content
            .font(.system(size: 13, weight: .bold, design: .rounded))
            .foregroundStyle(accent ? SparkColors.ink : .white)
            .padding(.horizontal, 14)
            .frame(minHeight: 38)
            .background(
                Capsule()
                    .fill(accent ? AnyShapeStyle(SparkColors.acidLime) : AnyShapeStyle(.ultraThinMaterial))
                    .overlay(
                        Capsule()
                            .stroke(Color.white.opacity(accent ? 0.15 : 0.28), lineWidth: 1)
                    )
            )
    }
}

extension View {
    func glassPill(accent: Bool = false) -> some View {
        modifier(GlassPillStyle(accent: accent))
    }
}
