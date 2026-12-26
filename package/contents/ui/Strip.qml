import QtQuick
import QtQuick.Layouts
import "card.js" as Draw

// The taskbar version: a few small tiles in the card's colours. Click opens the whole card.
MouseArea {
    id: strip
    property var numbers
    property bool problem
    property string family
    property bool small: false
    property bool upright: false
    readonly property bool wordy: !small && !upright
    readonly property real tile: Math.min(30, upright ? width : height)
    readonly property var model: numbers?.week ?? numbers?.main ?? null
    readonly property var logo: numbers?.logos[model?.family] ?? null
    readonly property int most: Math.max(1, ...(numbers?.fortnight ?? []))

    Layout.minimumWidth: upright ? 0 : tiles.implicitWidth
    Layout.preferredWidth: Layout.minimumWidth
    Layout.minimumHeight: upright ? tiles.implicitHeight : 0
    Layout.preferredHeight: Layout.minimumHeight

    component Tile: Rectangle {
        default property alias parts: row.data
        implicitHeight: strip.tile
        implicitWidth: Math.max(strip.tile, row.implicitWidth + strip.tile * .54)
        radius: strip.tile * .27
        Row { id: row; anchors.centerIn: parent; spacing: strip.tile * .17; height: strip.tile }
    }
    component Words: Text {
        height: strip.tile
        verticalAlignment: Text.AlignVCenter
        font.family: strip.family; font.pixelSize: Math.round(strip.tile * .5); font.weight: 700; font.letterSpacing: -.01 * strip.tile
        textFormat: Text.PlainText
    }

    Grid {
        id: tiles
        anchors.centerIn: parent
        columns: strip.upright ? 1 : 9
        spacing: 4
        horizontalItemAlignment: Grid.AlignHCenter

        Tile {
            visible: !strip.numbers
            color: "#191D29"
            Words { text: strip.problem ? "!" : "…"; color: strip.problem ? "#FFC98A" : "#F4EFE6" }
        }
        Tile {
            visible: strip.model !== null && (strip.wordy || strip.logo !== null)
            color: "#191D29"
            Logo {
                visible: strip.logo !== null
                anchors.verticalCenter: parent.verticalCenter
                mark: strip.logo
                color: Draw.COLOR[strip.model?.family] ?? "transparent"
                size: strip.tile * .56
            }
            Rectangle {
                visible: strip.logo === null
                anchors.verticalCenter: parent.verticalCenter
                width: strip.tile * .37; height: width; radius: width * .27
                color: Draw.COLOR[strip.model?.family] ?? "transparent"
            }
            Words { visible: strip.wordy; text: strip.model?.name ?? ""; color: Draw.COLOR[strip.model?.family] ?? "transparent" }
        }
        Tile {
            visible: !!strip.numbers
            color: "#153CC6"
            Words { text: strip.numbers?.working ?? "?"; color: "#FFFFFF" }
            Words { visible: strip.wordy; text: "working"; color: "#DBFFFFFF"; font.weight: 600 }
        }
        Tile {
            visible: !!strip.numbers && strip.wordy
            color: "#DDFB4B"
            Row {
                anchors.verticalCenter: parent.verticalCenter
                height: strip.tile * .56; spacing: 2
                Repeater {
                    model: strip.numbers?.fortnight ?? []
                    Rectangle {
                        required property int modelData
                        required property int index
                        anchors.bottom: parent?.bottom
                        width: 3; radius: 1; height: Math.max(2, modelData / strip.most * parent.height)
                        color: index === 13 ? "#3D1BA8" : "#D1111214"
                    }
                }
            }
        }
        Tile {
            visible: !!strip.numbers
            color: "#B81D0C"
            Words { text: strip.numbers?.today ?? 0; color: "#FFF6EC" }
            Words { visible: strip.wordy; text: "today"; color: "#E0FFF6EC"; font.weight: 600 }
        }
    }
}
