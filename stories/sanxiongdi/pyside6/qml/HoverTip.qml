import QtQuick

// 绘本风悬浮提示牌（共享主题组件）：深棕木牌底 + 金边 + 米黄字。
// 替代 Qt 默认 ToolTip；淡入淡出，禁止突然出现。
Rectangle {
    id: tip
    property string text: ""
    property bool show: false

    z: 100
    visible: opacity > 0.01
    opacity: show ? 1 : 0
    Behavior on opacity { NumberAnimation { duration: 160; easing.type: Easing.OutCubic } }

    width: Math.min(320, tipText.implicitWidth + 22)
    height: tipText.implicitHeight + 16
    radius: 8
    color: "#2a1a0c"
    border.color: "#c8871a"
    border.width: 1.5

    Text {
        id: tipText
        anchors.fill: parent
        anchors.margins: 8
        text: tip.text
        wrapMode: Text.Wrap
        font.pixelSize: 12
        color: "#ffe9a8"
        lineHeight: 1.3
    }
}
