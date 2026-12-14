import SwiftUI

struct HubView: View {
    @Bindable var store: SparkStore
    var onStartPlay: () -> Void
    var onOpenBottle: () -> Void

    @State private var showDeckPicker = false
    @State private var showPlayersSheet = false
    @State private var deckQuery = ""
    @State private var newPlayer = ""

    private var heatBinding: Binding<Double> {
        Binding(
            get: { Double(store.heat.rawValue) },
            set: { val in
                let next = HeatLevel(rawValue: Int(val.rounded())) ?? .medium
                if next != store.heat {
                    Haptics.selection()
                    withAnimation(.spring(response: 0.35, dampingFraction: 0.72)) {
                        store.heat = next
                    }
                }
            }
        )
    }

    var body: some View {
        VStack(spacing: 12) {
            // TOP MODE SWITCHER: Оффлайн / Онлайн
            HStack(spacing: 4) {
                modeButton("Оффлайн", target: .offline)
                modeButton("Онлайн", target: .online, showDot: true)
            }
            .padding(4)
            .background(
                Capsule()
                    .fill(.ultraThinMaterial)
                    .environment(\.colorScheme, .dark)
                    .overlay(Capsule().stroke(Color.white.opacity(0.26), lineWidth: 1))
            )

            // CONTEXT STATUS PILLS
            if store.mode == .online {
                HStack(spacing: 6) {
                    Circle().fill(SparkColors.neonGreen).frame(width: 8, height: 8)
                    Text("\(store.onlineCount) в сети")
                        .monospacedDigit()
                }
                .glassPill()
            } else {
                HStack(spacing: 8) {
                    Button {
                        Haptics.light()
                        showPlayersSheet = true
                    } label: {
                        Text("👥 \(store.players.count) игрока").glassPill()
                    }
                    Button {
                        Haptics.light()
                        onOpenBottle()
                    } label: {
                        Text("🍾 Бутылочка").glassPill()
                    }
                    if store.dailyReady {
                        Button { store.claimDaily() } label: {
                            Text("🎁 +50").glassPill(accent: true)
                        }
                    }
                }
            }

            Spacer(minLength: 4)

            // HERO: GIANT SPARK WORDMARK + 6-LAYER RIGGED MASCOT
            ZStack(alignment: .top) {
                Text("SPARK")
                    .font(.system(size: 74, weight: .black, design: .rounded))
                    .tracking(-3)
                    .foregroundStyle(SparkColors.ink)
                    .offset(y: -14)

                SparkMascotView(heat: store.heat, size: 214) {
                    store.triggerFx("⚡ SPARK!")
                }
                .padding(.top, 26)
            }

            Spacer(minLength: 4)

            // DECK CAROUSEL (< ✨ Флирт и химия · 15 колод ▾ >)
            HStack(spacing: 8) {
                Button {
                    Haptics.selection()
                    let count = max(1, store.decks.count)
                    store.selectedDeckIndex = (store.selectedDeckIndex - 1 + count) % count
                } label: {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 38, height: 38)
                        .background(Circle().fill(.ultraThinMaterial).environment(\.colorScheme, .dark))
                }

                Button {
                    Haptics.light()
                    showDeckPicker = true
                } label: {
                    HStack(spacing: 5) {
                        Text("\(store.currentDeck.emoji) \(store.currentDeck.title)")
                            .lineLimit(1)
                        Text("· \(max(15, store.decks.count - 1)) колод ▾")
                            .opacity(0.75)
                    }
                    .frame(maxWidth: .infinity)
                    .glassPill()
                }

                Button {
                    Haptics.selection()
                    let count = max(1, store.decks.count)
                    store.selectedDeckIndex = (store.selectedDeckIndex + 1) % count
                } label: {
                    Image(systemName: "chevron.right")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 38, height: 38)
                        .background(Circle().fill(.ultraThinMaterial).environment(\.colorScheme, .dark))
                }
            }

            // DYNAMIC 3-STATE HEAT SLIDER
            VStack(spacing: 6) {
                Text("Жёсткость: \(store.heat.badge)")
                    .font(.system(size: 13.5, weight: .heavy, design: .rounded))
                    .foregroundStyle(.white)
                    .shadow(color: .black.opacity(0.2), radius: 4, y: 1)

                Slider(value: heatBinding, in: 0...2, step: 1)
                    .tint(SparkColors.acidLime)

                HStack {
                    ForEach(HeatLevel.allCases) { lvl in
                        Button {
                            Haptics.selection()
                            withAnimation(.spring(response: 0.35, dampingFraction: 0.72)) {
                                store.heat = lvl
                            }
                        } label: {
                            Text(lvl.title)
                                .font(.system(size: 11.5, weight: store.heat == lvl ? .heavy : .semibold, design: .rounded))
                                .foregroundStyle(store.heat == lvl ? .white : .white.opacity(0.7))
                        }
                        if lvl != .hardcore { Spacer() }
                    }
                }
            }
            .padding(.horizontal, 4)

