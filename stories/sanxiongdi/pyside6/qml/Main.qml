import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

ApplicationWindow {
    id: win
    width: 1360; height: 880
    visible: true
    title: "三兄弟大冒险2 · 鼠鼠大王（PySide6）"
    color: "#241708"

    property string uiScreen: "story"   // story / setup / intro / battle
    property string mode: "player"
    property var names: ({ "A": "猫", "B": "狗", "C": "龟" })
    property var picks: ({ "A": [], "B": [], "C": [] })

    Connections {
        target: bridge
        function onScreenChanged() {
            if (bridge.screen === "battle") { overCard.hideCard(); win.uiScreen = "battle" }
            if (bridge.screen === "setup") win.uiScreen = "setup"
        }
        function onOverShow(winFlag, text) {
            if (winFlag && story.awaitingBoss2) {
                // 串联模式：BOSS1 打赢 → 带剩余生命进 BOSS2，不弹终局卡
                var ph = bridge.partyHp()
                win.uiScreen = "story"
                story.startBoss2(ph.hp, ph.maxhp)
                return
            }
            if (!winFlag && story.awaitingBoss2) story.chainEnded()
            overCard.winFlag = winFlag
            overCard.text = text
            overCard.showCard()
        }
    }

    // ================= 剧情（标题 / 选角 / 第一章 / 第二章 / BOSS2） =================
    Item {
        anchors.fill: parent
        visible: win.uiScreen === "story"
        Item {
            anchors.fill: parent
            visible: story.state.chapter === "ch1"
            Lobby { anchors.fill: parent }
        }
        Item {
            anchors.fill: parent
            visible: story.state.chapter === "ch1"
            Ch1 { anchors.fill: parent }
        }
        Item {
            anchors.fill: parent
            visible: story.state.chapter === "ch2"
            Ch2 { anchors.fill: parent }
        }
        Item {
            anchors.fill: parent
            visible: story.state.chapter === "boss2"
            Boss2 { anchors.fill: parent }
        }
    }

    Connections {
        target: story
        function onChainToBoss1(names) {
            var n = Object.assign({}, win.names)
            for (var k in names) n[k] = names[k]
            win.names = n
            win.uiScreen = "setup"
        }
    }

    WoodButton {
        visible: win.uiScreen === "story" && story.state.chapter === "boss2"
                 && (story.state.screen === "clear" || story.state.screen === "ending")
        anchors.right: parent.right; anchors.bottom: parent.bottom; anchors.margins: 18
        text: "回到标题"
        z: 50
        onClicked: { bridge.backToSetup(); story.start(); win.uiScreen = "story" }
    }

    // ================= 大厅 =================
    Item {
        anchors.fill: parent
        visible: win.uiScreen === "setup"
        Image {
            anchors.fill: parent
            source: bridge.assetsUrl + "boss1-grid-battlefield-cartoon.jpg"
            fillMode: Image.PreserveAspectCrop
            opacity: 0.55
        }
        Rectangle { anchors.fill: parent; color: "#1c0f04"; opacity: 0.45 }
        Flickable {
            anchors.fill: parent
            contentWidth: width
            contentHeight: setupCol.height + 40
            ScrollBar.vertical: WoodScrollBar { policy: ScrollBar.AsNeeded }
            ColumnLayout {
                id: setupCol
                width: Math.min(1240, win.width - 40)
                x: (win.width - width) / 2
                y: 20
                spacing: 12
                Label {
                    Layout.alignment: Qt.AlignHCenter
                    text: "三兄弟大冒险 2 · 终章"
                    font.family: "KaiTi"; font.pixelSize: 34; font.bold: true; color: "#f7e8c8"
                }
                Label {
                    Layout.alignment: Qt.AlignHCenter
                    text: "BOSS1 · 鼠鼠大王 —— 三十六个土洞，一位鼠王"
                    font.family: "KaiTi"; font.pixelSize: 17; color: "#e8d5ae"
                }
                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: setupInner.height + 24
                    color: "#f6ead0"; opacity: 0.97; radius: 12
                    border.color: "#6b4226"; border.width: 3
                    ColumnLayout {
                        id: setupInner
                        anchors.left: parent.left; anchors.right: parent.right
                        anchors.top: parent.top; anchors.margins: 12
                        spacing: 10
                        RowLayout {
                            Layout.alignment: Qt.AlignHCenter
                            spacing: 14
                            WoodRadioButton {
                                text: "玩家模式（鼠王由电脑操控）"
                                checked: true
                                onToggled: if (checked) win.mode = "player"
                            }
                            WoodRadioButton {
                                text: "主持人模式（鼠王由主持人操控）"
                                onToggled: if (checked) win.mode = "host"
                            }
                        }
                        RowLayout {
                            Layout.fillWidth: true
                            spacing: 12
                            Repeater {
                                model: bridge.setupData.cols
                                Rectangle {
                                    Layout.fillWidth: true
                                    Layout.preferredHeight: 430
                                    color: "#efe0bd"; radius: 10
                                    border.color: "#c9b183"; border.width: 1.5
                                    property string pid: modelData.pid
                                    property int selCount: 0
                                    id: colCard
                                    ColumnLayout {
                                        anchors.fill: parent; anchors.margins: 10; spacing: 6
                                        RowLayout {
                                            Image {
                                                source: bridge.assetsUrl + modelData.img
                                                Layout.preferredWidth: 44; Layout.preferredHeight: 44
                                                fillMode: Image.PreserveAspectFit
                                            }
                                            WoodTextField {
                                                id: nameField
                                                Layout.fillWidth: true
                                                text: win.names[modelData.pid]
                                                font.pixelSize: 16
                                                onTextEdited: {
                                                    var n = Object.assign({}, win.names)
                                                    n[modelData.pid] = text
                                                    win.names = n
                                                }
                                            }
                                        }
                                        Label {
                                            text: modelData.title + " · 选 4 个技能（已选 " + colCard.selCount + "/4）"
                                            font.pixelSize: 13; color: "#7a5a30"
                                        }
                                        Label {
                                            text: "常驻：" + modelData.innate.map(function(s){ return s.n }).join("、")
                                            font.pixelSize: 12; color: "#a03a28"
                                        }
                                        Flickable {
                                            Layout.fillWidth: true; Layout.fillHeight: true
                                            contentWidth: width; contentHeight: skillCol.height
                                            clip: true
                                            ScrollBar.vertical: WoodScrollBar { policy: ScrollBar.AsNeeded }
                                            ColumnLayout {
                                                id: skillCol
                                                width: parent.width
                                                Repeater {
                                                    model: modelData.skills
                                                    WoodCheckBox {
                                                        id: cb
                                                        text: modelData.n + "（" + modelData.g + (modelData.ap ? " · " + modelData.ap + "AP" : "") + "）"
                                                        checked: modelData.def
                                                        font.pixelSize: 13
                                                        tipText: modelData.d
                                                        onToggled: colCard.refresh()
                                                        Component.onCompleted: colCard.register(cb, modelData)
                                                    }
                                                }
                                            }
                                        }
                                    }
                                    property var boxes: []
                                    function register(cb, sd) {
                                        boxes.push({ cb: cb, id: sd.id })
                                        if (cb.checked) selCount++
                                        var p = Object.assign({}, win.picks)
                                        var arr = p[pid] ? p[pid].slice() : []
                                        if (cb.checked && arr.indexOf(sd.id) < 0) arr.push(sd.id)
                                        p[pid] = arr
                                        win.picks = p
                                    }
                                    function refresh() {
                                        var arr = []
                                        var n = 0
                                        for (var i = 0; i < boxes.length; i++) {
                                            if (boxes[i].cb.checked) { arr.push(boxes[i].id); n++ }
                                        }
                                        selCount = n
                                        var p = Object.assign({}, win.picks)
                                        p[pid] = arr
                                        win.picks = p
                                    }
                                }
                            }
                        }
                        Label {
                            id: setupErr
                            Layout.alignment: Qt.AlignHCenter
                            color: "#b03024"; font.pixelSize: 14
                            text: ""
                        }
                        WoodButton {
                            Layout.alignment: Qt.AlignHCenter
                            text: "进入终章"
                            primary: true
                            font.pixelSize: 17
                            onClicked: {
                                for (var i = 0; i < 3; i++) {
                                    var pid = ["A", "B", "C"][i]
                                    if (!win.picks[pid] || win.picks[pid].length !== 4) {
                                        setupErr.text = "每名角色必须正好选 4 个技能"
                                        return
                                    }
                                }
                                setupErr.text = ""
                                win.uiScreen = "intro"
                            }
                        }
                    }
                }
            }
        }
    }

    // ================= 宣读/开场 =================
    Item {
        anchors.fill: parent
        visible: win.uiScreen === "intro"
        Image {
            anchors.fill: parent
            source: bridge.assetsUrl + "boss1-grid-battlefield-cartoon.jpg"
            fillMode: Image.PreserveAspectCrop
            opacity: 0.5
        }
        Rectangle { anchors.fill: parent; color: "#140a02"; opacity: 0.55 }
        Rectangle {
            anchors.centerIn: parent
            width: Math.min(760, win.width - 80)
            height: introCol.height + 44
            color: "#f6ead0"; radius: 12
            border.color: "#6b4226"; border.width: 3
            ColumnLayout {
                id: introCol
                anchors.left: parent.left; anchors.right: parent.right
                anchors.top: parent.top; anchors.margins: 22
                spacing: 14
                Label {
                    Layout.fillWidth: true
                    wrapMode: Text.Wrap
                    text: win.mode === "host" ? bridge.introHostText : bridge.introPlayerText
                    font.family: "KaiTi"; font.pixelSize: win.mode === "host" ? 16.5 : 20
                    color: "#3a2c1c"; lineHeight: 1.45
                }
                WoodButton {
                    Layout.alignment: Qt.AlignHCenter
                    text: "开始战斗"
                    primary: true
                    font.pixelSize: 17
                    onClicked: bridge.startGame(win.mode, win.names, win.picks)
                }
            }
        }
    }

    // ================= 战斗 =================
    Battle {
        anchors.fill: parent
        visible: win.uiScreen === "battle"
    }

    // ================= 横幅 =================
    Rectangle {
        id: banner
        anchors.horizontalCenter: parent.horizontalCenter
        y: 26
        width: bannerTxt.width + 56; height: 52; radius: 26
        color: "#2a1a0cee"; border.color: "#c8871a"; border.width: 2
        opacity: 0; scale: 0.9
        Text {
            id: bannerTxt
            anchors.centerIn: parent
            font.family: "KaiTi"; font.pixelSize: 23; font.bold: true; color: "#ffe9a8"
            text: ""
        }
        Connections {
            target: bridge
            function onBannerShow(text) {
                bannerTxt.text = text
                bannerAnim.stop()
                bannerAnim.start()
            }
            function onBannerHide() {
                bannerHideAnim.start()
            }
        }
        SequentialAnimation {
            id: bannerAnim
            ParallelAnimation {
                NumberAnimation { target: banner; property: "opacity"; to: 1; duration: 220 }
                NumberAnimation { target: banner; property: "scale"; to: 1; duration: 260; easing.type: Easing.OutBack }
                NumberAnimation { target: banner; property: "y"; from: 10; to: 26; duration: 260; easing.type: Easing.OutCubic }
            }
        }
        NumberAnimation { id: bannerHideAnim; target: banner; property: "opacity"; to: 0; duration: 200 }
    }

    // ================= 技能演出卡（总纲七·7） =================
    Rectangle {
        id: skillCard
        width: 520; height: 128
        x: (win.width - width) / 2; y: (win.height - height) / 2 - 60
        radius: 12; color: "#fdf6e0"
        border.color: "#a5281b"; border.width: 4
        opacity: 0; scale: 0.92
        RowLayout {
            anchors.fill: parent; anchors.margins: 12; spacing: 12
            Image {
                id: skillIcon
                Layout.preferredWidth: 92; Layout.preferredHeight: 92
                fillMode: Image.PreserveAspectFit
                visible: status === Image.Ready
            }
            ColumnLayout {
                Layout.fillWidth: true; spacing: 4
                Label {
                    id: skillWho
                    font.pixelSize: 13; color: "#a03a28"
                }
                Label {
                    id: skillName
                    font.family: "KaiTi"; font.pixelSize: 24; font.bold: true; color: "#5a3418"
                }
                Label {
                    id: skillDesc
                    Layout.fillWidth: true; wrapMode: Text.Wrap
                    font.pixelSize: 13; color: "#3a2c1c"; lineHeight: 1.3
                }
            }
        }
        Connections {
            target: bridge
            function onSkillShow(m) {
                skillWho.text = m.who
                skillName.text = m.name
                skillDesc.text = m.desc
                skillIcon.source = m.icon
                skillFly.stop()
                skillCard.x = (win.width - skillCard.width) / 2
                skillCard.y = (win.height - skillCard.height) / 2 - 60
                skillIn.start()
            }
            function onSkillHide() { skillFly.start() }
        }
        ParallelAnimation {
            id: skillIn
            NumberAnimation { target: skillCard; property: "opacity"; to: 1; duration: 280 }
            NumberAnimation { target: skillCard; property: "scale"; from: 0.92; to: 1; duration: 320; easing.type: Easing.OutBack }
            NumberAnimation { target: skillCard; property: "y"; from: (win.height - skillCard.height) / 2 - 40; to: (win.height - skillCard.height) / 2 - 60; duration: 320; easing.type: Easing.OutCubic }
        }
        SequentialAnimation {
            id: skillFly
            ParallelAnimation {
                NumberAnimation { target: skillCard; property: "x"; to: 12; duration: 450; easing.type: Easing.InOutCubic }
                NumberAnimation { target: skillCard; property: "y"; to: win.height - 210; duration: 450; easing.type: Easing.InOutCubic }
                NumberAnimation { target: skillCard; property: "scale"; to: 0.22; duration: 450; easing.type: Easing.InOutCubic }
                NumberAnimation { target: skillCard; property: "opacity"; to: 0; duration: 450 }
            }
            ScriptAction { script: skillCard.scale = 0.92 }
        }
    }

    // ---------- 技能详情卡（点记录里的技能条打开，数据直出技能表） ----------
    Rectangle {
        id: detailOverlay
        anchors.fill: parent
        color: "#140a02b0"
        visible: bridge.detailVisible
        MouseArea { anchors.fill: parent; onClicked: bridge.closeSkillDetail() }
        Rectangle {
            id: detailCard
            anchors.centerIn: parent
            width: Math.min(580, win.width - 60)
            height: detailCol.height + 36
            radius: 12
            color: "#fdf6e0"
            border.color: "#a5281b"; border.width: 3
            scale: bridge.detailVisible ? 1 : 0.88
            Behavior on scale { NumberAnimation { duration: 240; easing.type: Easing.OutBack } }
            MouseArea { anchors.fill: parent }
            Column {
                id: detailCol
                x: 18; y: 18
                width: parent.width - 36
                spacing: 8
                Row {
                    spacing: 12
                    Image {
                        source: bridge.skillDetail.icon || ""
                        width: 62; height: 62
                        fillMode: Image.PreserveAspectFit
                    }
                    Column {
                        spacing: 2
                        Text {
                            text: bridge.skillDetail.name || ""
                            font.family: "KaiTi"; font.bold: true; font.pixelSize: 24; color: "#5a3418"
                        }
                        Text {
                            text: "等级 " + (bridge.skillDetail.grade || "—") + " · " + (bridge.skillDetail.owner || "")
                            font.pixelSize: 13; color: "#a03a28"
                        }
                    }
                }
                Rectangle { width: parent.width; height: 1; color: "#d8c49a" }
                Grid {
                    columns: 2
                    columnSpacing: 14; rowSpacing: 4
                    width: parent.width
                    Text { text: "AP 消耗"; font.bold: true; font.pixelSize: 13; color: "#7a5a30" }
                    Text { text: bridge.skillDetail.ap || ""; font.pixelSize: 13; color: "#3a2c1c" }
                    Text { text: "冷却"; font.bold: true; font.pixelSize: 13; color: "#7a5a30" }
                    Text { text: bridge.skillDetail.cd || ""; font.pixelSize: 13; color: "#3a2c1c" }
                    Text { text: "限制"; font.bold: true; font.pixelSize: 13; color: "#7a5a30" }
                    Text { text: bridge.skillDetail.limit || ""; font.pixelSize: 13; color: "#3a2c1c"; wrapMode: Text.Wrap; width: 380 }
                    Text { text: "触发时机"; font.bold: true; font.pixelSize: 13; color: "#7a5a30" }
                    Text { text: bridge.skillDetail.timing || ""; font.pixelSize: 13; color: "#3a2c1c" }
                }
                Rectangle { width: parent.width; height: 1; color: "#d8c49a" }
                Text {
                    width: parent.width
                    text: bridge.skillDetail.desc || ""
                    wrapMode: Text.Wrap
                    font.pixelSize: 14; color: "#3a2c1c"; lineHeight: 1.45
                }
                WoodButton {
                    anchors.horizontalCenter: parent.horizontalCenter
                    text: "关闭"
                    onClicked: bridge.closeSkillDetail()
                }
            }
        }
    }


    // ================= 结算提示 =================
    Rectangle {
        id: settleTip
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.bottom: parent.bottom; anchors.bottomMargin: 196
        width: settleTxt.width + 36; height: 34; radius: 17
        color: "#2a1a0cee"; border.color: "#c9b183"; border.width: 1.5
        opacity: 0
        Behavior on opacity { NumberAnimation { duration: 250 } }
        Text {
            id: settleTxt
            anchors.centerIn: parent
            text: "正在结算…"
            font.pixelSize: 14; color: "#ffe9a8"
        }
        Connections {
            target: bridge
            function onSettleShow(on) { settleTip.opacity = on ? 1 : 0 }
        }
    }

    // ================= 终局 =================
    Rectangle {
        id: overCard
        anchors.fill: parent
        color: "#140a02cc"
        visible: false; opacity: 0
        property bool winFlag: false
        property string text: ""
        Behavior on opacity { NumberAnimation { duration: 500 } }
        function showCard() { visible = true; opacity = 1 }
        function hideCard() { opacity = 0; visible = false }
        Rectangle {
            anchors.centerIn: parent
            width: Math.min(680, win.width - 80); height: overCol.height + 44
            color: "#f6ead0"; radius: 14
            border.color: overCard.winFlag ? "#c8871a" : "#7a1f16"; border.width: 4
            ColumnLayout {
                id: overCol
                anchors.left: parent.left; anchors.right: parent.right
                anchors.top: parent.top; anchors.margins: 22
                spacing: 12
                Label {
                    Layout.alignment: Qt.AlignHCenter
                    text: overCard.winFlag ? "🎉 胜利" : "败北"
                    font.family: "KaiTi"; font.pixelSize: 32; font.bold: true
                    color: overCard.winFlag ? "#8a5a10" : "#7a1f16"
                }
                Label {
                    Layout.fillWidth: true; wrapMode: Text.Wrap
                    text: overCard.text
                    font.pixelSize: 15; color: "#3a2c1c"; lineHeight: 1.5
                }
                WoodButton {
                    Layout.alignment: Qt.AlignHCenter
                    text: "再来一局"
                    primary: true
                    font.pixelSize: 16
                    onClicked: { overCard.opacity = 0; overCard.visible = false; bridge.backToSetup() }
                }
            }
        }
    }
}
