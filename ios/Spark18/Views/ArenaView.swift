import SwiftUI

enum ArenaGame: String, CaseIterable, Identifiable {
    case tictac = "Крестики ∞"
    case mines = "Мины"
    case rps = "К·Н·Б"
    case reflex = "Рефлекс"
    var id: String { rawValue }
}

struct ArenaView: View {
    @Bindable var store: SparkStore
    @State private var selectedGame: ArenaGame = .tictac

    // 1. Tic-Tac-Toe ∞
    @State private var tttBoard: [String?] = Array(repeating: nil, count: 9)
    @State private var histX: [Int] = []
    @State private var histO: [Int] = []
    @State private var tttTurn = "X"
    @State private var tttWin: String? = nil

    // 2. Mines 4x4
    @State private var bombs: Set<Int> = Set((0..<16).shuffled().prefix(3))
    @State private var revealed: Set<Int> = []
    @State private var minesTurn = 1
    @State private var minesOver = false

    // 3. Rock Paper Scissors
    @State private var rpsP1: String? = nil
    @State private var rpsP2: String? = nil
    @State private var rpsStatus = "Игрок 1 выбирает жест"

    // 4. Reflex
    @State private var reflexState = "idle" // idle, wait, go, done
    @State private var reflexLabel = "НАЖМИ СТАРТ"
    @State private var reflexStart = Date()

