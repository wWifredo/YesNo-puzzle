import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

Rectangle {
    id: prow
    property int rowIdx: 0
    property var row: (bridge.state && bridge.state.party) ? bridge.state.party[rowIdx] : null
    Layout.fillWidth: true
    height: 104
    radius: 8
    color: row && row.turn ? "#f3d9a4" : "#efe0bd"
    border.color: row && row.turn ? "#c8871a" : "#c9b183"
    border.width: row && row.turn ? 2 : 1
    property real dispHp: row ? row.hp : 0
    Behavior on dispHp { NumberAnimation { duration: 500; easing.type: Easing.OutCubic } }

    ColumnLayout {
        anchors.fill: parent; anchors.margins: 6; spacing: 3
        RowLayout {
            spacing: 6
            Image {
                source: row ? bridge.assetsUrl + row.img : ""
                Layout.preferredWidth: 30; Layout.preferredHeight: 30
                fillMode: Image.PreserveAspectFit
            }
            Label {
                text: row ? row.name : ""
                font.bold: true; font.pixelSize: 15; color: "#5a3418"
            }
            Rectangle {
                visible: row ? row.turn : false
                width: 52; height: 17; radius: 8.5; color: "#c8871a"
                Text {
                    anchors.centerIn: parent; text: "行动中"
                    font.pixelSize: 11; color: "#fff8e6"
                    SequentialAnimation on opacity {
                        loops: Animation.Infinite
                        NumberAnimation { to: 0.5; duration: 700 }
                        NumberAnimation { to: 1; duration: 700 }
                    }
                }
            }
            Item { Layout.fillWidth: true }
            Label {
                text: row ? (Math.round(prow.dispHp) + "/" + row.max) : ""
                font.pixelSize: 13; color: "#5a3418"
            }
        }
        Item {
            Layout.fillWidth: true; height: 11
            Rectangle { anchors.fill: parent; color: "#d8c49a"; radius: 5 }
            Rectangle {
                height: parent.height; radius: 5
                color: row && row.hp <= row.max * 0.3 ? "#b03024" : "#3f9e4d"
                width: parent.width * (row ? Math.max(0, prow.dispHp) / row.max : 0)
            }
        }
        RowLayout {
            spacing: 3
            Label { text: "AP"; font.pixelSize: 11; color: "#7a5a30" }
            Repeater {
                model: row ? row.maxAp : 0
                Rectangle {
                    width: 11; height: 11; radius: 5.5
                    color: index < (row ? row.ap : 0) ? "#e8a91c" : "#d8c49a"
                    border.color: "#a8791f"; border.width: 1
                    Behavior on color { ColorAnimation { duration: 250 } }
                }
            }
            Item { width: 6 }
            // 状态图标
            Repeater {
                model: row ? row.buffs : []
                Rectangle {
                    width: 20; height: 20; radius: 4
                    color: modelData.cls === "hl" ? "#e8a91c" :
                           modelData.cls === "exp" ? "#8a6a42" :
                           modelData.cls === "sh" ? "#4a90c2" :
                           modelData.cls === "bad" ? "#c25040" : "#7a9a8a"
                    border.color: "#fff2cf"; border.width: 1
                    Text {
                        anchors.centerIn: parent; text: modelData.ch
                        font.pixelSize: 11; font.bold: true; color: "#fff8e6"
                    }
                    MouseArea {
                        anchors.fill: parent
                        hoverEnabled: true
                        onEntered: bridge.setBuffText(modelData.desc)
                        onClicked: bridge.setBuffText(modelData.desc)
                    }
                }
            }
            Item { Layout.fillWidth: true }
            Label {
                text: row ? row.cds : ""
                font.pixelSize: 10; color: "#a03a28"
            }
        }
    }
}
