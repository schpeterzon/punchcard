import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    property alias cfg_title: title.text
    property alias cfg_small: small.checked
    property alias cfg_minutes: minutes.value
    property alias cfg_machines: machines.text
    // KDE also passes the default values and the size of the open card, and complains when they have no place to go
    property string cfg_titleDefault
    property bool cfg_smallDefault
    property int cfg_minutesDefault
    property string cfg_machinesDefault
    property int cfg_popupWidth
    property int cfg_popupHeight
    property int cfg_popupWidthDefault
    property int cfg_popupHeightDefault

    Kirigami.FormLayout {
        TextField { id: title; Kirigami.FormData.label: "Title:"; Layout.fillWidth: true }
        CheckBox { id: small; Kirigami.FormData.label: "Taskbar:"; text: "Numbers without words" }
        SpinBox {
            id: minutes
            Kirigami.FormData.label: "Count again every:"
            from: 1; to: 180
            textFromValue: value => value === 1 ? "1 minute" : `${value} minutes`
        }
        TextField {
            id: machines
            Kirigami.FormData.label: "Also count:"
            Layout.fillWidth: true
            placeholderText: "laptop me@server"
            validator: RegularExpressionValidator { regularExpression: /(\w[\w.@-]*( +\w[\w.@-]*)* *)?/ }
        }
        Label {
            Layout.fillWidth: true
            Layout.maximumWidth: Kirigami.Units.gridUnit * 22
            text: "Names of other computers with T3 Code, with a space between them. “ssh laptop” must work in a terminal without a password."
            wrapMode: Text.Wrap
            font: Kirigami.Theme.smallFont
            opacity: .75
        }
    }
}
