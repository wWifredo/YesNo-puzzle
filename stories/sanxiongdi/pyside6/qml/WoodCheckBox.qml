import QtQuick
import QtQuick.Controls

// 绘本风复选框（共享主题组件）：羊皮纸方牌 + 深棕描边，勾选时金底白勾弹出。
CheckBox {
    id: control
    property string tipText: ""

    font.family: "KaiTi"
    font.pixelSize: 13
    spacing: 7

    indicator: Rectangle {
        implicitWidth: 19
        implicitHeight: 19
        x: control.leftPadding
        y: control.topPadding + (control.availableHeight - height) / 2
        radius: 4
        color: control.checked ? "#c8871a" : "#fffaf0"
        border.color: control.hovered ? "#c8871a" : "#6b4226"
        border.width: 2
        Behavior on color { ColorAnimation { duration: 150 } }
        Behavior on border.color { ColorAnimation { duration: 150 } }
        Text {
            anchors.centerIn: parent
            text: "✓"
            font.pixelSize: 14
            font.bold: true
            color: "#fff6dd"
            opacity: control.checked ? 1 : 0
            scale: control.checked ? 1 : 0.3
            Behavior on opacity { NumberAnimation { duration: 120 } }
            Behavior on scale { NumberAnimation { duration: 170; easing.type: Easing.OutBack } }
        }
    }

    contentItem: Text {
        text: control.text
        font: control.font
        color: control.enabled ? "#3a2c1c" : "#9a8a6e"
        verticalAlignment: Text.AlignVCenter
        leftPadding: control.indicator.width + control.spacing
    }

    HoverTip {
        anchors.bottom: parent.top
        anchors.bottomMargin: 4
        anchors.left: parent.left
        text: control.tipText
        show: control.hovered && control.tipText !== ""
    }
}
