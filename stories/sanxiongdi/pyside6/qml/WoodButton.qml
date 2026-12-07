import QtQuick
import QtQuick.Controls

// 绘本风木牌按钮（共享主题组件）：羊皮纸底 + 深棕描边 + 楷体字。
// hover 描边变金、底色亮起；按压缩小回弹；全部走动画过渡，禁止硬切。
// primary=true 为主按钮（金棕底、米白字）；highlighted 为选中态（深红描边）。
Button {
    id: control
    property string tipText: ""
    property bool primary: false

    font.family: "KaiTi"
    font.pixelSize: 14
    leftPadding: 14
    rightPadding: 14
    topPadding: 7
    bottomPadding: 7

    opacity: enabled ? 1 : 0.55
    Behavior on opacity { NumberAnimation { duration: 150 } }
    scale: control.down ? 0.96 : 1.0
    Behavior on scale { NumberAnimation { duration: 120; easing.type: Easing.OutCubic } }

    background: Rectangle {
        radius: 8
        border.width: control.highlighted ? 2.5 : 2
        border.color: !control.enabled ? "#b3a284"
                    : control.highlighted ? "#a5281b"
                    : control.hovered ? "#c8871a" : "#6b4226"
        color: !control.enabled ? "#e2d5b0"
             : control.primary ? (control.down ? "#a86f12" : control.hovered ? "#dda12a" : "#c8871a")
             : control.highlighted ? "#f3d9a4"
             : control.down ? "#e6d09e" : control.hovered ? "#fbf1da" : "#f3e3bc"
        Behavior on color { ColorAnimation { duration: 160 } }
        Behavior on border.color { ColorAnimation { duration: 160 } }
        // 木牌内圈细线
        Rectangle {
            anchors.fill: parent
            anchors.margins: 2.5
            radius: 6
            color: "transparent"
            border.color: control.primary ? "#ffe9a866" : "#fff8e688"
            border.width: 1
        }
    }

    contentItem: Text {
        text: control.text
        font: control.font
        color: control.primary ? "#fff6dd" : control.enabled ? "#4a2c14" : "#8a7a5c"
        horizontalAlignment: Text.AlignHCenter
        verticalAlignment: Text.AlignVCenter
        elide: Text.ElideRight
        Behavior on color { ColorAnimation { duration: 160 } }
    }

    HoverTip {
        anchors.bottom: parent.top
        anchors.bottomMargin: 6
        anchors.horizontalCenter: parent.horizontalCenter
        text: control.tipText
        show: control.hovered && control.tipText !== ""
    }
}
