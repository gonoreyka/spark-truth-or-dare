import SwiftUI

struct SparkFxOverlay: View {
    let burst: FxBurst?
    @State private var animate = false

    private let colors: [Color] = [
        SparkColors.acidLime,
        .white,
        Color(hex: 0xFF9F1C),
        Color(hex: 0xFF4D8D),
        Color(hex: 0x22C7B8)
    ]

    var body: some View {
        if let burst {
            ZStack {
                ForEach(0..<14, id: \.self) { i in
                    let angle = (Double(i) / 14.0) * .pi * 2.0
                    let dist: CGFloat = animate ? CGFloat(100 + (i % 3) * 35) : 6

                    SparkStarShape()
                        .fill(colors[i % colors.count])
                        .overlay(SparkStarShape().stroke(SparkColors.ink, lineWidth: 2))
                        .frame(width: 26, height: 26)
                        .offset(
                            x: cos(angle) * dist,
                            y: sin(angle) * dist + (animate ? 30 : 0)
                        )
                        .rotationEffect(.degrees(animate ? Double(i * 42) : 0))
                        .scaleEffect(animate ? 0.25 : 1.0)
                        .opacity(animate ? 0 : 1)
                }

                if !burst.label.isEmpty {
                    Text(burst.label)
                        .font(.system(size: 17, weight: .black, design: .rounded))
                        .foregroundStyle(SparkColors.ink)
                        .padding(.horizontal, 22)
                        .padding(.vertical, 11)
                        .background(
                            Capsule()
                                .fill(SparkColors.acidLime)
                                .overlay(Capsule().stroke(SparkColors.ink, lineWidth: 3))
                        )
                        .shadow(color: .black.opacity(0.28), radius: 14, y: 8)
                        .offset(y: animate ? -70 : 10)
                        .opacity(animate ? 0 : 1)
                }
            }
            .allowsHitTesting(false)
            .onAppear {
                animate = false
                withAnimation(.easeOut(duration: 1.25)) {
                    animate = true
                }
            }
            .id(burst.id)
        }
    }
}
