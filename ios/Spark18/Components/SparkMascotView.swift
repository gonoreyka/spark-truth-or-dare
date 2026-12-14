import SwiftUI

struct SparkStarShape: Shape {
    let points: Int = 14
    let innerRatio: CGFloat = 0.68

    func path(in rect: CGRect) -> Path {
        let center = CGPoint(x: rect.midX, y: rect.midY)
        let outerR = min(rect.width, rect.height) * 0.48
        let innerR = outerR * innerRatio
        var path = Path()
        let total = points * 2

        for i in 0..<total {
            let angle = (Double(i) / Double(total)) * .pi * 2.0 - .pi / 2.0
            let r = i.isMultiple(of: 2) ? outerR : innerR
            let pt = CGPoint(
                x: center.x + CGFloat(cos(angle)) * r,
                y: center.y + CGFloat(sin(angle)) * r
            )
            if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
        }
        path.closeSubpath()
        return path
    }
}

struct SparkMascotView: View {
    let heat: HeatLevel
    var size: CGFloat = 200
    var scanning: Bool = false
    var onPoke: (() -> Void)? = nil

    @State private var scaleX: CGFloat = 1.0
    @State private var scaleY: CGFloat = 1.0
    @State private var rotation: Double = 0.0
    @State private var isBlinking: Bool = false
    @State private var pupilOffset: CGSize = .zero
    @State private var breathe: Bool = false

    private let blinkTimer = Timer.publish(every: 3.1, on: .main, in: .common).autoconnect()

