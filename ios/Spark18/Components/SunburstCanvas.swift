import SwiftUI

struct SunburstCanvas: View {
    let heat: HeatLevel
    let mood: MoodTheme

    var body: some View {
        let (rayA, rayB) = mood.rays(for: heat)

        TimelineView(.animation(minimumInterval: 1.0 / 60.0)) { timeline in
            let elapsed = timeline.date.timeIntervalSinceReferenceDate
            let angleDeg = (elapsed * 5.0).truncatingRemainder(dividingBy: 360.0)

            Canvas { context, size in
                let center = CGPoint(x: size.width / 2, y: size.height * 0.44)
                let radius = hypot(size.width, size.height) * 1.1
                let sliceCount = 36
                let sliceAngle = 360.0 / Double(sliceCount)

                context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(rayB))

                for i in 0..<sliceCount where i.isMultiple(of: 2) {
                    let start = Angle.degrees(Double(i) * sliceAngle + angleDeg)
                    let end = Angle.degrees(Double(i + 1) * sliceAngle + angleDeg)

                    var path = Path()
                    path.move(to: center)
                    path.addArc(center: center, radius: radius, startAngle: start, endAngle: end, clockwise: false)
                    path.closeSubpath()

                    context.fill(path, with: .color(rayA))
                }
            }
            .overlay(
                RadialGradient(
                    colors: [Color.white.opacity(0.18), .clear, Color.black.opacity(0.28)],
                    center: .init(x: 0.5, y: 0.42),
                    startRadius: 20,
                    endRadius: 480
                )
            )
        }
        .ignoresSafeArea()
        .animation(.easeInOut(duration: 0.48), value: heat)
        .animation(.easeInOut(duration: 0.48), value: mood)
    }
}
