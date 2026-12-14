import AVFoundation
import SwiftUI

enum PlayScreenMode {
    case turn, card, bottle
}

struct PlayFlowView: View {
    @Bindable var store: SparkStore
    @State var screen: PlayScreenMode = .turn
    var onClose: () -> Void

    @State private var turnIndex = 0
    @State private var activeCard: ActiveCard? = nil
    @State private var showTwist = false
    @State private var secondsLeft = 60
    @State private var timerRunning = false
    @State private var dragOffset: CGFloat = 0

    // Bottle
    @State private var bottleAngle: Double = 0
    @State private var spinResult = "Нажми, чтобы крутить"
    @State private var isSpinning = false

    private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()
    private let speech = AVSpeechSynthesizer()

    private var currentPlayer: String {
        store.players[turnIndex % max(1, store.players.count)]
    }

    var body: some View {
        VStack(spacing: 14) {
            // Top bar
            HStack {
                Button {
                    Haptics.light()
                    timerRunning = false
                    if screen == .card { screen = .turn }
                    else { onClose() }
                } label: {
                    Text("← Назад").glassPill()
                }
                Spacer()
                if screen == .card {
                    HStack(spacing: 6) {
                        Button {
                            Haptics.light()
                            timerRunning.toggle()
                        } label: {
                            Text(String(format: "⏱ %02d:%02d", secondsLeft / 60, secondsLeft % 60))
                                .monospacedDigit()
                                .glassPill(accent: timerRunning)
                        }
                        Button {
                            speakActiveCard()
                        } label: {
                            Image(systemName: "speaker.wave.2.fill")
                                .foregroundStyle(.white)
                                .frame(width: 38, height: 38)
                                .background(Circle().fill(.ultraThinMaterial).environment(\.colorScheme, .dark))
                        }
                    }
                } else if screen == .turn {
                    Button {
                        Haptics.light()
                        screen = .bottle
                    } label: {
                        Text("🍾 Бутылочка").glassPill()
                    }
                }
            }

            if screen == .turn {
                turnView
            } else if screen == .card {
                cardView
            } else {
                bottleView
            }
        }
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 92)
        .onReceive(timer) { _ in
            guard timerRunning else { return }
            if secondsLeft > 0 {
                secondsLeft -= 1
            } else {
                timerRunning = false
                Haptics.error()
                store.showToast("⏱ Время вышло!")
            }
        }
    }

    private var turnView: some View {
        VStack(spacing: 18) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(Array(store.players.enumerated()), id: \.offset) { idx, name in
                        Button {
                            Haptics.selection()
                            turnIndex = idx
                        } label: {
                            Text(name).glassPill(accent: idx == turnIndex % store.players.count)
                        }
                    }
                }
            }

            Spacer()

            VStack(spacing: 6) {
                Text("СЕЙЧАС ХОДИТ")
                    .font(.system(size: 12, weight: .black, design: .rounded))
                    .tracking(2)
                    .foregroundStyle(.white.opacity(0.85))
                Text(currentPlayer)
                    .font(.system(size: 42, weight: .black, design: .rounded))
                    .foregroundStyle(SparkColors.ink)
                Text("\(store.currentDeck.emoji) \(store.currentDeck.title)")
                    .font(.system(size: 15, weight: .bold, design: .rounded))
                    .foregroundStyle(.white.opacity(0.9))
            }

            Spacer()

            VStack(spacing: 12) {
                Button { draw("truth") } label: {
                    Text("ПРАВДА")
                        .font(.system(size: 18, weight: .black, design: .rounded))
                        .foregroundStyle(SparkColors.ink)
                        .frame(maxWidth: .infinity, minHeight: 58)
                        .background(Capsule().fill(.white))
                }
                Button { draw("dare") } label: {
                    Text("ДЕЙСТВИЕ")
                        .font(.system(size: 18, weight: .black, design: .rounded))
                        .foregroundStyle(SparkColors.ink)
                        .frame(maxWidth: .infinity, minHeight: 58)
                        .background(Capsule().fill(SparkColors.acidLime))
                }
                Button { draw("random") } label: {
                    Text("🎲 Случайно").glassPill()
                }
            }
        }
    }

    private var cardView: some View {
        VStack(spacing: 16) {
            if let card = activeCard {
                Text("\(card.kind == "dare" ? "ДЕЙСТВИЕ" : "ПРАВДА") · \(store.heat.title.uppercased())")
                    .glassPill(accent: true)

                Spacer()

                VStack(spacing: 14) {
                    Text(card.text)
                        .font(.system(size: 27, weight: .black, design: .rounded))
                        .multilineTextAlignment(.center)
                        .foregroundStyle(.white)
                        .shadow(color: SparkColors.ink, radius: 0, x: 0, y: 3)
                        .shadow(color: .black.opacity(0.32), radius: 14, y: 8)

                    if showTwist {
                        Text("⚡ ТВИСТ: \(card.twist)")
                            .font(.system(size: 14, weight: .heavy, design: .rounded))
                            .foregroundStyle(SparkColors.ink)
                            .padding(.horizontal, 16)
                            .padding(.vertical, 10)
                            .background(RoundedRectangle(cornerRadius: 16).fill(SparkColors.acidLime))
                    }
                }
                .offset(x: dragOffset)
                .rotationEffect(.degrees(Double(dragOffset) * 0.04))
                .gesture(
                    DragGesture()
                        .onChanged { v in dragOffset = v.translation.width }
                        .onEnded { v in
                            if v.translation.width > 95 { finishCard() }
                            else if v.translation.width < -95 { skipCard() }
                            withAnimation(.spring(response: 0.3, dampingFraction: 0.7)) { dragOffset = 0 }
                        }
                )

                Spacer()

                VStack(spacing: 10) {
                    Button { finishCard() } label: {
                        Text("✓ ВЫПОЛНЕНО (+15 🪙)")
                            .font(.system(size: 16, weight: .black, design: .rounded))
                            .foregroundStyle(SparkColors.ink)
                            .frame(maxWidth: .infinity, minHeight: 56)
                            .background(Capsule().fill(.white))
                    }

                    HStack(spacing: 8) {
                        Button { skipCard() } label: { Text("✕ Пас").glassPill() }
                        Button {
                            Haptics.light()
                            withAnimation(.spring()) { showTwist.toggle() }
                        } label: { Text("⚡ Твист").glassPill() }
                        Button { draw(card.kind) } label: { Text("↻ Другая").glassPill() }
                    }
                }
            }
        }
    }

    private var bottleView: some View {
        VStack(spacing: 20) {
            Spacer()

            ZStack {
                ForEach(Array(store.players.enumerated()), id: \.offset) { idx, name in
                    let angle = (Double(idx) / Double(max(1, store.players.count))) * .pi * 2 - .pi / 2
                    Text(name)
                        .glassPill()
                        .offset(x: cos(angle) * 116, y: sin(angle) * 116)
                }

                Image(systemName: "arrow.up.circle.fill")
                    .font(.system(size: 76))
                    .foregroundStyle(SparkColors.acidLime, SparkColors.ink)
                    .rotationEffect(.degrees(bottleAngle))
                    .animation(.timingCurve(0.12, 0.88, 0.16, 1.0, duration: 2.2), value: bottleAngle)
            }
            .frame(width: 280, height: 280)

            Text(spinResult)
                .font(.system(size: 19, weight: .black, design: .rounded))
                .foregroundStyle(.white)

            Spacer()

            Button {
                guard !isSpinning else { return }
                Haptics.medium()
                isSpinning = true
                bottleAngle += Double.random(in: 1080...1800)
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.2) {
                    isSpinning = false
                    turnIndex = Int.random(in: 0..<max(1, store.players.count))
                    spinResult = "Ходит: \(currentPlayer) ⚡"
                    Haptics.success()
                    store.triggerFx("🎯 \(currentPlayer)")
                }
            } label: {
                Text(isSpinning ? "КРУТИМ..." : "КРУТИТЬ ⚡")
                    .font(.system(size: 17, weight: .black, design: .rounded))
                    .foregroundStyle(SparkColors.ink)
                    .frame(maxWidth: .infinity, minHeight: 56)
                    .background(Capsule().fill(.white))
            }

            Button { screen = .turn } label: {
                Text("К выбору Правды / Действия →").glassPill()
            }
        }
    }

    private func draw(_ kind: String) {
        Haptics.medium()
        secondsLeft = 60
        timerRunning = false
        showTwist = false
        activeCard = store.drawCard(kind: kind)
        withAnimation(.spring(response: 0.32, dampingFraction: 0.78)) {
            screen = .card
        }
    }

    private func finishCard() {
        Haptics.success()
        timerRunning = false
        store.completeCard()
        turnIndex = (turnIndex + 1) % max(1, store.players.count)
        screen = .turn
    }

    private func skipCard() {
        Haptics.light()
        timerRunning = false
        turnIndex = (turnIndex + 1) % max(1, store.players.count)
        screen = .turn
    }

    private func speakActiveCard() {
        guard let text = activeCard?.text else { return }
        Haptics.light()
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: "ru-RU")
        speech.stopSpeaking(at: .immediate)
        speech.speak(utterance)
    }
}
