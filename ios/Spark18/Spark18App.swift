import SwiftUI

@main
struct Spark18App: App {
    @State private var store = SparkStore()

    var body: some Scene {
        WindowGroup {
            RootView(store: store)
                .preferredColorScheme(.dark)
        }
    }
}

struct RootView: View {
    @Bindable var store: SparkStore
    @State private var activePlayMode: PlayScreenMode? = nil

    var body: some View {
        ZStack {
            // 100% Full-Bleed 120Hz GPU Sunburst Canvas
            SunburstCanvas(heat: store.heat, mood: store.mood)

            // Active Tab / Gameplay Stage
            Group {
                if store.activeTab == .hub, let playMode = activePlayMode {
                    PlayFlowView(store: store, screen: playMode) {
                        withAnimation(.spring(response: 0.3, dampingFraction: 0.78)) {
                            activePlayMode = nil
                        }
                    }
                } else {
                    switch store.activeTab {
                    case .hub:
                        HubView(
                            store: store,
                            onStartPlay: {
                                withAnimation(.spring(response: 0.3, dampingFraction: 0.78)) {
                                    activePlayMode = .turn
                                }
                            },
                            onOpenBottle: {
                                withAnimation(.spring(response: 0.3, dampingFraction: 0.78)) {
                                    activePlayMode = .bottle
                                }
                            }
                        )
                    case .arena:
                        ArenaView(store: store)
                    case .rooms:
                        RoomsView(store: store)
                    case .wall:
                        WallView(store: store)
                    case .profile:
                        ProfileView(store: store)
                    }
                }
            }
            .transition(.opacity)

            // Floating 5-Item Frosted Glass Bottom Dock
            VStack {
                Spacer()
                BottomDockView(activeTab: Binding(
                    get: { store.activeTab },
                    set: { newTab in
                        activePlayMode = nil
                        store.activeTab = newTab
                    }
                ), heat: store.heat)
            }

            // Dynamic Pop-Out 3D Sparks FX Layer
            SparkFxOverlay(burst: store.fxBurst)

            // Top Toast Banner
            if let msg = store.toastMessage {
                VStack {
                    Text(msg)
                        .font(.system(size: 13, weight: .heavy, design: .rounded))
                        .foregroundStyle(SparkColors.acidLime)
                        .padding(.horizontal, 18)
                        .padding(.vertical, 10)
                        .background(Capsule().fill(SparkColors.ink))
                        .shadow(color: .black.opacity(0.35), radius: 14, y: 6)
                        .padding(.top, 12)
                    Spacer()
                }
                .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .animation(.spring(response: 0.32, dampingFraction: 0.78), value: store.activeTab)
        .animation(.easeOut(duration: 0.22), value: store.toastMessage)
    }
}
