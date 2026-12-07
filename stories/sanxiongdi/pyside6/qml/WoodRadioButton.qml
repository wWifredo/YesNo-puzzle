import QtQuick
import QtQuick.Controls

// 绘本风单选钮（共享主题组件）：羊皮纸圆牌 + 深棕描边，选中时深红圆点弹入。
RadioButton {
    id: control

    font.family: "KaiTi"
    font.pixelSize: 14
    spacing: 7

    indicator: Rectangle {
        implicitWidth: 19
        implicitHeight: 19
        x: control.leftPadding
        y: control.topPadding + (control.availableHeight - height) / 2
        radius: width / 2
        color: "#fffaf0"
        border.color: control.hovered ? "#c8871a" : "#6b4226"
        border.width: 2
        Behavior on border.color { ColorAnimation { duration: 150 } }
        Rectangle {
            anchors.centerIn: parent
            width: 9
            height: 9
            radius: width / 2
            color: "#a5281b"
            scale: control.checked ? 1 : 0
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
}
