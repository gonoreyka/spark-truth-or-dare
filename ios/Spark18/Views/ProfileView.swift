import SwiftUI

enum ProfilePane: String, CaseIterable, Identifiable {
    case me = "Профиль"
    case shop = "Магазин"
    case league = "Лига"
    var id: String { rawValue }
}

struct ProfileView: View {
    @Bindable var store: SparkStore
    @State private var pane: ProfilePane = .me
    @State private var wheelAngle: Double = 0
    @State private var isSpinning = false

    private let prizes = [25, 50, 75, 100, 150, 200, 250, 40]
    private let demoLeague = [
        ("Аня ⚡", 1840), ("Макс", 1520), ("Лиза ⚡", 1390),
        ("Дима", 1180), ("Катя", 990), ("Влад", 840)
    ]

    var body: some View {
        VStack(spacing: 14) {
            HStack(spacing: 4) {
                ForEach(ProfilePane.allCases) { p in
                    Button {
                        Haptics.light()
                        withAnimation(.spring(response: 0.28, dampingFraction: 0.78)) { pane = p }
                    } label: {
                        Text(p.rawValue)
                            .font(.system(size: 13, weight: .heavy, design: .rounded))
                            .foregroundStyle(pane == p ? SparkColors.ink : .white.opacity(0.8))
                            .padding(.horizontal, 16)
                            .frame(height: 36)
                            .background(Capsule().fill(pane == p ? .white : .clear))
                    }
                }
            }
            .padding(4)
            .background(Capsule().fill(.ultraThinMaterial).environment(\.colorScheme, .dark))

            if pane == .me {
                Spacer(minLength: 2)
                SparkMascotView(heat: store.heat, size: 118)

                VStack(spacing: 8) {
                    Text("\(store.userName) · Ур. \(store.level)")
                        .font(.system(size: 20, weight: .black, design: .rounded))
                        .foregroundStyle(.white)

                    ProgressView(value: Double(store.xp % 100), total: 100)
                        .tint(SparkColors.acidLime)
                        .frame(width: 220)

                    // Compact single row of 2 badges
                    HStack(spacing: 8) {
                        ForEach(store.badges.prefix(2), id: \.self) { b in
                            Text("✦ \(b)").glassPill(accent: true)
                        }
                    }
                }

                // 3 Stat Pills
                HStack(spacing: 10) {
                    statTile("\(store.completedCount)", "Карт")
                    statTile("\(store.streak)", "Стрик")
                    statTile("#12", "Топ")
                }

                // 5 Mood Theme Dots
                VStack(spacing: 8) {
                    Text("Вайб-тема").font(.caption.bold()).foregroundStyle(.white.opacity(0.8))
                    HStack(spacing: 14) {
                        ForEach(MoodTheme.allCases) { m in
                            Button {
                                Haptics.selection()
                                store.mood = m
                            } label: {
                                Circle()
                                    .fill(m.swatch)
                                    .frame(width: 30, height: 30)
                                    .overlay(Circle().stroke(.white, lineWidth: store.mood == m ? 3 : 1.5))
                                    .scaleEffect(store.mood == m ? 1.2 : 1.0)
                            }
                        }
                    }
                }

                Spacer(minLength: 2)

                Button {
                    Haptics.success()
                    store.showToast("Реферальная ссылка скопирована (+100 🪙 за друга)")
                } label: {
                    Text("Пригласить друзей · +100 🪙")
                        .font(.system(size: 15, weight: .black, design: .rounded))
                        .foregroundStyle(SparkColors.ink)
                        .frame(maxWidth: .infinity, minHeight: 54)
                        .background(Capsule().fill(.white))
                }
            } else if pane == .shop {
                ScrollView {
                    VStack(spacing: 14) {
                        HStack {
                            Text("🪙 \(store.score) SCoins").monospacedDigit().glassPill(accent: true)
                            Text(store.isVip ? "VIP 18+ Активен ✓" : "Базовый доступ").glassPill()
                        }

                        // Fortune Wheel
                        VStack(spacing: 10) {
                            Text("▼").foregroundStyle(SparkColors.acidLime).font(.title3)
                            Circle()
                                .fill(
                                    AngularGradient(
                                        colors: [SparkColors.acidLime, .white, .orange, .teal, SparkColors.acidLime, .pink, .white, .purple, SparkColors.acidLime],
                                        center: .center
                                    )
                                )
                                .frame(width: 170, height: 170)
                                .overlay(Circle().stroke(SparkColors.ink, lineWidth: 5))
                                .rotationEffect(.degrees(wheelAngle))
                                .animation(.timingCurve(0.12, 0.88, 0.16, 1.0, duration: 2.4), value: wheelAngle)

                            Button { spinWheel() } label: {
                                Text(isSpinning ? "КРУТИМ..." : "КРУТИТЬ БЕСПЛАТНО")
                                    .font(.system(size: 15, weight: .black, design: .rounded))
                                    .foregroundStyle(SparkColors.ink)
                                    .frame(maxWidth: .infinity, minHeight: 52)
                                    .background(Capsule().fill(SparkColors.acidLime))
                            }
                            .disabled(isSpinning)
                        }

                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                            vipCard("Вечер VIP", "25 ⭐", "24 часа 18+")
                            vipCard("Месяц VIP", "188 ⭐", "Все колоды")
                            vipCard("6 месяцев", "999 ⭐", "Выгода 12%")
                            vipCard("Год VIP", "1499 ⭐", "Максимум")
                        }
                    }
                }
            } else {
                ScrollView {
                    VStack(spacing: 8) {
                        ForEach(Array(demoLeague.enumerated()), id: \.offset) { idx, row in
                            HStack {
                                Text("#\(idx + 1)")
                                    .fontWeight(.black)
                                    .foregroundStyle(SparkColors.acidLime)
                                    .frame(width: 34, alignment: .leading)
                                Text(row.0).fontWeight(.bold).foregroundStyle(.white)
                                Spacer()
                                Text("\(row.1) 🪙").fontWeight(.heavy).foregroundStyle(.white).monospacedDigit()
                            }
                            .padding(.horizontal, 16)
                            .padding(.vertical, 12)
                            .background(RoundedRectangle(cornerRadius: 18).fill(Color.white.opacity(0.16)))
                        }
                    }
                }
            }
        }
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 92)
    }

    private func statTile(_ val: String, _ label: String) -> some View {
        VStack(spacing: 2) {
            Text(val).font(.system(size: 20, weight: .black, design: .rounded)).foregroundStyle(.white)
            Text(label).font(.caption.bold()).foregroundStyle(.white.opacity(0.75))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
        .background(
            RoundedRectangle(cornerRadius: 20)
                .fill(Color.white.opacity(0.16))
                .overlay(RoundedRectangle(cornerRadius: 20).stroke(Color.white.opacity(0.22), lineWidth: 1))
        )
    }

    private func vipCard(_ title: String, _ price: String, _ sub: String) -> some View {
        Button {
            Haptics.success()
            store.isVip = true
            store.triggerFx("⚡ VIP 18+ АКТИВЕН!")
        } label: {
            VStack(spacing: 3) {
                Text(title).fontWeight(.bold).foregroundStyle(.white)
                Text(price).font(.headline.weight(.black)).foregroundStyle(SparkColors.acidLime)
                Text(sub).font(.caption2).foregroundStyle(.white.opacity(0.75))
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .background(
                RoundedRectangle(cornerRadius: 20)
                    .fill(Color.black.opacity(0.32))
                    .overlay(RoundedRectangle(cornerRadius: 20).stroke(Color.white.opacity(0.24), lineWidth: 1))
            )
        }
    }

    private func spinWheel() {
        Haptics.medium()
        isSpinning = true
        let reward = prizes.randomElement() ?? 100
        wheelAngle += Double.random(in: 1440...2160)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.4) {
            isSpinning = false
            store.score += reward
            Haptics.success()
            store.triggerFx("🎰 +\(reward) 🪙")
        }
    }
}
