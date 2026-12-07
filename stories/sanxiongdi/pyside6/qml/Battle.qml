import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import QtQuick.Effects

Item {
    id: battle
    property var st: bridge.state
    property var inp: bridge.input
    property real cell: board ? board.width / 6 : 10
    property var tokMap: ({})

    function tok(key) {
        var arr = (st && st.tokens) ? st.tokens : []
        for (var i = 0; i < arr.length; i++) if (arr[i].key === key) return arr[i]
        return { pos: -1, vis: false, hp: -1, turn: false, img: "" }
    }
    function cellUncovered(c) {
        var arr = (st && st.tokens) ? st.tokens : []
        for (var i = 0; i < arr.length; i++) if (arr[i].vis && arr[i].pos === c) return true
        if (st && st.cells && st.cells[c] && st.cells[c].blocked) return true
        return false
    }
    function badgeAt(c) {
        var arr = (st && st.badges) ? st.badges : []
        for (var i = 0; i < arr.length; i++) if (arr[i].cell === c) return arr[i]
        return null
    }
    function aimHas(c) {
        var arr = (inp && inp.aimCells) ? inp.aimCells : []
        for (var i = 0; i < arr.length; i++) if (arr[i] === c) return true
        return false
    }

    // ---------- 背景：战场图铺满 + 暗角 ----------
    Image {
        anchors.fill: parent
        source: bridge.assetsUrl + "boss1-grid-battlefield-cartoon.jpg"
        fillMode: Image.PreserveAspectCrop
        opacity: 0.5
    }
    Rectangle { anchors.fill: parent; color: "#2a1a0c"; opacity: 0.35 }

    // ---------- 第一准则：背景微光点（全程常开） ----------
    Repeater {
        model: 6
        Rectangle {
            width: 7; height: 7; radius: 3.5
            color: "#ffcf7a"; opacity: 0.16 + (index % 3) * 0.05
            x: (index * 197) % Math.max(1, battle.width - 40) + 20
            y: (index * 131) % Math.max(1, battle.height - 40) + 20
            SequentialAnimation on x {
                loops: Animation.Infinite
                NumberAnimation { to: 60 + (index * 89) % 300; duration: 13000 + index * 3700; easing.type: Easing.InOutSine }
                NumberAnimation { to: 30; duration: 15000 + index * 2900; easing.type: Easing.InOutSine }
            }
            SequentialAnimation on opacity {
                loops: Animation.Infinite
                NumberAnimation { to: 0.05; duration: 5000 + index * 1300; easing.type: Easing.InOutSine }
                NumberAnimation { to: 0.3; duration: 6000 + index * 1100; easing.type: Easing.InOutSine }
            }
        }
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 10
        spacing: 8

        // ---------- 顶栏 ----------
        RowLayout {
            Layout.fillWidth: true
            Label {
                text: st && st.phaseText ? st.phaseText : "鼠鼠大王 · 36 宫格"
                font.family: "KaiTi"; font.pixelSize: 22; font.bold: true; color: "#f7e8c8"
            }
            Item { Layout.fillWidth: true }
            Label {
                text: "视角：" + (bridge.viewMode === "host" ? "主持人" : "玩家")
                color: "#e8d5ae"; font.pixelSize: 14
            }
            WoodButton { text: "切换视角"; onClicked: bridge.toggleView() }
            WoodButton { text: "回主菜单"; onClicked: bridge.backToSetup() }
        }

        RowLayout {
            Layout.fillWidth: true
            Layout.fillHeight: true
            spacing: 10

            // ---------- 战斗记录 ----------
            Rectangle {
                Layout.preferredWidth: 300; Layout.fillHeight: true
                color: "#f6ead0"; opacity: 0.96; radius: 10
                border.color: "#6b4226"; border.width: 3
                ColumnLayout {
                    anchors.fill: parent; anchors.margins: 8
                    Label { text: "战斗记录"; font.family: "KaiTi"; font.bold: true; font.pixelSize: 17; color: "#5a3418" }
                    Label { text: "点技能条看技能详情"; font.pixelSize: 11; color: "#a08a68" }
                    ListView {
                        id: logView
                        Layout.fillWidth: true; Layout.fillHeight: true
                        model: bridge.logModel
                        clip: true
                        ScrollBar.vertical: WoodScrollBar { policy: ScrollBar.AsNeeded }
                        spacing: 3
                        onCountChanged: Qt.callLater(function() { logView.positionViewAtEnd() })
                        delegate: Loader {
                            width: logView.width
                            sourceComponent: model.isSkill ? skillBarComp : plainLineComp
                            property var entry: model
                        }
                    }
                }
            }

            // ---------- 战场 ----------
            Item {
                id: boardArea
                Layout.fillWidth: true; Layout.fillHeight: true
                Item {
                    id: boardShake
                    anchors.centerIn: parent
                    width: Math.min(boardArea.width, boardArea.height)
                    height: width
                    Rectangle {
                        anchors.fill: parent; anchors.margins: -8
                        color: "#7a4a22"; radius: 12
                        border.color: "#4a2a10"; border.width: 4
                    }
                    Item {
                        id: board
                        anchors.fill: parent
                        Image {
                            anchors.fill: parent
                            source: bridge.assetsUrl + "boss1-grid-battlefield-cartoon.jpg"
                            fillMode: Image.PreserveAspectCrop
                        }
                        // 格子
                        Repeater {
                            model: 36
                            Rectangle {
                                x: (index % 6) * battle.cell; y: Math.floor(index / 6) * battle.cell
                                width: battle.cell; height: battle.cell
                                color: "transparent"
                                border.color: "#00000030"; border.width: 1
                                Rectangle {
                                    anchors.fill: parent
                                    color: "#ffe9a8"
                                    opacity: (st && st.cells && st.cells[index] && st.cells[index].revealed) ? 0.28 : 0
                                    Behavior on opacity { NumberAnimation { duration: 300 } }
                                }
                                Rectangle {
                                    anchors.fill: parent; color: "#a5281b"
                                    opacity: battle.aimHas(index) ? 0.3 : 0
                                    Behavior on opacity { NumberAnimation { duration: 180 } }
                                }
                                Text {
                                    anchors.centerIn: parent
                                    text: (st && st.cells && st.cells[index] && st.cells[index].blocked) ? "⛰️" : ""
                                    font.pixelSize: battle.cell * 0.4
                                }
                                Text {
                                    anchors.left: parent.left; anchors.top: parent.top
                                    anchors.margins: 2
                                    text: index + 1
                                    font.pixelSize: 10; color: "#00000088"
                                }
                                MouseArea {
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    onClicked: bridge.cellClicked(index)
                                    Rectangle {
                                        anchors.fill: parent; color: "#ffffff"
                                        opacity: parent.containsMouse ? 0.14 : 0
                                        Behavior on opacity { NumberAnimation { duration: 180 } }
                                    }
                                }
                            }
                        }
                        // 谷子盖
                        Repeater {
                            model: 36
                            Image {
                                x: (index % 6) * battle.cell; y: Math.floor(index / 6) * battle.cell
                                width: battle.cell; height: battle.cell
                                source: bridge.assetsUrl + "boss1-grain-cover.jpg"
                                fillMode: Image.PreserveAspectCrop
                                opacity: battle.cellUncovered(index) ? 0 : 1
                                scale: battle.cellUncovered(index) ? 1.12 : 1
                                Behavior on opacity { NumberAnimation { duration: 450; easing.type: Easing.OutCubic } }
                                Behavior on scale { NumberAnimation { duration: 450; easing.type: Easing.OutCubic } }
                            }
                        }
                        // 令牌（固定实例，位置靠 Behavior 滑动）
                        Token { tokKey: "king"; battle: battle }
                        Token { tokKey: "m0"; battle: battle }
                        Token { tokKey: "m1"; battle: battle }
                        Token { tokKey: "A"; battle: battle }
                        Token { tokKey: "B"; battle: battle }
                        Token { tokKey: "C"; battle: battle }
                        Token { tokKey: "decoy"; battle: battle }
                        Token { tokKey: "totem"; battle: battle }
                        // 徽章牌
                        Repeater {
                            model: 36
                            Item {
                                x: (index % 6) * battle.cell; y: Math.floor(index / 6) * battle.cell
                                width: battle.cell; height: battle.cell
                                property var bdg: battle.badgeAt(index)
                                Rectangle {
                                    anchors.horizontalCenter: parent.horizontalCenter
                                    anchors.bottom: parent.bottom; anchors.bottomMargin: 2
                                    width: badgeTxt.width + 12; height: 17; radius: 8.5
                                    visible: bdg !== null
                                    opacity: visible ? 1 : 0
                                    Behavior on opacity { NumberAnimation { duration: 250 } }
                                    color: bdg && bdg.cls === "hl" ? "#e8a91c" : (bdg && bdg.cls === "foe" ? "#7a1f16" : "#8a6a42")
                                    border.color: "#fff2cf"; border.width: 1
                                    Text {
                                        id: badgeTxt
                                        anchors.centerIn: parent
                                        text: bdg ? bdg.text : ""
                                        font.family: "KaiTi"; font.pixelSize: 11
                                        color: "#fff8e6"
                                    }
                                }
                            }
                        }
                        // 特效层（飘字/冲击闪，JS 动态生成）
                        Item { id: fxLayer; anchors.fill: parent }
                    }
                }
            }

            // ---------- 队伍栏 ----------
            Rectangle {
                Layout.preferredWidth: 300; Layout.fillHeight: true
                color: "#f6ead0"; opacity: 0.96; radius: 10
                border.color: "#6b4226"; border.width: 3
                ColumnLayout {
                    anchors.fill: parent; anchors.margins: 8; spacing: 6
                    // 鼠王行
                    Rectangle {
                        id: kingRow
                        property real kingDisp: st ? st.kingHp : 100
                        Behavior on kingDisp { NumberAnimation { duration: 500; easing.type: Easing.OutCubic } }
                        Layout.fillWidth: true; height: 64; radius: 8
                        color: (st && st.turnKey === "king") ? "#f3d9a4" : "#efe0bd"
                        border.color: (st && st.turnKey === "king") ? "#c8871a" : "#c9b183"
                        border.width: (st && st.turnKey === "king") ? 2 : 1
                        ColumnLayout {
                            anchors.fill: parent; anchors.margins: 6; spacing: 2
                            RowLayout {
                                Label { text: "👑 鼠大王"; font.bold: true; font.pixelSize: 15; color: "#5a3418" }
                                Label { text: st ? st.miceHp : ""; font.pixelSize: 12; color: "#7a5a30" }
                                Item { Layout.fillWidth: true }
                                Label { text: Math.round(kingRow.kingDisp) + "/100"; font.pixelSize: 13; color: "#5a3418" }
                            }
                            Item {
                                Layout.fillWidth: true; height: 13
                                Rectangle { anchors.fill: parent; color: "#d8c49a"; radius: 6 }
                                Rectangle {
                                    height: parent.height; radius: 6; color: "#b03024"
                                    width: parent.width * Math.max(0, kingRow.kingDisp) / 100
                                }
                                Repeater {
                                    model: 3
                                    Rectangle {
                                        x: parent.width * (index + 1) / 4 - 1; width: 2
                                        height: parent.height; color: "#5a3418"; opacity: 0.55
                                    }
                                }
                            }
                        }
                    }
                    // 玩家行 ×3
                    Repeater {
                        model: 3
                        PartyRow { rowIdx: index }
                    }
                    Label {
                        Layout.fillWidth: true
                        wrapMode: Text.Wrap
                        font.pixelSize: 12; color: "#7a5a30"
                        text: bridge.buffText
                    }
                    Item { Layout.fillHeight: true }
                }
            }
        }

        // ---------- 操作区 ----------
        Rectangle {
            Layout.fillWidth: true; Layout.preferredHeight: 178
            color: "#f6ead0"; opacity: 0.97; radius: 10
            border.color: "#6b4226"; border.width: 3
            ActionArea { anchors.fill: parent; anchors.margins: 8; battle: battle }
        }
    }

    // ---------- 记录条目样式 ----------
    function logColor(cls) {
        return cls === "good" ? "#2e7d32" : cls === "bad" ? "#b03024" :
               cls === "sys" ? "#7a6a53" : cls === "r" ? "#8e2418" : "#3a2c1c"
    }
    Component {
        id: skillBarComp
        Rectangle {
            property var entry: (parent && parent.entry) ? parent.entry : {"text": "", "cls": "", "icon": "", "sref": "", "sname": ""}
            width: logView.width
            height: barInner.height + 12
            radius: 8
            color: "#fdf6e0"
            border.color: "#a5281b"; border.width: 2
            Row {
                id: barInner
                x: 6; y: 6
                width: parent.width - 12
                spacing: 8
                Image {
                    source: entry.icon
                    width: 36; height: 36
                    fillMode: Image.PreserveAspectFit
                }
                Column {
                    width: parent.width - 44
                    spacing: 1
                    Text {
                        text: entry.sname
                        font.family: "KaiTi"; font.bold: true; font.pixelSize: 14
                        color: "#7a1f16"
                    }
                    Text {
                        width: parent.width
                        text: entry.text
                        wrapMode: Text.Wrap
                        font.pixelSize: 12
                        color: "#3a2c1c"
                        lineHeight: 1.2
                    }
                }
            }
            MouseArea {
                anchors.fill: parent
                onClicked: bridge.showSkillDetail(entry.sref)
            }
        }
    }
    Component {
        id: plainLineComp
        Row {
            property var entry: (parent && parent.entry) ? parent.entry : {"text": "", "cls": "", "icon": "", "sref": "", "sname": ""}
            width: logView.width
            spacing: 4
            Image {
                source: entry.icon
                width: 18; height: 18
                visible: entry.icon !== ""
                fillMode: Image.PreserveAspectFit
            }
            Text {
                width: parent.width - 22
                text: entry.text
                wrapMode: Text.Wrap
                font.pixelSize: 13
                font.bold: entry.cls === "r"
                color: battle.logColor(entry.cls)
                lineHeight: 1.25
            }
        }
    }

    // ---------- 特效函数 ----------
    Component {
        id: floatComp
        Text {
            id: ft
            property int cellIdx: 0
            property bool heal: false
            x: (cellIdx % 6) * battle.cell + battle.cell / 2 - width / 2
            y: Math.floor(cellIdx / 6) * battle.cell
            font.bold: true; font.pixelSize: 21
            color: heal ? "#2e9e4f" : "#d42a1a"
            style: Text.Outline; styleColor: "#fff6dd"
            SequentialAnimation {
                id: anim
                ParallelAnimation {
                    NumberAnimation { target: ft; property: "y"; to: ft.y - 46; duration: 950; easing.type: Easing.OutCubic }
                    NumberAnimation { target: ft; property: "opacity"; from: 1; to: 0; duration: 1250; easing.type: Easing.InQuad }
                    SequentialAnimation {
                        NumberAnimation { target: ft; property: "scale"; to: 1.12; duration: 220 }
                        NumberAnimation { target: ft; property: "scale"; to: 1.0; duration: 300 }
                    }
                }
                ScriptAction { script: ft.destroy() }
            }
            Component.onCompleted: anim.start()
        }
    }
    Component {
        id: sparkComp
        Rectangle {
            id: spark
            property int cellIdx: 0
            property real ang: 0
            width: 6; height: 6; radius: 3; color: "#ffb63d"
            x: (cellIdx % 6) * battle.cell + battle.cell / 2
            y: Math.floor(cellIdx / 6) * battle.cell + battle.cell / 2
            ParallelAnimation {
                id: moveAnim
                NumberAnimation { id: xAnim; target: spark; property: "x"; duration: 500; easing.type: Easing.OutCubic }
                NumberAnimation { id: yAnim; target: spark; property: "y"; duration: 500; easing.type: Easing.OutCubic }
                NumberAnimation { target: spark; property: "opacity"; to: 0; duration: 500 }
            }
            Timer { interval: 540; running: true; onTriggered: spark.destroy() }
            Component.onCompleted: {
                xAnim.to = x + Math.cos(ang) * (18 + Math.random() * 16)
                yAnim.to = y + Math.sin(ang) * (18 + Math.random() * 16)
                moveAnim.start()
            }
        }
    }
    Component {
        id: flashComp
        Rectangle {
            id: flashRect
            property int cellIdx: 0
            x: (cellIdx % 6) * battle.cell; y: Math.floor(cellIdx / 6) * battle.cell
            width: battle.cell; height: battle.cell
            color: "transparent"
            border.color: "#a5281b"; border.width: 4
            Rectangle { anchors.fill: parent; color: "#d42a1b"; opacity: 0.35 }
            NumberAnimation { target: flashRect; property: "opacity"; from: 1; to: 0; duration: 520; easing.type: Easing.OutCubic; running: true }
            Timer { interval: 540; running: true; onTriggered: flashRect.destroy() }
        }
    }

    Connections {
        target: bridge
        function onFloatShow(cell, text, heal) {
            floatComp.createObject(fxLayer, { cellIdx: cell, text: text, heal: heal })
            if (!heal) {
                for (var i = 0; i < 4; i++)
                    sparkComp.createObject(fxLayer, { cellIdx: cell, ang: i * 1.7 + Math.random() })
            }
        }
        function onFlashShow(cells) {
            for (var i = 0; i < cells.length; i++)
                flashComp.createObject(fxLayer, { cellIdx: cells[i] })
        }
        function onShakeShow(dmg) {
            shakeAnim.stop()
            shakeAmp = Math.min(10, 2 + dmg * 0.7)
            shakeAnim.start()
        }
        function onHurtTok(key) {
            var t = battle.tokMap[key]
            if (t && t.hurtAnim) t.hurtAnim.restart()
        }
    }
    property real shakeAmp: 4
    SequentialAnimation {
        id: shakeAnim
        NumberAnimation { target: boardShake; property: "x"; to: battle.shakeAmp; duration: 60 }
        NumberAnimation { target: boardShake; property: "x"; to: -battle.shakeAmp * 0.8; duration: 80 }
        NumberAnimation { target: boardShake; property: "x"; to: battle.shakeAmp * 0.55; duration: 90 }
        NumberAnimation { target: boardShake; property: "x"; to: -battle.shakeAmp * 0.3; duration: 100 }
        NumberAnimation { target: boardShake; property: "x"; to: 0; duration: 120 }
    }
}
