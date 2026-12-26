import QtQuick
import QtQuick.Shapes

// A logo from the user's own logos.json, `size` pixels at its longest side. This project ships none.
Item {
    id: logo
    property var mark
    property color color
    property real size: 0
    readonly property real zoom: mark ? size / Math.max(mark.w, mark.h) : 0
    width: mark ? mark.w * zoom : 0
    height: mark ? mark.h * zoom : 0

    Shape {
        preferredRendererType: Shape.CurveRenderer
        transform: [
            Translate { x: -(logo.mark?.x ?? 0); y: -(logo.mark?.y ?? 0) },
            Scale { xScale: logo.zoom; yScale: logo.zoom }
        ]
        ShapePath {
            fillColor: logo.color
            strokeWidth: -1
            fillRule: logo.mark?.even ? ShapePath.OddEvenFill : ShapePath.WindingFill
            PathSvg { path: logo.mark?.d ?? "" }
        }
    }
}
