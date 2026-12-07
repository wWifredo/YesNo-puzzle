import QtQuick
import QtQuick.Controls

// 绘本风下拉框（共享主题组件）：木牌底 + 深棕描边 + 楷体字，
// 展开箭头旋转、弹窗淡入，选项行悬停/选中变色均走动画，禁止硬切。
ComboBox {
    id: control

    font.family: "KaiTi"
    font.pixelSize: 14
    leftPadding: 12
    rightPadding: 12
    topPadding: 7
    bottomPadding: 7

    opacity: enabled ? 1 : 0.55
    Behavior on opacity { NumberAnimation { duration: 150 } }

    background: Rectangle {
        radius: 8
        border.width: 2
        border.color: control.hovered || control.popup.visible ? "#c8871a" : "#6b4226"
        color: control.down ? "#e6d09e" : control.hovered ? "#fbf1da" : "#f3e3bc"
        Behavior on color { ColorAnimation { duration: 160 } }
        Behavior on border.color { ColorAnimation { duration: 160 } }
        Rectangle {
            anchors.fill: parent
            anchors.margins: 2.5
            radius: 6
            color: "transparent"
            border.color: "#fff8e688"
            border.width: 1
        }
    }

    contentItem: Text {
        leftPadding: 0
        rightPadding: control.indicator.width + 6
        text: control.displayText
        font: control.font
        color: control.enabled ? "#4a2c14" : "#8a7a5c"
        verticalAlignment: Text.AlignVCenter
        elide: Text.ElideRight
    }

    indicator: Text {
        x: control.width - width - control.rightPadding
        y: control.topPadding + (control.availableHeight - height) / 2
        text: "▾"
        font.pixelSize: 13
        color: "#6b4226"
        rotation: control.popup.visible ? 180 : 0
        Behavior on rotation { NumberAnimation { duration: 180; easing.type: Easing.OutCubic } }
    }

    delegate: ItemDelegate {
        id: dlg
        required property var model
        required property int index
        width: ListView.view ? ListView.view.width : control.width
        height: 36
        padding: 0
        highlighted: control.highlightedIndex === index
        background: Rectangle {
            color: dlg.highlighted ? "#f0d9a0" : dlg.hovered ? "#fbf1da" : "#f6ead0"
            Behavior on color { ColorAnimation { duration: 120 } }
        }
        contentItem: Text {
            text: control.textRole !== "" ? dlg.model[control.textRole] : dlg.model
            font.family: "KaiTi"
            font.pixelSize: 14
            font.bold: dlg.highlighted
            color: dlg.highlighted ? "#7a1f16" : "#3a2c1c"
            verticalAlignment: Text.AlignVCenter
            leftPadding: 10
        }
    }

    popup: Popup {
        y: control.height + 4
        width: control.width
        implicitHeight: Math.min(contentItem.implicitHeight + 8, 248)
        padding: 4
        background: Rectangle {
            color: "#f6ead0"
            radius: 8
            border.color: "#6b4226"
            border.width: 2
        }
        contentItem: ListView {
            clip: true
            implicitHeight: contentHeight
            model: control.popup.visible ? control.delegateModel : null
            currentIndex: control.highlightedIndex
            ScrollBar.vertical: WoodScrollBar { policy: ScrollBar.AsNeeded }
        }
        enter: Transition {
            NumberAnimation { property: "opacity"; from: 0; to: 1; duration: 150; easing.type: Easing.OutCubic }
        }
        exit: Transition {
            NumberAnimation { property: "opacity"; to: 0; duration: 120; easing.type: Easing.InCubic }
        }
    }
}
