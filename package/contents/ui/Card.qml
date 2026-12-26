import QtQuick
import org.kde.kirigami as Kirigami
import "card.js" as Draw

// The whole card, as big as fits. Turns into the tall version when there is more height than width.
Item {
    id: card
    property var numbers
    property string title
    property string family
    property var drawn: null
    readonly property bool tall: height > width
    // the title and the date have no tile behind them, so they follow the theme
    readonly property bool light: Kirigami.ColorUtils.brightnessForColor(Kirigami.Theme.textColor) === Kirigami.ColorUtils.Dark

    onNumbersChanged: draw()
    onTitleChanged: draw()
    onFamilyChanged: draw()
    onTallChanged: draw()
    onLightChanged: draw()
    Component.onCompleted: draw()

    function draw() {
        if (numbers && family)
            drawn = Draw.draw(numbers, title, measure, tall, light)
    }
    function measure(text, size, weight) {
        ruler.font.pixelSize = Math.round(size)
        ruler.font.weight = weight
        ruler.text = text
        const zoom = size / Math.round(size), ink = ruler.tightBoundingRect
        return { width: ruler.advanceWidth * zoom, left: ink.x * zoom, ascent: -ink.y * zoom, descent: Math.max(0, ink.y + ink.height) * zoom }
    }
    TextMetrics { id: ruler; font.family: card.family }

    Item {
        visible: card.drawn !== null
        readonly property real zoom: card.drawn ? Math.min(card.width / card.drawn.w, card.height / card.drawn.h) : 1
        scale: zoom
        transformOrigin: Item.TopLeft
        x: card.drawn ? (card.width - card.drawn.w * zoom) / 2 - card.drawn.x * zoom : 0
        y: card.drawn ? (card.height - card.drawn.h * zoom) / 2 - card.drawn.y * zoom : 0

        Repeater {
            model: card.drawn?.rects ?? []
            Rectangle {
                required property var modelData
                x: modelData.x; y: modelData.y; width: modelData.w; height: modelData.h
                radius: modelData.r; color: modelData.fill; antialiasing: true
            }
        }
        Repeater {
            model: card.drawn?.marks ?? []
            Logo {
                required property var modelData
                x: modelData.x; y: modelData.y; mark: modelData.m; color: modelData.fill
                size: Math.max(mark.w, mark.h) * modelData.scale
            }
        }
        Repeater {
            model: card.drawn?.texts ?? []
            Text {
                required property var modelData
                x: modelData.x - width * modelData.anchor; y: modelData.y - baselineOffset
                text: modelData.s; color: modelData.fill; textFormat: Text.PlainText
                font.family: card.family; font.pixelSize: Math.round(modelData.size); font.weight: modelData.w; font.letterSpacing: modelData.track
                renderType: Text.CurveRendering
            }
        }
    }
}
