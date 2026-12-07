import QtQuick
import QtQuick.Controls

// 绘本风输入框（共享主题组件）：米白纸面 + 浅棕描边，聚焦时金边亮起（动画过渡）。
TextField {
    id: control

    font.family: "KaiTi"
    font.pixelSize: 16
    color: "#3a2c1c"
    selectionColor: "#c8871a"
    selectedTextColor: "#fff6dd"
    leftPadding: 10
    rightPadding: 10
    topPadding: 6
    bottomPadding: 6

    background: Rectangle {
        radius: 7
        color: "#fffaf0"
        border.width: control.activeFocus ? 2.5 : 1.5
        border.color: control.activeFocus ? "#c8871a" : "#c9b183"
        Behavior on border.color { ColorAnimation { duration: 160 } }
    }
}
