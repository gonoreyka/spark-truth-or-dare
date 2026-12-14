import SwiftUI

struct RoomsView: View {
    @Bindable var store: SparkStore
    @State private var searching = false
    @State private var joinCode = ""
    @State private var pulse = false

    var body: some View {
        VStack(spacing: 16) {
            VStack(spacing: 8) {
                Text("ОНЛАЙН 1v1")
                    .font(.system(size: 28, weight: .black, design: .rounded))
                    .foregroundStyle(SparkColors.ink)
                HStack(spacing: 6) {
                    Circle().fill(SparkColors.neonGreen).frame(width: 8, height: 8)
                    Text("\(store.onlineCount) игроков в сети").monospacedDigit()
                }
                .glassPill()
            }

            Spacer()

            // Animated Radar Stage
            ZStack {
                ForEach(0..<3, id: \.self) { i in
                    Circle()
                        .stroke(searching ? SparkColors.acidLime : Color.white.opacity(0.28), lineWidth: 2)
                        .frame(width: CGFloat(150 + i * 52), height: CGFloat(150 + i * 52))
                        .scaleEffect(searching && pulse ? 1.18 : 0.92)
                        .opacity(searching && pulse ? 0.0 : 0.7)
                        .animation(
                            searching ? .easeOut(duration: 1.6).repeatForever(autoreverses: false).delay(Double(i) * 0.4) : .default,
                            value: pulse
                        )
                }

                SparkMascotView(heat: store.heat, size: 160, scanning: searching)
            }

            Spacer()

            if let code = store.activeRoomCode {
                VStack(spacing: 12) {
                    Text("КОМНАТА #\(code)")
                        .font(.system(size: 24, weight: .black, design: .rounded))
                        .foregroundStyle(SparkColors.acidLime)
                    Button {
                        Haptics.medium()
                        store.activeTab = .arena
                    } label: {
                        Text("В АРЕНУ ⚡")
                            .font(.system(size: 16, weight: .black, design: .rounded))
                            .foregroundStyle(SparkColors.ink)
                            .frame(maxWidth: .infinity, minHeight: 56)
                            .background(Capsule().fill(SparkColors.acidLime))
                    }
                    Button {
                        Haptics.light()
                        store.activeRoomCode = nil
                    } label: {
                        Text("Выйти из комнаты").glassPill()
                    }
                }
            } else {
                VStack(spacing: 10) {
                    Button {
                        Haptics.medium()
                        searching.toggle()
                        pulse = searching
                    } label: {
                        Text(searching ? "ОТМЕНИТЬ ПОИСК..." : "НАЙТИ ИГРОКА 1v1 ⚡")
                            .font(.system(size: 16, weight: .black, design: .rounded))
                            .foregroundStyle(SparkColors.ink)
                            .frame(maxWidth: .infinity, minHeight: 56)
                            .background(Capsule().fill(.white))
                    }

                    Button {
                        Haptics.medium()
                        let code = String(format: "%04X", Int.random(in: 0...65535))
                        store.activeRoomCode = code
                        store.triggerFx("⚡ #\(code)")
                    } label: {
                        Text("+ Создать приватную комнату")
                            .frame(maxWidth: .infinity)
                            .glassPill()
                    }

                    HStack(spacing: 8) {
                        TextField("Код комнаты (X9K2)", text: $joinCode)
                            .textInputAutocapitalization(.characters)
                            .padding(.horizontal, 16)
                            .frame(height: 46)
                            .background(RoundedRectangle(cornerRadius: 22).fill(Color.black.opacity(0.32)))
                            .foregroundStyle(.white)

                        Button {
                            let clean = joinCode.trimmingCharacters(in: .whitespaces).uppercased()
                            guard clean.count >= 3 else { return }
                            Haptics.success()
                            store.activeRoomCode = clean
                            joinCode = ""
                            store.triggerFx("⚡ #\(clean)")
                        } label: {
                            Text("Войти").glassPill(accent: true)
                        }
                    }
                }
            }
        }
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 92)
    }
}