    var body: some View {
        VStack(spacing: 14) {
            // Room header pill
            HStack(spacing: 8) {
                Text(store.activeRoomCode.map { "Код #\($0)" } ?? "Локально · 1v1")
                    .glassPill()
                Button {
                    Haptics.light()
                    store.activeTab = .rooms
                } label: {
                    Text("+ Онлайн 1v1").glassPill(accent: true)
                }
            }

            // 4 Game switcher pills
            HStack(spacing: 6) {
                ForEach(ArenaGame.allCases) { g in
                    Button {
                        Haptics.light()
                        withAnimation(.spring(response: 0.28, dampingFraction: 0.78)) {
                            selectedGame = g
                        }
                    } label: {
                        Text(g.rawValue)
                            .font(.system(size: 12, weight: .heavy, design: .rounded))
                            .foregroundStyle(selectedGame == g ? SparkColors.ink : .white)
                            .padding(.horizontal, 11)
                            .frame(height: 34)
                            .background(
                                Capsule()
                                    .fill(selectedGame == g ? AnyShapeStyle(SparkColors.acidLime) : AnyShapeStyle(.ultraThinMaterial))
                            )
                    }
                }
            }

            Spacer(minLength: 4)

            switch selectedGame {
            case .tictac: tictacView
            case .mines: minesView
            case .rps: rpsView
            case .reflex: reflexView
            }

            Spacer(minLength: 4)
        }
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 92)
    }

    // MARK: - 1. Tic-Tac-Toe ∞
    private var tictacView: some View {
        VStack(spacing: 16) {
            Text("КРЕСТИКИ ∞")
                .font(.system(size: 28, weight: .black, design: .rounded))
                .foregroundStyle(SparkColors.ink)
            Text(tttWin ?? "Ходит: \(tttTurn == "X" ? "✕ Игрок 1" : "○ Игрок 2")")
                .glassPill()

            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
                ForEach(0..<9, id: \.self) { i in
                    let fading = (tttTurn == "X" && histX.count == 3 && histX.first == i)
                        || (tttTurn == "O" && histO.count == 3 && histO.first == i)
                    Button { playTtt(i) } label: {
                        Text(tttBoard[i] == "X" ? "✕" : tttBoard[i] == "O" ? "○" : "")
                            .font(.system(size: 44, weight: .black, design: .rounded))
                            .foregroundStyle(tttBoard[i] == "X" ? SparkColors.acidLime : .white)
                            .frame(maxWidth: .infinity)
                            .aspectRatio(1, contentMode: .fit)
                            .background(
                                RoundedRectangle(cornerRadius: 24)
                                    .fill(Color.white.opacity(0.18))
                                    .overlay(RoundedRectangle(cornerRadius: 24).stroke(Color.white.opacity(0.3), lineWidth: 1))
                            )
                            .opacity(fading && tttWin == nil ? 0.42 : 1.0)
                    }
                }
            }
            .frame(maxWidth: 300)

            Button { resetTtt() } label: { Text("↻ Новая партия").glassPill() }
        }
    }

    private func playTtt(_ i: Int) {
        guard tttBoard[i] == nil, tttWin == nil else { return }
        Haptics.medium()
        if tttTurn == "X" {
            if histX.count >= 3, let old = histX.first {
                histX.removeFirst()
                tttBoard[old] = nil
            }
            histX.append(i)
            tttBoard[i] = "X"
        } else {
            if histO.count >= 3, let old = histO.first {
                histO.removeFirst()
                tttBoard[old] = nil
            }
            histO.append(i)
            tttBoard[i] = "O"
        }

        let lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
        if lines.contains(where: { $0.allSatisfy { tttBoard[$0] == tttTurn } }) {
            tttWin = tttTurn == "X" ? "✕ Победил! ○ делает Действие" : "○ Победил! ✕ делает Действие"
            Haptics.success()
            store.triggerFx("🏆 ПОБЕДА!")
        } else {
            tttTurn = tttTurn == "X" ? "O" : "X"
        }
    }

    private func resetTtt() {
        Haptics.light()
        tttBoard = Array(repeating: nil, count: 9)
        histX = []
        histO = []
        tttTurn = "X"
        tttWin = nil
    }

    // MARK: - 2. Mines 4x4
    private var minesView: some View {
        VStack(spacing: 16) {
            Text("МИНЫ")
                .font(.system(size: 28, weight: .black, design: .rounded))
                .foregroundStyle(SparkColors.ink)
            Text(minesOver ? "💥 Игрок \(minesTurn) выполняет Действие!" : "Ход: Игрок \(minesTurn) · 3 мины")
                .glassPill()

            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 8) {
                ForEach(0..<16, id: \.self) { i in
                    let isOpen = revealed.contains(i)
                    let isBomb = bombs.contains(i)
                    Button {
                        guard !minesOver, !isOpen else { return }
                        revealed.insert(i)
                        if isBomb {
                            minesOver = true
                            Haptics.error()
                            store.triggerFx("💥 ИГРОК \(minesTurn)!")
                        } else {
                            Haptics.light()
                            minesTurn = minesTurn == 1 ? 2 : 1
                        }
                    } label: {
                        Text(isOpen ? (isBomb ? "💣" : "⭐") : "")
                            .font(.system(size: 26))
                            .frame(maxWidth: .infinity)
                            .aspectRatio(1, contentMode: .fit)
                            .background(
                                RoundedRectangle(cornerRadius: 18)
                                    .fill(isOpen ? (isBomb ? SparkColors.ink : SparkColors.acidLime.opacity(0.32)) : Color.white.opacity(0.18))
                                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color.white.opacity(0.3), lineWidth: 1))
                            )
                    }
                }
            }
            .frame(maxWidth: 310)

            Button {
                Haptics.light()
                bombs = Set((0..<16).shuffled().prefix(3))
                revealed = []
                minesTurn = 1
                minesOver = false
            } label: { Text("↻ Новое поле").glassPill() }
        }
    }

    // MARK: - 3. Rock Paper Scissors
    private var rpsView: some View {
        VStack(spacing: 22) {
            Text("К·Н·Б 1v1")
                .font(.system(size: 28, weight: .black, design: .rounded))
                .foregroundStyle(SparkColors.ink)
            Text(rpsStatus).glassPill()

            HStack(spacing: 14) {
                rpsButton("rock", "✊", "Камень")
                rpsButton("scissors", "✌️", "Ножницы")
                rpsButton("paper", "🖐️", "Бумага")
            }

            if rpsP1 != nil && rpsP2 != nil {
                Button {
                    Haptics.light()
                    rpsP1 = nil
                    rpsP2 = nil
                    rpsStatus = "Игрок 1 выбирает жест"
                } label: {
                    Text("ЕЩЁ РАУНД ⚡")
                        .font(.system(size: 16, weight: .black, design: .rounded))
                        .foregroundStyle(SparkColors.ink)
                        .frame(maxWidth: .infinity, minHeight: 54)
                        .background(Capsule().fill(.white))
                }
            }
        }
    }

    private func rpsButton(_ key: String, _ icon: String, _ title: String) -> some View {
        Button {
            Haptics.medium()
            if rpsP1 == nil {
                rpsP1 = key
                rpsStatus = "Теперь выбирает Игрок 2 (тайно)"
            } else if rpsP2 == nil {
                rpsP2 = key
                if rpsP1 == rpsP2 {
                    rpsStatus = "Ничья! Ещё раунд"
                } else if (rpsP1 == "rock" && rpsP2 == "scissors") || (rpsP1 == "scissors" && rpsP2 == "paper") || (rpsP1 == "paper" && rpsP2 == "rock") {
                    rpsStatus = "🏆 Игрок 1 победил — Игрок 2 делает Действие!"
                    store.triggerFx("⚡ ПОБЕДА ИГРОКА 1")
                } else {
                    rpsStatus = "🏆 Игрок 2 победил — Игрок 1 делает Действие!"
                    store.triggerFx("⚡ ПОБЕДА ИГРОКА 2")
                }
                Haptics.success()
            }
        } label: {
            VStack(spacing: 6) {
                Text(icon).font(.system(size: 38))
                Text(title).font(.system(size: 12, weight: .black, design: .rounded))
            }
            .foregroundStyle(SparkColors.ink)
            .frame(width: 96, height: 112)
            .background(
                RoundedRectangle(cornerRadius: 26)
                    .fill(.white.opacity(0.94))
                    .overlay(RoundedRectangle(cornerRadius: 26).stroke(SparkColors.ink, lineWidth: 2.5))
            )
        }
        .disabled(rpsP1 != nil && rpsP2 != nil)
    }

    // MARK: - 4. Reflex Split-Screen
    private var reflexView: some View {
        ZStack {
            VStack(spacing: 10) {
                Button { tapReflex(1) } label: {
                    VStack {
                        Text("ИГРОК 1").font(.system(size: 24, weight: .black, design: .rounded))
                        Text("Тапни первым на «ЖМИ!»").font(.caption.bold()).opacity(0.8)
                    }
                    .foregroundStyle(.white)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(RoundedRectangle(cornerRadius: 28).fill(Color.black.opacity(0.32)))
                }

                Button { tapReflex(2) } label: {
                    VStack {
                        Text("ИГРОК 2").font(.system(size: 24, weight: .black, design: .rounded))
                        Text("Тапни первым на «ЖМИ!»").font(.caption.bold()).opacity(0.8)
                    }
                    .foregroundStyle(SparkColors.ink)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(
                        RoundedRectangle(cornerRadius: 28)
                            .fill(SparkColors.acidLime)
                            .overlay(RoundedRectangle(cornerRadius: 28).stroke(SparkColors.ink, lineWidth: 2.5))
                    )
                }
            }
            .frame(height: 360)

            Button { startReflex() } label: {
                Text(reflexLabel)
                    .font(.system(size: 15, weight: .black, design: .rounded))
                    .foregroundStyle(SparkColors.ink)
                    .padding(.horizontal, 22)
                    .padding(.vertical, 14)
                    .background(
                        Capsule()
                            .fill(.white)
                            .overlay(Capsule().stroke(SparkColors.ink, lineWidth: 3))
                    )
                    .shadow(color: .black.opacity(0.3), radius: 14, y: 6)
            }
        }
    }

    private func startReflex() {
        Haptics.light()
        reflexState = "wait"
        reflexLabel = "ЖДИ СИГНАЛ..."
        let delay = Double.random(in: 1.4...3.6)
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
            guard reflexState == "wait" else { return }
            reflexState = "go"
            reflexLabel = "ЖМИ!! ⚡"
            reflexStart = Date()
            Haptics.medium()
        }
    }

    private func tapReflex(_ player: Int) {
        if reflexState == "wait" {
            reflexState = "done"
            reflexLabel = "Фальстарт Игрока \(player)!"
            Haptics.error()
        } else if reflexState == "go" {
            let ms = Int(Date().timeIntervalSince(reflexStart) * 1000)
            reflexState = "done"
            reflexLabel = "⚡ Игрок \(player): \(ms) мс!"
            Haptics.success()
            store.triggerFx("⚡ \(ms) мс!")
        }
    }
}
