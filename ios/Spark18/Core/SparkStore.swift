import Foundation
import SwiftUI

struct DeckModel: Identifiable, Codable, Hashable {
    var id: String { key }
    let key: String
    let title: String
    let emoji: String
    let vip: Bool
    let truth: [String]
    let dare: [String]

    var totalCount: Int { truth.count + dare.count }
}

private struct RawCatalog: Codable {
    let decks: [DeckModel]
    let twists: [String]?
}

struct ActiveCard: Equatable {
    let deckTitle: String
    let kind: String // "truth" | "dare"
    let text: String
    let twist: String
}

struct ConfessionItem: Identifiable {
    let id = UUID()
    let tag: String
    let text: String
    var likes: Int
    var fires: Int
}

struct CustomCardItem: Identifiable {
    let id = UUID()
    let kind: String
    let text: String
}

struct FxBurst: Equatable {
    let id = UUID()
    let label: String
}

@Observable
final class SparkStore {
    var activeTab: AppTab = .hub
    var mode: PlayMode = .online
    var heat: HeatLevel = .medium
    var mood: MoodTheme = .original

    var decks: [DeckModel] = []
    var twists: [String] = []
    var selectedDeckIndex: Int = 0

    var players: [String] = ["Аня", "Макс"]
    var onlineCount: Int = 2480
    var activeRoomCode: String? = nil

    // Profile & Economy
    var userName: String = "SPARK_PLAYER"
    var score: Int = 150
    var xp: Int = 40
    var streak: Int = 3
    var completedCount: Int = 12
    var isVip: Bool = false
    var dailyReady: Bool = true
    var wheelFreeReady: Bool = true
    var onlyCustom: Bool = false

    // Wall
    var confessions: [ConfessionItem] = [
        ConfessionItem(tag: "Секреты", text: "На прошлой вечеринке я загадал(а) действие специально, чтобы поцеловать человека напротив — и это сработало.", likes: 24, fires: 9),
        ConfessionItem(tag: "Отношения", text: "Мы прошли тест совместимости на 92% и в тот же вечер наконец-то признались друг другу.", likes: 18, fires: 12),
        ConfessionItem(tag: "18+", text: "Колода «Флирт и химия» на хардкоре спасла самое неловкое свидание в моей жизни.", likes: 31, fires: 15)
    ]
    var customCards: [CustomCardItem] = []

    // Global FX & Toast
    var fxBurst: FxBurst? = nil
    var toastMessage: String? = nil

    var level: Int { (xp / 100) + 1 }
    var badges: [String] {
        [isVip ? "Легенда 18+" : "Огонь \(streak)д", completedCount >= 20 ? "Мастер дуэлей" : "Топ-Игрок"]
    }

    var currentDeck: DeckModel {
        guard decks.indices.contains(selectedDeckIndex) else {
            return DeckModel(key: "mix", title: "Горячий микс", emoji: "🔥", vip: false, truth: ["Что ты скрываешь от друзей?"], dare: ["Отправь смелое голосовое!"])
        }
        return decks[selectedDeckIndex]
    }

    init() {
        loadEmbeddedCatalog()
    }

    private func loadEmbeddedCatalog() {
        let mixDeck = DeckModel(
            key: "mix",
            title: "Горячий микс",
            emoji: "🔥",
            vip: false,
            truth: [],
            dare: []
        )

        if let url = Bundle.main.url(forResource: "tasks", withExtension: "json"),
           let data = try? Data(contentsOf: url),
           let catalog = try? JSONDecoder().decode(RawCatalog.self, from: data) {
            self.decks = [mixDeck] + catalog.decks
            self.twists = catalog.twists ?? []
        } else {
            self.decks = [
                mixDeck,
                DeckModel(key: "flirt_chemistry", title: "Флирт и химия", emoji: "🥂", vip: false,
                          truth: ["Какой комплимент заставил бы тебя покраснеть прямо сейчас?"],
                          dare: ["Посмотри игроку напротив прямо в глаза 15 секунд без улыбки."]),
                DeckModel(key: "classic", title: "Классика", emoji: "🎲", vip: false,
                          truth: ["Самый безумный поступок за последний год?"],
                          dare: ["Покажи последнее фото из галереи."])
            ]
        }

        if twists.count < 4 {
            twists.append(contentsOf: [
                "Выполни с закрытыми глазами",
                "Говори шёпотом до конца раунда",
                "У тебя ровно 20 секунд вместо минуты",
                "Смотри партнёру прямо в глаза не отводя взгляда"
            ])
        }
    }

    func drawCard(kind: String) -> ActiveCard {
        let actualKind: String = kind == "random" ? (Bool.random() ? "truth" : "dare") : kind
        let twist = twists.randomElement() ?? "Выполни за 20 секунд!"

        if onlyCustom, let custom = customCards.randomElement() {
            return ActiveCard(deckTitle: "Свои карты", kind: custom.kind, text: custom.text, twist: twist)
        }

        let deck: DeckModel
        if currentDeck.key == "mix" {
            let candidates = decks.dropFirst().filter { d in
                if d.vip && !isVip { return false }
                switch heat {
                case .light: return ["classic", "funny", "philosophical", "flags", "dilemmas"].contains(d.key)
                case .hardcore: return ["hardcore", "intimate_18", "razvrat_21", "extreme", "flirt_chemistry", "party"].contains(d.key)
                case .medium: return d.key != "razvrat_21"
                }
            }
            deck = candidates.randomElement() ?? decks.dropFirst().first ?? currentDeck
        } else {
            deck = currentDeck
        }

        let pool = actualKind == "dare" ? deck.dare : deck.truth
        let text = pool.randomElement() ?? "Отправь партнёру голосовое с самым смелым признанием."
        return ActiveCard(deckTitle: deck.title, kind: actualKind, text: text, twist: twist)
    }

    func completeCard() {
        score += 15
        xp += 25
        completedCount += 1
        triggerFx("+15 🪙 ВЫПОЛНЕНО!")
    }

    func claimDaily() {
        guard dailyReady else { return }
        dailyReady = false
        let reward = 50 + min(streak, 7) * 10
        score += reward
        streak += 1
        Haptics.success()
        triggerFx("🎁 +\(reward) 🪙")
    }

    func triggerFx(_ label: String) {
        fxBurst = FxBurst(label: label)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.35) { [weak self] in
            self?.fxBurst = nil
        }
    }

    func showToast(_ message: String) {
        toastMessage = message
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.4) { [weak self] in
            if self?.toastMessage == message {
                self?.toastMessage = nil
            }
        }
    }
}
