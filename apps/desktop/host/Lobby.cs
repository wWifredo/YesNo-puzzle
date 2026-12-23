using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Input;
using Microsoft.Win32;

namespace Screening {
    partial class Desk {
        readonly Random random=new Random();
        WrapPanel lobbySeats;
        void Library() {
            var page=Put(root,Rows(0,0,0,-1),0,1);
            page.Margin=new Thickness(28,15,26,15);
            var actions=Line(Btn("＋  导入题包",Import,Navy));
            if(state.library.Length>0)Put(actions,Btn("随机抽题",()=>Detail(random.Next(state.library.Length)),Cream));
            var title=Txt("今晚，放映哪一案？",36,true,Navy,Display);
            title.FontWeight=FontWeights.Black; title.Margin=new Thickness(0,5,0,8);
            var text=Stack(Badge(" 真人主持   /   问答推理 ",Navy,Sun),title,actions);
            text.Margin=new Thickness(25,13,0,13);text.VerticalAlignment=VerticalAlignment.Center;
            var heroBox=Card(text,Sun,0);
            var face=(Border)heroBox.Children[1];
            var art=Cols(-4,-6);
            face.Child=null;
            Put(art,new Border{Background=Picture(),CornerRadius=new CornerRadius(0,10,10,0)},1);
            Put(art,new Border{Background=new LinearGradientBrush(Ink(Sun).Color,Ink("#00FFCC27").Color,0),HorizontalAlignment=HorizontalAlignment.Left,Width=155},1);
            Grid.SetColumnSpan(Put(art,text),2);
            face.Child=art;Put(page,heroBox);
            var waiting=Put(page,Stack(),0,1);
            if(room==null) {
                var form=Cols(0,-1,0);
                var name=Put(form,Stack(Txt("联机开房",19,true),Txt("本地目标  127.0.0.1:"+state.port,13,true,Gray)));
                name.Margin=new Thickness(5,0,20,0);
                var value=AddressField();Put(form,(Grid)value.Parent,1);
                Put(form,Btn("开等候室",()=>SubmitAddress(value.Text),Sun),2);
                Put(waiting,Card(form,Cream,11));
            } else {
                var lobby=Cols(125,-1,0);
                Put(lobby,Txt("等候室",21,true));
                lobbySeats=new WrapPanel();
                var list=Put(lobby,Scroll(lobbySeats),1);
                list.MaxHeight=90;list.MinHeight=43;
                Put(lobby,Btn("联机设置",Settings,Cream,true),2);
                Put(waiting,Card(lobby,Cream,10));
                if(room.paused!=null) {
                    var resume=Cols(-1,0);
                    Put(resume,Txt("  中场休息    /    "+room.paused.title+"    ·    第 "+room.paused.act+" 幕",17,true,Cream));
                    Put(resume,Btn(room.paused.revealed?"返回复盘":"继续原局　▶",async ()=>await Send("resume",new {id=room.id}),Sun,true),1);
                    Put(waiting,Card(resume,Navy,4));
                }
            }
            var head=Put(page,Cols(-1,310),0,2);
            head.Margin=new Thickness(6,8,6,6);
            Put(head,Txt("我的汤库    /    "+state.library.Length.ToString("00"),21,true));
            var shelf=new WrapPanel();
            var search=Put(head,Input("搜索题名、分类或难度","",64),1);
            search.ToolTip="搜索题名、分类或难度";
            if(state.library.Length==0) {
                search.Visibility=Visibility.Collapsed;
                var empty=Stack(Txt("等待第一份卷宗",25,true,Navy,Print),Txt("导入 JSON 题包后，就可以选案开场。",15,false,Gray));
                empty.HorizontalAlignment=HorizontalAlignment.Center;empty.VerticalAlignment=VerticalAlignment.Center;
                Put(page,Card(empty),0,3);
            } else {
                var hint=Put(head,Txt("搜索题名、分类或难度",14,false,Gray),1);
                hint.IsHitTestVisible=false;hint.Margin=new Thickness(18,0,0,0);
                var area=Put(page,Scroll(shelf),0,3);
                Action filter=()=>{
                    hint.Visibility=search.Text.Length==0?Visibility.Visible:Visibility.Collapsed;
                    shelf.Children.Clear();
                    var query=search.Text.Trim();
                    for(int i=0;i<state.library.Length;i++){
                        int index=i;
                        var p=state.library[i];
                        if((p.title+" "+p.tag+" "+p.difficulty).IndexOf(query,StringComparison.OrdinalIgnoreCase)<0)continue;
                        var item=Btn(p.title,()=>Detail(index));
                        var meta=Cols(-1,0);
                        Put(meta,Badge("NO. "+(i+1).ToString("00"),Sun,Navy));
                        string acts=p.chapters==null?"单幕":p.chapters.Length+" 幕";
                        Put(meta,Txt(acts+" · 基准 "+p.scoreBase+" 问",14,true,Blue),1);
                        var name=Txt(p.title,22,true,Navy,Print);name.Margin=new Thickness(0,12,0,7);
                        var section=Stack(meta,name,Txt(p.tag+"    /    "+p.difficulty,14,true,Gray));
                        section.Width=230;item.Content=section;item.Padding=Gap(15);
                        Put(shelf,item);
                    }
                    if(shelf.Children.Count==0)Put(shelf,Txt("没有匹配的题目",16,true,Gray));
                    area.ScrollToTop();
                };
                search.TextChanged+=delegate{filter();};filter();
            }
        }
        void Import() {
            var pick=new OpenFileDialog{Filter="JSON 题包|*.json",Title="导入定制题包"};
            if(pick.ShowDialog(this)==true)ImportFile(pick.FileName);
        }
        async void ImportFile(string file) {
            try {
                if(new FileInfo(file).Length>1000000){Toast("题包文件不能超过 1 MB");return;}
                var json=File.ReadAllText(file,new UTF8Encoding(false,true));
                if(await Send("import",new {pack=api.json.DeserializeObject(json)}))Toast("已导入题包");
            } catch {Toast("无法读取，请检查 UTF-8 编码及 JSON 格式");}
        }
        void Detail(int index) {
            var p=state.library[index];
            Action<bool> start=async replace=>{
                bool invite=room==null;
                if(await Send("start",new {id=invite?null:room.id,index,replace}) && invite)Invite();
            };
            var buttons=Line(Btn("主持手册",()=>Manual(p,0,()=>Detail(index))),Btn(room==null?"创建房间":"全员开场　▶",()=>{
                if(room!=null && room.paused!=null && !room.paused.revealed)
                    Prompt("确认换本？","开始《"+p.title+"》后，暂停的原局无法继续。保留玩家与邀请码。","确认换本",()=>start(true));
                else start(false);
            },Sun));
            Read(p.title,new[]{new Sheet("汤面",p.tag+"   /   "+p.difficulty,p.surface)},0,buttons,"selection");
        }
        TextBox AddressField() {
            var box=Input("公网地址",state.address);
            box.ToolTip="粘贴域名和端口，自动生成邀请码。公网默认 HTTPS";
            var tip=Txt("粘贴穿透地址，自动生成邀请",15,false,Gray);
            tip.IsHitTestVisible=false;tip.Margin=new Thickness(19,0,0,0);
            var group=new Grid();
            Put(group,box);Put(group,tip);
            Action hint=()=>tip.Visibility=box.Text.Length==0?Visibility.Visible:Visibility.Collapsed;
            box.TextChanged+=delegate{hint();};hint();
            box.KeyDown+=(s,e)=>{if(e.Key==Key.Enter){e.Handled=true;SubmitAddress(box.Text);}};
            DataObject.AddPastingHandler(box,(s,e)=>{
                e.CancelCommand();
                string value=(e.DataObject.GetData(DataFormats.UnicodeText) as string??"").Trim();
                if(value.Length>255 || value.IndexOfAny(new[]{'\r','\n'})>=0){Toast("请只粘贴一条公网地址");return;}
                box.Text=value;SubmitAddress(value);
            });
            return box;
        }
        async void SubmitAddress(string text) {
            var address=text.Trim();
            if(address=="" && overlay!="联机设置"){Toast("请先粘贴穿透地址");return;}
            if(await Send("address",new {address})) {
                if(room!=null) Invite();else Toast("已保存联机设置");
            }
        }
        void Settings() {
            var address=AddressField();
            var body=Stack(Txt("本机穿透目标    127.0.0.1:"+state.port,18,true),Txt("只转发玩家端口。公网默认 HTTPS，纯 HTTP 请写全协议。",14,false,Gray),
                (Grid)address.Parent,Txt("清空并保存可恢复本机试玩。",14,false,Gray),Btn("保存设置",()=>SubmitAddress(address.Text),Sun));
            Dialog("联机设置",new Border{Padding=Gap(22),Child=body});
            address.Focus();address.SelectAll();
        }
        void Copy(string value) {
            try {Clipboard.SetText(value);Toast("已复制");}catch{Toast("复制失败，请稍后再试");}
        }
        void Invite() {
            var qr=new Image{Source=Bitmap(new MemoryStream(Convert.FromBase64String(state.qr.Split(',')[1]))),Width=225,Height=225,Margin=Gap(8)};
            RenderOptions.SetBitmapScalingMode(qr,BitmapScalingMode.NearestNeighbor);
            var link=Input("邀请链接",state.invite,512);link.IsReadOnly=true;
            var code=Btn("邀请码   "+room.code+"    复制",()=>Copy(room.code),Navy);
            code.FontFamily=new FontFamily("Consolas,Microsoft YaHei UI");code.FontSize=19;
            var body=Stack(Txt(state.address==""?"本机试玩，跨设备请先配置穿透地址":"扫码或打开完整邀请链接即可加入",17,true),qr,code,link,
                Txt("本机目标  127.0.0.1:"+state.port+"    ·    自动 HTTPS 隧道请使用 https://",13,false,Gray),
                Line(Btn("联机设置",Settings),Btn("复制邀请链接",()=>Copy(state.invite),Sun),Btn(room.waiting?"去选案":"回到本局",Dismiss)));
            Dialog(room.waiting?"等候室已开放":"邀请玩家",new Border{Padding=Gap(19),Child=body},560);
        }
        string Attendance(){return room.presence.Count(s=>s=="在线")+" / "+room.players.Length+" 在线";}
        void FillSeats(WrapPanel list) {
            list.Children.Clear();
            if(room.players.Length==0)Put(list,Txt("还没有玩家入席，分享邀请链接给朋友吧。",15,false,Gray));
            for(int i=0;i<room.players.Length;i++){
                string seat=room.seatIds[i],name=room.players[i],status=room.presence[i],id=room.id;
                var label=Txt(name,15,true);label.MaxWidth=150;label.Margin=Gap(5);
                var badge=Badge(status,status=="在线"?Mint:status=="暂离"?Sun:"#E3E6EC",Navy);
                var row=Line(label,badge,Btn("移出",()=>Prompt("移出玩家？","将「"+name+"」移出并释放座位。问答会保留，对方仍可使用原链接加入。","确认移出",async ()=>await Send("kick",new {id,seat})),Cream,true));
                Put(list,row);
            }
        }
        void Roster() {
            var list=new WrapPanel();
            var count=Txt("",18,true,Blue);
            Dialog("房间成员",new Border{Padding=Gap(18),Child=Stack(count,list)},740);
            refreshModal=()=>{count.Text=Attendance();FillSeats(list);};refreshModal();
        }
    }
}