            // PRIMARY CTA
            Button {
                Haptics.medium()
                if store.mode == .online {
                    store.activeTab = .rooms
                } else {
                    onStartPlay()
                }
            } label: {
                HStack(spacing: 8) {
                    Text(store.mode == .online ? "НАЙТИ ИГРОКА 1v1" : "ИГРАТЬ")
                    Text("⚡")
                }
                .font(.system(size: 16, weight: .black, design: .rounded))
                .foregroundStyle(SparkColors.ink)
                .frame(maxWidth: .infinity, minHeight: 58)
                .background(Capsule().fill(.white))
                .shadow(color: .black.opacity(0.24), radius: 18, y: 10)
            }
        }
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 92)
        .sheet(isPresented: $showDeckPicker) {
            deckPickerSheet
        }
        .sheet(isPresented: $showPlayersSheet) {
            playersSheet
        }
    }

    private func modeButton(_ title: String, target: PlayMode, showDot: Bool = false) -> some View {
        Button {
            Haptics.light()
            withAnimation(.spring(response: 0.28, dampingFraction: 0.78)) {
                store.mode = target
            }
        } label: {
            HStack(spacing: 5) {
                Text(title)
                if showDot {
                    Circle().fill(SparkColors.neonGreen).frame(width: 7, height: 7)
                }
            }
            .font(.system(size: 13, weight: .heavy, design: .rounded))
            .foregroundStyle(store.mode == target ? SparkColors.ink : .white.opacity(0.8))
            .padding(.horizontal, 18)
            .frame(height: 36)
            .background(Capsule().fill(store.mode == target ? .white : .clear))
        }
    }

    private var deckPickerSheet: some View {
        NavigationStack {
            List {
                ForEach(Array(store.decks.enumerated()), id: \.element.id) { idx, d in
                    if deckQuery.isEmpty || d.title.localizedCaseInsensitiveContains(deckQuery) {
                        Button {
                            Haptics.light()
                            store.selectedDeckIndex = idx
                            showDeckPicker = false
                        } label: {
                            HStack {
                                Text(d.emoji).font(.title2)
                                VStack(alignment: .leading, spacing: 2) {
                                    HStack(spacing: 6) {
                                        Text(d.title).fontWeight(.bold)
                                        if d.vip {
                                            Text("VIP 18+")
                                                .font(.caption2.bold())
                                                .padding(.horizontal, 6)
                                                .padding(.vertical, 2)
                                                .background(Capsule().fill(SparkColors.acidLime))
                                                .foregroundStyle(SparkColors.ink)
                                        }
                                    }
                                    Text(d.key == "mix" ? "Все доступные колоды" : "\(d.totalCount) заданий")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                                if idx == store.selectedDeckIndex {
                                    Image(systemName: "checkmark.circle.fill").foregroundStyle(.orange)
                                }
                            }
                        }
                        .foregroundStyle(.primary)
                    }
                }
            }
            .searchable(text: $deckQuery, prompt: "Поиск колоды...")
            .navigationTitle("Колоды (\(store.decks.count))")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Готово") { showDeckPicker = false }
                }
            }
        }
        .presentationDetents([.large])
    }

    private var playersSheet: some View {
        NavigationStack {
            List {
                Section("Игроки за столом") {
                    ForEach(store.players, id: \.self) { name in
                        Text(name).fontWeight(.semibold)
                    }
                    .onDelete { offsets in
                        if store.players.count > 1 {
                            store.players.remove(atOffsets: offsets)
                        }
                    }
                }
                Section("Добавить игрока") {
                    HStack {
                        TextField("Имя игрока", text: $newPlayer)
                        Button("Добавить") {
                            let clean = newPlayer.trimmingCharacters(in: .whitespaces)
                            if !clean.isEmpty {
                                store.players.append(clean)
                                newPlayer = ""
                                Haptics.light()
                            }
                        }
                        .disabled(newPlayer.trimmingCharacters(in: .whitespaces).isEmpty)
                    }
                }
            }
            .navigationTitle("Игроки")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Готово") { showPlayersSheet = false }
                }
            }
        }
        .presentationDetents([.medium])
    }
}