    var body: some View {
        ZStack {
            // Layer 1: Ambient Dashed Halo
            Circle()
                .stroke(Color.white.opacity(0.24), style: StrokeStyle(lineWidth: 2, dash: [8, 12]))
                .frame(width: size * 0.92, height: size * 0.92)
                .rotationEffect(.degrees(breathe ? 360 : 0))
                .animation(.linear(duration: 28).repeatForever(autoreverses: false), value: breathe)

            // Layer 2 + 3: Spiky Starburst Body with Squash & Stretch
            ZStack {
                SparkStarShape()
                    .fill(heat.sparkFill)
                    .overlay(
                        SparkStarShape()
                            .stroke(SparkColors.ink, style: StrokeStyle(lineWidth: size * 0.032, lineJoin: .round))
                    )
                    .shadow(color: .black.opacity(0.24), radius: 18, y: 12)

                // Layer 4: 2.5D Parallax Face Group
                VStack(spacing: size * 0.05) {
                    // Brows for Hardcore / Light
                    if heat == .hardcore {
                        HStack(spacing: size * 0.08) {
                            Capsule()
                                .fill(SparkColors.ink)
                                .frame(width: size * 0.14, height: size * 0.028)
                                .rotationEffect(.degrees(18))
                            Capsule()
                                .fill(SparkColors.ink)
                                .frame(width: size * 0.14, height: size * 0.028)
                                .rotationEffect(.degrees(-18))
                        }
                        .offset(y: size * 0.02)
                    }

                    // Layer 5: Eyes + Blinking Eyelids + Tracking Pupils
                    HStack(spacing: size * 0.11) {
                        eyeView(tilt: -7)
                        eyeView(tilt: 7)
                    }

                    // Layer 6: Morphing Mouth
                    mouthView
                }
                .offset(x: pupilOffset.width * 0.65, y: pupilOffset.height * 0.65)
            }
            .frame(width: size, height: size)
            .scaleEffect(x: scaleX, y: scaleY, anchor: .init(x: 0.5, y: 0.82))
            .rotationEffect(.degrees(rotation))
            .offset(y: breathe ? -4 : 3)
            .animation(.easeInOut(duration: 2.2).repeatForever(autoreverses: true), value: breathe)
        }
        .contentShape(Circle())
        .gesture(
            DragGesture(minimumDistance: 0)
                .onChanged { value in
                    let dx = max(-6, min(6, (value.location.x - size / 2) * 0.08))
                    let dy = max(-4, min(4, (value.location.y - size / 2) * 0.08))
                    withAnimation(.interactiveSpring(response: 0.18, dampingFraction: 0.7)) {
                        pupilOffset = CGSize(width: dx, height: dy)
                    }
                }
                .onEnded { _ in
                    triggerSquash()
                    withAnimation(.spring(response: 0.35, dampingFraction: 0.6)) {
                        pupilOffset = .zero
                    }
                }
        )
        .onAppear {
            breathe = true
        }
        .onChange(of: heat) { _, _ in
            triggerJump()
        }
        .onReceive(blinkTimer) { _ in
            withAnimation(.easeInOut(duration: 0.09)) { isBlinking = true }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.11) {
                withAnimation(.easeInOut(duration: 0.1)) { isBlinking = false }
            }
        }
    }

    private func eyeView(tilt: Double) -> some View {
        ZStack {
            Capsule()
                .fill(SparkColors.ink)
                .frame(width: size * 0.125, height: size * 0.17)
                .rotationEffect(.degrees(tilt))
            Circle()
                .fill(.white)
                .frame(width: size * 0.048, height: size * 0.048)
                .offset(x: -size * 0.015 + pupilOffset.width, y: -size * 0.025 + pupilOffset.height)
        }
        .scaleEffect(y: isBlinking ? 0.08 : 1.0)
    }

    @ViewBuilder
    private var mouthView: some View {
        if heat == .hardcore {
            // Devilish grin with fangs
            ZStack(alignment: .top) {
                Path { p in
                    p.move(to: CGPoint(x: 0, y: 2))
                    p.addQuadCurve(to: CGPoint(x: size * 0.28, y: 2), control: CGPoint(x: size * 0.14, y: size * 0.16))
                    p.closeSubpath()
                }
                .fill(SparkColors.ink)
                .frame(width: size * 0.28, height: size * 0.12)

                HStack(spacing: size * 0.08) {
                    TriangleFang().fill(.white).frame(width: size * 0.04, height: size * 0.04)
                    TriangleFang().fill(.white).frame(width: size * 0.04, height: size * 0.04)
                }
                .offset(y: 3)
            }
        } else {
            Path { p in
                let w = size * 0.24
                p.move(to: CGPoint(x: 0, y: 0))
                p.addQuadCurve(
                    to: CGPoint(x: w, y: heat == .medium ? -3 : 0),
                    control: CGPoint(x: w * 0.5, y: heat == .light ? size * 0.10 : size * 0.13)
                )
            }
            .stroke(SparkColors.ink, style: StrokeStyle(lineWidth: size * 0.032, lineCap: .round))
            .frame(width: size * 0.24, height: size * 0.1)
        }
    }

    private func triggerSquash() {
        Haptics.medium()
        onPoke?()
        withAnimation(.interpolatingSpring(stiffness: 280, damping: 12)) {
            scaleX = 1.18
            scaleY = 0.84
            rotation = Double.random(in: -7...7)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.11) {
            withAnimation(.interpolatingSpring(stiffness: 240, damping: 13)) {
                scaleX = 1.0
                scaleY = 1.0
                rotation = 0
            }
        }
    }

    private func triggerJump() {
        withAnimation(.interpolatingSpring(stiffness: 260, damping: 12)) {
            scaleX = 0.88
            scaleY = 1.15
            rotation = heat == .hardcore ? 8 : -5
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.14) {
            withAnimation(.interpolatingSpring(stiffness: 220, damping: 14)) {
                scaleX = 1.0
                scaleY = 1.0
                rotation = 0
            }
        }
    }
}

private struct TriangleFang: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 0, y: 0))
        p.addLine(to: CGPoint(x: rect.maxX, y: 0))
        p.addLine(to: CGPoint(x: rect.midX, y: rect.maxY))
        p.closeSubpath()
        return p
    }
}
