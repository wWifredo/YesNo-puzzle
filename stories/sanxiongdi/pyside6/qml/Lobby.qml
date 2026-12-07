import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

// 标题屏 + 选角大厅 + 转场（gate）。只渲染 story.state，不持有判定逻辑。
// 第一章 paper 风（正式版 client/shared/style/paper.css 色值）：
//   ink #2b1e14 / soft #6b5138 / paper #faf5e6 / card #fffdf4 / edge #8a6742
//   red #b22c20 / gold #c99327 / char #3d6e9e / loc #3e7d4e / item #b06a28 / clue #7d4f9e
Item {
    id: root
    visible: story.state && (story.state.screen === "title" || story.state.screen === "lobby" || story.state.screen === "gate")

    property string ink: "#2b1e14"
    property string soft: "#6b5138"
    property string paper: "#faf5e6"
    property string cardBg: "#fffdf4"
    property string edge: "#8a6742"
    property string red: "#b22c20"
    property string gold: "#c99327"

    function act(name, obj) { story.act(name, JSON.stringify(obj || {})) }

    // ================= 标题屏 =================
    Item {
        anchors.fill: parent
        visible: story.state.screen === "title"
        Image {
            anchors.fill: parent
            source: story.assetsUrl + "willow.jpg"
            fillMode: Image.PreserveAspectCrop
        }
        Rectangle { anchors.fill: parent; color: "#faf5e6"; opacity: 0.25 }
        MouseArea { anchors.fill: parent; onClicked: root.act("begin") }
        ColumnLayout {
            anchors.centerIn: parent
            spacing: 18
            Label {
                Layout.alignment: Qt.AlignHCenter
                text: story.state.title || ""
                font.family: "KaiTi"; font.pixelSize: 56; font.bold: true
                color: root.ink
            }
            Label {
                Layout.alignment: Qt.AlignHCenter
                text: "第 一 章 · 密 室"
                font.family: "KaiTi"; font.pixelSize: 22; color: root.soft
            }
            Rectangle {
                Layout.alignment: Qt.AlignHCenter
                width: 220; height: 54; radius: 10
                color: root.cardBg; border.color: root.edge; border.width: 3
                Label {
                    anchors.centerIn: parent
                    text: "点 击 进 入"
                    font.family: "KaiTi"; font.pixelSize: 20; font.bold: true; color: root.ink
                }
                MouseArea { anchors.fill: parent; onClicked: root.act("begin") }
            }
        }
    }

    // ================= 选角大厅 =================
    Item {
        anchors.fill: parent
        visible: story.state.screen === "lobby"
        Image {
            anchors.fill: parent
            source: story.assetsUrl + "willow.jpg"
            fillMode: Image.PreserveAspectCrop
            opacity: 0.5
        }
        Rectangle { anchors.fill: parent; color: root.paper; opacity: 0.72 }
        ColumnLayout {
            anchors.fill: parent; anchors.margins: 28
            spacing: 16
            Label {
                Layout.alignment: Qt.AlignHCenter
                text: "选 角"
                font.family: "KaiTi"; font.pixelSize: 34; font.bold: true; color: root.ink
            }
            RowLayout {
                Layout.fillWidth: true
                spacing: 14
                Repeater {
                    model: story.state.seats || []
                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 300
                        radius: 12
                        color: root.cardBg
                        border.color: modelData.state === "confirmed" ? root.gold : root.edge
                        border.width: modelData.state === "confirmed" ? 4 : 2
                        opacity: modelData.state === "pending" ? 0.92 : 1.0
                        ColumnLayout {
                            anchors.fill: parent; anchors.margins: 14; spacing: 10
                            Label {
                                text: modelData.seat
                                font.family: "KaiTi"; font.pixelSize: 24; font.bold: true; color: root.ink
                            }
                            Label {
                                text: "生命 " + modelData.hp
                                font.pixelSize: 14; color: root.red
                            }
                            Label {
                                text: modelData.state === "confirmed" ? "已确认"
                                    : modelData.state === "pending" ? "待确认" : ""
                                font.pixelSize: 14; font.bold: true
                                color: modelData.state === "confirmed" ? root.gold : root.soft
                            }
                            TextField {
                                id: nameField
                                Layout.fillWidth: true
                                enabled: modelData.state !== "confirmed"
                                placeholderText: modelData.seat
                                maximumLength: 8
                                font.pixelSize: 17
                                color: root.ink
                                background: Rectangle {
                                    color: "#f4ecd8"; radius: 8
                                    border.color: root.edge; border.width: 1.5
                                }
                                Component.onCompleted: text = modelData.name || ""
                                onEditingFinished: root.act("seatName", { pc: modelData.pc, name: text })
                            }
                            RowLayout {
                                Layout.fillWidth: true
                                spacing: 8
                                Button {
                                    text: "选择"
                                    visible: modelData.state === "empty"
                                    onClicked: root.act("seatTap", { pc: modelData.pc, name: nameField.text })
                                }
                                Button {
                                    text: "确认选择"
                                    visible: modelData.state === "pending"
                                    onClicked: {
                                        root.act("seatName", { pc: modelData.pc, name: nameField.text })
                                        root.act("seatConfirm", { pc: modelData.pc })
                                    }
                                }
                                Button {
                                    text: "取消确认"
                                    visible: modelData.state !== "empty"
                                    onClicked: root.act("seatCancel", { pc: modelData.pc })
                                }
                            }
                            Item { Layout.fillHeight: true }
                        }
                    }
                }
                // 旁观位
                Rectangle {
                    Layout.preferredWidth: 170
                    Layout.preferredHeight: 300
                    radius: 12
                    color: root.cardBg
                    border.color: root.edge; border.width: 2
                    ColumnLayout {
                        anchors.fill: parent; anchors.margins: 14; spacing: 10
                        Label {
                            text: "旁观"
                            font.family: "KaiTi"; font.pixelSize: 24; font.bold: true; color: root.soft
                        }
                        Label {
                            text: story.state.spectator ? "已占" : ""
                            font.pixelSize: 14; color: root.soft
                        }
                        Button {
                            text: "占旁观位"
                            visible: !story.state.spectator
                            onClicked: root.act("specTap", {})
                        }
                        Button {
                            text: "释放"
                            visible: !!story.state.spectator
                            onClicked: root.act("specRelease", {})
                        }
                        Item { Layout.fillHeight: true }
                    }
                }
            }
            Button {
                Layout.alignment: Qt.AlignHCenter
                enabled: !!story.state.canStart
                text: "开始游戏"
                font.pixelSize: 18
                onClicked: root.act("start", {})
            }
            Item { Layout.fillHeight: true }
        }
    }

    // ================= 转场 gate =================
    Item {
        anchors.fill: parent
        visible: story.state.screen === "gate"
        Image {
            anchors.fill: parent
            source: story.assetsUrl + "scene.jpg"
            fillMode: Image.PreserveAspectCrop
        }
        Rectangle { anchors.fill: parent; color: "#1c1410"; opacity: 0.55 }
        ColumnLayout {
            anchors.centerIn: parent
            width: Math.min(760, root.width - 80)
            spacing: 20
            Repeater {
                model: (story.state.gate && story.state.gate.lines) || []
                Label {
                    Layout.fillWidth: true
                    horizontalAlignment: Text.AlignHCenter
                    wrapMode: Text.Wrap
                    text: modelData.t
                    font.family: "KaiTi"
                    font.pixelSize: modelData.small ? 20 : 30
                    font.bold: !modelData.small
                    color: "#faf5e6"
                    opacity: 0
                    Component.onCompleted: opacity = 1
                    Behavior on opacity { NumberAnimation { duration: 900 } }
                }
            }
            Label {
                Layout.fillWidth: true
                horizontalAlignment: Text.AlignHCenter
                wrapMode: Text.Wrap
                visible: !!(story.state.gate && story.state.gate.host)
                text: (story.state.gate && story.state.gate.host) || ""
                font.pixelSize: 14; color: "#e8cf9a"
            }
            // 主持人宣读稿（仅主持人视角）
            Rectangle {
                Layout.fillWidth: true
                visible: story.state.persp === "host" && (story.state.readSections || []).length > 0
                color: "#fffdf4"; opacity: 0.94; radius: 10
                border.color: root.edge; border.width: 2
                height: readCol.height + 20
                ColumnLayout {
                    id: readCol
                    anchors.left: parent.left; anchors.right: parent.right
                    anchors.top: parent.top; anchors.margins: 10
                    spacing: 6
                    Repeater {
                        model: story.state.readSections || []
                        ColumnLayout {
                            Layout.fillWidth: true
                            spacing: 2
                            Label { text: modelData.t; font.bold: true; font.pixelSize: 14; color: root.ink }
                            Label {
                                Layout.fillWidth: true; wrapMode: Text.Wrap
                                text: modelData.p; font.pixelSize: 13; color: root.ink
                            }
                            Label {
                                Layout.fillWidth: true; wrapMode: Text.Wrap
                                visible: !!modelData.note
                                text: modelData.note || ""; font.pixelSize: 12; color: root.soft
                            }
                        }
                    }
                }
            }
            Rectangle {
                Layout.alignment: Qt.AlignHCenter
                width: 200; height: 50; radius: 10
                color: root.cardBg; border.color: root.gold; border.width: 3
                Label {
                    anchors.centerIn: parent
                    text: (story.state.gate && story.state.gate.btn) || "继 续"
                    font.family: "KaiTi"; font.pixelSize: 19; font.bold: true; color: root.ink
                }
                MouseArea { anchors.fill: parent; onClicked: root.act("gateNext", {}) }
            }
        }
    }
}
