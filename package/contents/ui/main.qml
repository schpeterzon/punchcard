import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.components as PlasmaComponents
import org.kde.plasma.plasma5support as Support
import "card.js" as Draw

PlasmoidItem {
    id: root

    property var numbers: null
    property string problem: ""
    readonly property string family: semi.status === FontLoader.Ready && bold.status === FontLoader.Ready ? bold.font.family : ""
    // only plain computer names go into the command
    readonly property string machines: Plasmoid.configuration.machines.split(/\s+/).filter(name => /^\w[\w.@-]*$/.test(name)).join(" ")
    readonly property string command: `sh ${script("node.sh")} ${script("count.mjs")} ${machines}`

    Plasmoid.backgroundHints: PlasmaCore.Types.ShadowBackground | PlasmaCore.Types.ConfigurableBackground
    preferredRepresentation: Plasmoid.formFactor === PlasmaCore.Types.Planar ? fullRepresentation : compactRepresentation
    toolTipTextFormat: Text.PlainText
    toolTipMainText: numbers ? `${numbers.working ?? "?"} working now, ${numbers.today} ${Draw.words(numbers.today, "prompt")} today` : "Punchcard"
    toolTipSubText: {
        if (!numbers)
            return problem || "Counting…"
        const lost = numbers.missing.map(m => `${m.host} did not answer: ${m.why}`)
        return [`${numbers.thisWeek} ${Draw.words(numbers.thisWeek, "prompt")} in the last 7 days`, ...(problem ? [problem] : lost.length ? lost : [`Updated ${numbers.updated}`])].join("\n")
    }

    Plasmoid.contextualActions: [
        PlasmaCore.Action {
            text: "Count again now"
            icon.name: "view-refresh"
            onTriggered: root.count()
        }
    ]

    onCommandChanged: count()

    function script(name) {
        const path = decodeURIComponent(String(Qt.resolvedUrl(`../code/${name}`)).replace("file://", ""))
        return `'${path.replace(/'/g, "'\\''")}'`
    }
    function count() {
        shell.connectSource(command)
    }

    FontLoader { id: semi; source: "../fonts/InterSemiBold.ttf" }
    FontLoader { id: bold; source: "../fonts/InterBold.ttf" }

    Support.DataSource {
        id: shell
        engine: "executable"
        onNewData: (source, result) => {
            disconnectSource(source)
            if (source !== root.command)
                return // the settings changed meanwhile
            try {
                root.numbers = JSON.parse(result.stdout)
                root.problem = ""
            } catch (error) {
                root.problem = result.stderr.trim() || "The count gave no answer"
            }
        }
    }
    Timer {
        interval: Math.max(1, Plasmoid.configuration.minutes) * 60000
        running: true; repeat: true; triggeredOnStart: true
        onTriggered: root.count()
    }

    compactRepresentation: Strip {
        numbers: root.numbers
        problem: root.problem !== ""
        family: root.family
        small: Plasmoid.configuration.small
        upright: Plasmoid.formFactor === PlasmaCore.Types.Vertical
        onClicked: root.expanded = !root.expanded
        Accessible.role: Accessible.Button
        Accessible.name: root.toolTipMainText
    }
    fullRepresentation: Item {
        Layout.minimumWidth: 320; Layout.minimumHeight: 180
        Layout.preferredWidth: 960; Layout.preferredHeight: 534

        // Plasma can save a popup's temporary size before the first open.
        // Only resize our own popup when the card joins it. On the desktop
        // this window belongs to the whole desktop, and Plasma owns the settings.
        Window.onWindowChanged: {
            const popup = Window.window
            if (!(popup instanceof PlasmaCore.AppletPopup) || popup.appletInterface !== root)
                return
            const dx = popup.leftPadding + popup.rightPadding
            const dy = popup.topPadding + popup.bottomPadding
            if (Draw.isPlaceholder(popup.width - dx, popup.height - dy)) {
                popup.width = Math.min(Layout.preferredWidth + dx, popup.maximumWidth)
                popup.height = Math.min(Layout.preferredHeight + dy, popup.maximumHeight)
            }
        }

        Card {
            anchors.fill: parent
            numbers: root.numbers
            title: Plasmoid.configuration.title
            family: root.family
        }
        PlasmaComponents.Label {
            anchors.fill: parent
            anchors.margins: 16
            visible: !root.numbers
            text: root.problem || "Counting…"
            textFormat: Text.PlainText
            wrapMode: Text.Wrap
            horizontalAlignment: Text.AlignHCenter
            verticalAlignment: Text.AlignVCenter
        }
    }
}
