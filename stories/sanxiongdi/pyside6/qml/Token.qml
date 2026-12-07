import QtQuick

Item {
    id: tok
    property string tokKey: ""
    property var battle
    property var td: battle ? battle.tok(tokKey) : { pos: -1, vis: false, hp: -1, turn: false, img: "" }
    property var hurtAnim: hurtSeq
    width: battle.cell; height: battle.cell
    x: td.pos >= 0 ? (td.pos % 6) * battle.cell : -300
    y: td.pos >= 0 ? Math.floor(td.pos / 6) * battle.cell : -300
    visible: td.vis && td.pos >= 0
    opacity: visible ? 1 : 0
    Behavior on x { NumberAnimation { duration: 550; easing.type: Easing.OutCubic } }
    Behavior on y { NumberAnimation { duration: 550; easing.type: Easing.OutCubic } }
    Behavior on opacity { NumberAnimation { duration: 300 } }
    Component.onCompleted: battle.tokMap[tokKey] = tok

    // 鼠王呼吸光晕（第一准则：等待时画面活着）
    Rectangle {
        visible: tokKey === "king"
        anchors.centerIn: parent
        width: battle.cell * 1.25; height: width; radius: width / 2
        color: "#ffb63d"; opacity: 0.16
        SequentialAnimation on scale {
            loops: Animation.Infinite
            NumberAnimation { to: 1.13; duration: 1600; easing.type: Easing.InOutSine }
            NumberAnimation { to: 1.0; duration: 1600; easing.type: Easing.InOutSine }
        }
        SequentialAnimation on opacity {
            loops: Animation.Infinite
            NumberAnimation { to: 0.3; duration: 1600; easing.type: Easing.InOutSine }
            NumberAnimation { to: 0.16; duration: 1600; easing.type: Easing.InOutSine }
        }
    }
    // 当前行动者辉光
    Rectangle {
        visible: td.turn
        anchors.centerIn: parent
        width: battle.cell * 1.06; height: width; radius: width / 2
        color: "transparent"
        border.color: "#ffd23e"; border.width: 3
        SequentialAnimation on opacity {
            loops: Animation.Infinite
            NumberAnimation { to: 0.45; duration: 750; easing.type: Easing.InOutSine }
            NumberAnimation { to: 1.0; duration: 750; easing.type: Easing.InOutSine }
        }
    }
    // 本体
    Item {
        id: body
        anchors.centerIn: parent
        width: battle.cell * (tokKey === "king" ? 0.92 : 0.78)
        height: width
        Image {
            anchors.fill: parent
            visible: td.img !== ""
            source: td.img !== "" ? bridge.assetsUrl + td.img : ""
            fillMode: Image.PreserveAspectFit
        }
        Rectangle {
            visible: td.img === ""
            anchors.fill: parent; radius: width / 2
            color: tokKey === "decoy" ? "#8a6a42" : "#4a7a3a"
            border.color: "#fff2cf"; border.width: 2
            Text {
                anchors.centerIn: parent
                text: tokKey === "decoy" ? "诱" : "腾"
                font.family: "KaiTi"; font.bold: true
                font.pixelSize: battle.cell * 0.3; color: "#fff8e6"
            }
        }
        Rectangle {
            id: hurtFlash
            anchors.fill: parent; radius: width / 2
            color: "#d42a1b"; opacity: 0
        }
    }
    SequentialAnimation {
        id: hurtSeq
        ParallelAnimation {
            SequentialAnimation {
                NumberAnimation { target: hurtFlash; property: "opacity"; to: 0.55; duration: 90 }
                NumberAnimation { target: hurtFlash; property: "opacity"; to: 0; duration: 460 }
            }
            SequentialAnimation {
                NumberAnimation { target: body; property: "scale"; to: 0.88; duration: 90 }
                NumberAnimation { target: body; property: "scale"; to: 1.0; duration: 460; easing.type: Easing.OutBack }
            }
        }
    }
    // 血量牌
    Rectangle {
        visible: td.hp >= 0
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.top: parent.top; anchors.topMargin: 1
        width: hpTxt.width + 10; height: 16; radius: 8
        color: "#000000aa"
        Text {
            id: hpTxt
            anchors.centerIn: parent
            text: td.hp
            font.pixelSize: 11; font.bold: true; color: "#ffe9a8"
        }
    }
}
