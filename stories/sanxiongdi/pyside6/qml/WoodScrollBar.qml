import QtQuick
import QtQuick.Controls

// 绘本风滚动条（共享主题组件）：木色滑柄 + 深棕细边，轨道半透明棕。
// 悬停/拖动时滑柄变深，全部走动画过渡。
ScrollBar {
    id: control
    padding: 1

    contentItem: Rectangle {
        implicitWidth: control.horizontal ? 24 : 7
        implicitHeight: control.horizontal ? 7 : 24
        radius: Math.min(width, height) / 2
        color: control.pressed ? "#8a5f27" : control.hovered ? "#c19a55" : "#b08b4f"
        border.color: "#6b4226"
        border.width: 1
        opacity: control.policy === ScrollBar.AlwaysOn || control.active || control.hovered ? 1 : 0.55
        Behavior on color { ColorAnimation { duration: 150 } }
        Behavior on opacity { NumberAnimation { duration: 200 } }
    }

    background: Rectangle {
        color: "#6b42261f"
        radius: 4
    }
}
