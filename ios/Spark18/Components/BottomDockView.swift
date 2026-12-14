import SwiftUI

struct BottomDockView: View {
    @Binding var activeTab: AppTab
    let heat: HeatLevel

    var body: some View {
        HStack(spacing: 0) {
            dockButton(tab: .arena, icon: "gamecontroller.fill", title: "Арена")
            dockButton(tab: .rooms, icon: "person.2.fill", title: "Комнаты")

            // CENTERED SPARK MASCOT HUB BUTTON
            Button {
                Haptics.medium()
                withAnimation(.spring(response: 0.3, dampingFraction: 0.7)) {
                    activeTab = .hub
                }
            } label: {
                ZStack {
                    Circle()
                        .fill(Color.black.opacity(0.72))
                        .overlay(
                            Circle()
                                .stroke(activeTab == .hub ? SparkColors.acidLime : Color.white.opacity(0.35), lineWidth: 3)
                        )
                        .frame(width: 64, height: 64)
                        .shadow(color: .black.opacity(0.35), radius: 14, y: 6)

                    SparkStarShape()
                        .fill(heat.sparkFill)
                        .overlay(SparkStarShape().stroke(SparkColors.ink, lineWidth: 2.2))
                        .frame(width: 46, height: 46)
                        .overlay(
                            VStack(spacing: 3) {
                                HStack(spacing: 6) {
                                    Circle().fill(SparkColors.ink).frame(width: 5, height: 6)
                                    Circle().fill(SparkColors.ink).frame(width: 5, height: 6)
                                }
                                Path { p in
                                    p.move(to: CGPoint(x: 0, y: 0))
                                    p.addQuadCurve(to: CGPoint(x: 12, y: 0), control: CGPoint(x: 6, y: 6))
                                }
                                .stroke(SparkColors.ink, style: StrokeStyle(lineWidth: 2.2, lineCap: .round))
                                .frame(width: 12, height: 5)
                            }
                        )
                }
                .scaleEffect(activeTab == .hub ? 1.08 : 0.98)
                .offset(y: -12)
            }
            .frame(maxWidth: .infinity)

            dockButton(tab: .wall, icon: "bubble.left.and.bubble.right.fill", title: "Стена")
            dockButton(tab: .profile, icon: "person.fill", title: "Профиль")
        }
        .padding(.horizontal, 10)
        .frame(height: 66)
        .background(
            Capsule()
                .fill(.ultraThinMaterial)
                .environment(\.colorScheme, .dark)
                .overlay(Capsule().stroke(Color.white.opacity(0.22), lineWidth: 1))
                .shadow(color: .black.opacity(0.32), radius: 20, y: 10)
        )
        .padding(.horizontal, 14)
        .padding(.bottom, 6)
    }

    private func dockButton(tab: AppTab, icon: String, title: String) -> some View {
        Button {
            Haptics.light()
            withAnimation(.spring(response: 0.28, dampingFraction: 0.72)) {
                activeTab = tab
            }
        } label: {
            VStack(spacing: 3) {
                Image(systemName: icon)
                    .font(.system(size: 18, weight: .bold))
                Text(title)
                    .font(.system(size: 10.5, weight: .bold, design: .rounded))
            }
            .foregroundStyle(activeTab == tab ? SparkColors.acidLime : Color.white.opacity(0.68))
            .frame(maxWidth: .infinity, minHeight: 46)
            .offset(y: activeTab == tab ? -2 : 0)
        }
    }
}
