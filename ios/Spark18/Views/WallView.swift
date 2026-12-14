import SwiftUI

enum WallPane: String, CaseIterable, Identifiable {
    case confessions = "Признания"
    case custom = "Свои карты"
    case compat = "Тест пары"
    var id: String { rawValue }
}

struct WallView: View {
    @Bindable var store: SparkStore
    @State private var pane: WallPane = .confessions
    @State private var newConfText = ""
    @State private var customKind = "truth"
    @State private var customText = ""

    private let questions = [
        "Идеальный вечер пятницы: громкая вечеринка или приватное свидание?",
        "Кто делает первый шаг в смелых идеях?",
        "Секрет на двоих: честная правда сразу или интрига?",
        "Спонтанная ночная поездка без плана — да или нет?",
        "Насколько вы готовы к экспериментам в колоде 18+?"
    ]
    @State private var compatStep = 0
    @State private var compatScore: Int? = nil

    var body: some View {
        VStack(spacing: 14) {
            HStack(spacing: 4) {
                ForEach(WallPane.allCases) { p in
                    Button {
                        Haptics.light()
                        withAnimation(.spring(response: 0.28, dampingFraction: 0.78)) { pane = p }
                    } label: {
                        Text(p.rawValue)
                            .font(.system(size: 12.5, weight: .heavy, design: .rounded))
                            .foregroundStyle(pane == p ? SparkColors.ink : .white.opacity(0.8))
                            .padding(.horizontal, 13)
                            .frame(height: 36)
                            .background(Capsule().fill(pane == p ? .white : .clear))
                    }
                }
            }
            .padding(4)
            .background(Capsule().fill(.ultraThinMaterial).environment(\.colorScheme, .dark))

            if pane == .confessions {
                ScrollView {
                    VStack(spacing: 10) {
                        ForEach($store.confessions) { $item in
                            VStack(alignment: .leading, spacing: 8) {
                                Text(item.tag.uppercased())
                                    .font(.caption2.bold())
                                    .foregroundStyle(SparkColors.acidLime)
                                Text(item.text)
                                    .font(.system(size: 14.5, weight: .semibold, design: .rounded))
                                    .foregroundStyle(.white)
                                HStack(spacing: 8) {
                                    Button {
                                        Haptics.light()
                                        item.likes += 1
                                    } label: {
                                        Text("❤️ \(item.likes)")
                                            .font(.caption.bold())
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 5)
                                            .background(Capsule().fill(Color.black.opacity(0.32)))
                                            .foregroundStyle(.white)
                                    }
                                    Button {
                                        Haptics.light()
                                        item.fires += 1
                                    } label: {
                                        Text("🔥 \(item.fires)")
                                            .font(.caption.bold())
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 5)
                                            .background(Capsule().fill(Color.black.opacity(0.32)))
                                            .foregroundStyle(.white)
                                    }
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                            .background(
                                RoundedRectangle(cornerRadius: 22)
                                    .fill(Color.white.opacity(0.16))
                                    .overlay(RoundedRectangle(cornerRadius: 22).stroke(Color.white.opacity(0.22), lineWidth: 1))
                            )
                        }
                    }
                }

                HStack(spacing: 8) {
                    TextField("+5 🪙 Поделись секретом...", text: $newConfText)
                        .padding(.horizontal, 16)
                        .frame(height: 46)
                        .background(RoundedRectangle(cornerRadius: 22).fill(Color.black.opacity(0.34)))
                        .foregroundStyle(.white)
                    Button {
                        let clean = newConfText.trimmingCharacters(in: .whitespaces)
                        guard clean.count >= 4 else { return }
                        Haptics.success()
                        store.confessions.insert(ConfessionItem(tag: "Секреты", text: clean, likes: 1, fires: 0), at: 0)
                        store.score += 5
                        newConfText = ""
                        store.triggerFx("+5 🪙 ПРИЗНАНИЕ!")
                    } label: {
                        Image(systemName: "paperplane.fill").glassPill(accent: true)
                    }
                }
            } else if pane == .custom {
                VStack(spacing: 12) {
                    Toggle("Только свои карты в игре", isOn: $store.onlyCustom)
                        .tint(SparkColors.acidLime)
                        .foregroundStyle(.white)
                        .fontWeight(.bold)

                    Picker("Тип", selection: $customKind) {
                        Text("Правда").tag("truth")
                        Text("Действие").tag("dare")
                    }
                    .pickerStyle(.segmented)

                    TextField("Текст твоей карты...", text: $customText)
                        .padding(.horizontal, 16)
                        .frame(height: 48)
                        .background(RoundedRectangle(cornerRadius: 20).fill(Color.black.opacity(0.34)))
                        .foregroundStyle(.white)

                    Button {
                        let clean = customText.trimmingCharacters(in: .whitespaces)
                        guard clean.count >= 4 else { return }
                        Haptics.medium()
                        store.customCards.insert(CustomCardItem(kind: customKind, text: clean), at: 0)
                        customText = ""
                        store.showToast("Карта сохранена!")
                    } label: {
                        Text("СОХРАНИТЬ КАРТУ ⚡")
                            .font(.system(size: 15, weight: .black, design: .rounded))
                            .foregroundStyle(SparkColors.ink)
                            .frame(maxWidth: .infinity, minHeight: 52)
                            .background(Capsule().fill(SparkColors.acidLime))
                    }

                    ScrollView {
                        VStack(spacing: 8) {
                            ForEach(store.customCards) { c in
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(c.kind == "dare" ? "ДЕЙСТВИЕ" : "ПРАВДА")
                                            .font(.caption2.bold())
                                            .foregroundStyle(SparkColors.acidLime)
                                        Text(c.text).foregroundStyle(.white).fontWeight(.semibold)
                                    }
                                    Spacer()
                                }
                                .padding(12)
                                .background(RoundedRectangle(cornerRadius: 18).fill(Color.white.opacity(0.16)))
                            }
                        }
                    }
                }
            } else {
                Spacer()
                if let pct = compatScore {
                    VStack(spacing: 16) {
                        ZStack {
                            Circle()
                                .stroke(SparkColors.acidLime, lineWidth: 10)
                                .frame(width: 170, height: 170)
                                .background(Circle().fill(Color.black.opacity(0.4)))
                            VStack {
                                Text("\(pct)%")
                                    .font(.system(size: 42, weight: .black, design: .rounded))
                                    .foregroundStyle(SparkColors.acidLime)
                                Text("совпадение").font(.caption.bold()).foregroundStyle(.white)
                            }
                        }
                        Button {
                            compatStep = 0
                            compatScore = nil
                        } label: {
                            Text("ПРОЙТИ ЗАНОВО").glassPill(accent: true)
                        }
                    }
                } else {
                    VStack(spacing: 18) {
                        Text("Вопрос \(compatStep + 1) из \(questions.count)").glassPill()
                        Text(questions[compatStep])
                            .font(.system(size: 22, weight: .black, design: .rounded))
                            .multilineTextAlignment(.center)
                            .foregroundStyle(.white)
                        Button { nextCompat() } label: {
                            Text("Однозначно да ⚡")
                                .font(.system(size: 16, weight: .black, design: .rounded))
                                .foregroundStyle(SparkColors.ink)
                                .frame(maxWidth: .infinity, minHeight: 54)
                                .background(Capsule().fill(.white))
                        }
                        Button { nextCompat() } label: {
                            Text("Скорее нет / По-разному").frame(maxWidth: .infinity).glassPill()
                        }
                    }
                }
                Spacer()
            }
        }
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 92)
    }

    private func nextCompat() {
        Haptics.light()
        if compatStep + 1 < questions.count {
            compatStep += 1
        } else {
            let pct = Int.random(in: 82...98)
            compatScore = pct
            Haptics.success()
            store.triggerFx("💞 \(pct)% СОВПАДЕНИЕ!")
        }
    }
}
