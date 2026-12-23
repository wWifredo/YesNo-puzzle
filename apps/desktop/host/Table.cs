using System;
using System.Linq;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;

namespace Screening {
    partial class Desk {
        Grid side;
        StackPanel log,clues;
        ScrollViewer chat,clueList;
        TextBlock stats,noteState;
        TextBox notes;
        Button chapter,tabHints,tabNotes,finish;
        int focusQ;
        readonly DispatcherTimer noteTimer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(380)};
        bool dirty;
        async Task<bool> SavePending() {
            noteTimer.Stop();
            if(!dirty)return true;
            if(busy){noteTimer.Start();return false;}
            var value=notes.Text;
            bool ok=await Send("note",new {id=room.id,text=value});
            if(notes.Text==value) {
                dirty=!ok;
                noteState.Text=ok?"已保存到本局":"保存失败，请重试";
            }
            return ok;
        }
        async void SaveAfterTyping(object sender,EventArgs e) {await SavePending();}
        void Pause() {
            Prompt("全员回等候室？","保留本幕进度、问答、线索、笔记和邀请码。玩家无需再次扫码。","全员返回",async ()=>{
                noteTimer.Stop();
                if(await Send("pause",new {id=room.id,note=notes.Text}))dirty=false;
                else noteTimer.Start();
            });
        }
        void ChooseEnding(string key,string text) {
            Prompt("确认全队投降？","将公开「"+text.Split('\n')[0]+"」并按通关评分。另一结局仍保密。","确认揭晓",async ()=>{
                if(await Send("reveal",new {id=room.id,ending=key}))Truth();
            });
        }
        void Reveal() {
            if(room.revealed){Pause();return;}
            if(room.phase!=null) {
                bool reverse=room.phase=="反";
                var endings=story.endings;
                var choices=Stack(Txt("当前为"+room.phase+"轮。全队明确投降后，按声明时的轮次选结局。",17,true),
                    Btn("反轮  ·  "+endings.reverse.Split('\n')[0],()=>ChooseEnding("reverse",endings.reverse),reverse?Sun:Cream),
                    Btn("正轮  ·  "+endings.normal.Split('\n')[0],()=>ChooseEnding("normal",endings.normal),reverse?Cream:Sun),
                    Btn("提前揭晓  ·  只公开汤底",ConfirmReveal,Navy));
                Dialog("选择结局   /   仅主持人",new Border{Padding=Gap(20),Child=choices});
                return;
            }
            ConfirmReveal();
        }
        void ConfirmReveal() {
            var pending=story.clues.Where((c,i)=>c.point!=null && !room.cleared.Contains(i)).Select(c=>"· "+c.point).ToArray();
            var info=Txt("揭晓后停止提问。按全队提交的问题总数评分，问得越少分数越高。\n本题基准 "+story.scoreBase+" 问得 80 分，未解开不计分。",16);
            info.Margin=new Thickness(4,2,4,14);
            var body=Stack(info,Line(Btn("取消",Dismiss),Btn("未解开",()=>SettleCase(false),Cream),Btn("已猜中",()=>SettleCase(true),Sun)));
            if(pending.Length>0)Put(body,Txt("\n尚未确认的推理点\n"+string.Join("\n",pending),15,true,Gray));
            Dialog("向全体揭晓汤底？",new Border{Padding=Gap(22),Child=body});
        }
        async void SettleCase(bool solved) {
            if(await Send("reveal",new {id=room.id,solved})) Truth();
        }
        void Table() {
            noteTimer.Stop();dirty=false;focusQ=0;
            var page=Put(root,Cols(-7,-3),0,1);
            page.Margin=new Thickness(19,13,19,13);
            var main=Put(page,Rows(-36,-64));
            var storyBand=Cols(-26,-74);
            var picture=Put(storyBand,new Border{Background=Picture(),CornerRadius=new CornerRadius(11,0,0,11)});
            var caption=Badge("汤面   /   "+story.tag,Navy,Sun);caption.VerticalAlignment=VerticalAlignment.Bottom;caption.Margin=Gap(12);picture.Child=caption;
            var intro=Put(storyBand,Rows(0,-1,0),1);
            intro.Margin=new Thickness(16,6,12,5);
            var head=Put(intro,Cols(-1,0));
            var name=Put(head,Txt(room.title,24,true,Navy,Display));
            name.TextWrapping=TextWrapping.NoWrap;name.TextTrimming=TextTrimming.CharacterEllipsis;name.ToolTip=room.title;
            Put(head,Btn("看卷宗",Dossier,Sun,true),1);
            var surface=Txt(story.surface,17,false,Navy,Print);
            RuleColors(surface.Inlines,story.surface);
            surface.Margin=new Thickness(0,4,10,6);
            Put(intro,Scroll(surface),0,1);
            chapter=Btn("",Dossier,Sun,true);
            Put(intro,Line(chapter,Btn("主持手册",()=>Manual(story,room.pages==null?0:room.pages.Length+2),Navy,true),Btn("看汤底",Truth,Cream,true)),0,2);
            Put(main,Card(storyBand,Cream,0));
            var chatbox=Rows(0,-1,0);
            var title=Put(chatbox,Cols(-1,0));
            Put(title,Txt("  推理现场",20,true));
            stats=Put(title,Txt("",14,true,Gray),1);
            title.Margin=new Thickness(0,3,10,8);
            log=Stack();chat=Put(chatbox,Scroll(log),0,1);
            chat.Background=(Brush)FindResource("Paper");
            var bottom=Put(chatbox,Cols(-1,0),0,2);
            Put(bottom,Txt(story.endings!=null?"  按钮即发出的答案。全队投降时请直接选结局。":"  点击已答问题旁的「关联线索」，选择要公开的提示。",13,false,Gray));
            finish=Put(bottom,Btn("揭晓汤底",Reveal,Sun,true),1);
            Put(main,Card(chatbox,Cream,9),0,1);
            side=Rows(0,-1);
            var tabs=Put(side,Cols(-1,-1));
            tabHints=Put(tabs,Btn("线索",()=>SwitchTab(false)));
            tabNotes=Put(tabs,Btn("笔记本",()=>SwitchTab(true)),1);
            clues=Stack();clueList=Put(side,Scroll(clues),0,1);
            notes=Input("私人笔记",room.note,12000);
            notes.TextWrapping=TextWrapping.Wrap;
            notes.AcceptsReturn=true;notes.VerticalContentAlignment=VerticalAlignment.Top;
            notes.VerticalScrollBarVisibility=ScrollBarVisibility.Hidden;
            var pad=Put(side,Rows(-1,0),0,1);
            Put(pad,notes);noteState=Put(pad,Txt("仅主持人可见",14,true,Gray),0,1);
            noteTimer.Tick-=SaveAfterTyping;noteTimer.Tick+=SaveAfterTyping;
            notes.TextChanged+=delegate{dirty=true;noteState.Text="保存中…";noteTimer.Stop();noteTimer.Start();};
            Put(page,Card(side,Cream,9),1);
            SwitchTab(false);
            UpdateTable(null);
            Enter(chatbox);
        }
        void SwitchTab(bool notebook) {
            ((FrameworkElement)notes.Parent).Visibility=notebook?Visibility.Visible:Visibility.Collapsed;
            clueList.Visibility=notebook?Visibility.Collapsed:Visibility.Visible;
            tabNotes.Background=Ink(notebook?Sun:Cream);tabHints.Background=Ink(notebook?Cream:Sun);
        }
        void Mark(Question q) {
            var line="#"+q.qid+"   "+q.text+"   "+(q.answer??"待回答");
            if(!notes.Text.Contains(line)) {
                if(notes.Text.Length+line.Length+2>notes.MaxLength){Toast("笔记已满");return;}
                notes.AppendText(line+"\n");
            }
            SwitchTab(true);notes.ScrollToEnd();
        }
        static string VerdictColor(string answer){return answer=="是"?Mint:answer=="否"?Red:Violet;}
        Grid Bubble(Question q) {
            var info=Cols(-1,0);
            Put(info,Txt("#"+q.qid+"    "+q.pc+(q.departed?"  ·  已离席":"")+(q.order>0?"  ·  第 "+q.order+" 答":""),14,true,Blue));
            Put(info,Btn("☆ 摘录",()=>Mark(q),Cream,true),1);
            var body=Stack(info,Txt(q.text,17,true));
            var commands=Line();
            commands.HorizontalAlignment=HorizontalAlignment.Right;
            if(q.answer!=null) {
                if(!room.revealed)Put(commands,Btn("关联线索",()=>{focusQ=q.qid;Hints();SwitchTab(false);clueList.ScrollToTop();},Cream,true));
                Put(commands,Badge("  "+q.answer+"  ",VerdictColor(q.answer),Navy));
            } else if(!room.revealed) {
                foreach(string a in new[]{"是","否","无关"}) {
                    Put(commands,Btn(a,async ()=>{
                        focusQ=q.qid;
                        if(await Send("answer",new {id=room.id,qid=q.qid,answer=a})) {
                            SwitchTab(false);clueList.ScrollToTop();Beep(a=="是"?880:a=="否"?320:530);
                        }
                    },VerdictColor(a)));
                }
            } else Put(commands,Txt("未回答",13,false,Gray));
            Put(body,commands);
            foreach(var h in room.sent.Where(k=>k.qid==q.qid))
                Put(body,Txt((h.important?"★ 关键线索    ":"提示    ")+h.text,15,true,h.important?Rust:Blue));
            return Card(body,"#FFFFFF",10,10);
        }
        void UpdateTable(Room old) {
            int act=room.pages==null?0:room.pages.Length;
            var label=act==0?"汤面":("第 "+act+" 幕  ·  "+room.pages.Last().title);
            var shortTitle=Txt(label,13,true);
            shortTitle.TextWrapping=TextWrapping.NoWrap;shortTitle.TextTrimming=TextTrimming.CharacterEllipsis;
            chapter.Content=shortTitle;chapter.MaxWidth=195;chapter.ToolTip=label;
            chapter.Visibility=act==0?Visibility.Collapsed:Visibility.Visible;
            finish.Content=room.revealed?"全员回等候室":room.phase!=null?"选择结局":"揭晓汤底";
            System.Windows.Automation.AutomationProperties.SetName(finish,(string)finish.Content);
            var qs=room.questions;
            int pending=qs.Count(q=>q.answer==null);
            string count=qs.Length+" 问";
            if(room.phase!=null)count=(room.phase=="正"?"正轮 · 如实答":"反轮 · 是与否对调，无关照答")+"   /   "+count;
            stats.Text=count+"   /   "+(room.revealed?(room.result==null?"已揭晓":room.result.Label()):pending+" 待答");
            stats.Foreground=Ink(room.phase=="反"?Rust:room.phase=="正"?Blue:Gray);
            bool added=old==null || qs.Length>old.questions.Length;
            bool refresh=added || old.revealed!=room.revealed || old.sent.Length!=room.sent.Length ||
                !old.cleared.SequenceEqual(room.cleared) || (act>0 && old.pages.Length!=act);
            if(qs.Length==0) {
                log.Children.Clear();
                var wait=Txt(room.revealed?"本局已揭晓":"等候侦探们提问…",19,true,Gray,Print);
                wait.Margin=Gap(40);wait.TextAlignment=TextAlignment.Center;Put(log,wait);
            } else {
                if(old==null || old.questions.Length==0)log.Children.Clear();
                bool pinned=chat.ScrollableHeight-chat.VerticalOffset<60;
                for(int i=0;i<qs.Length;i++){
                    var q=qs[i];
                    bool fresh=i>=log.Children.Count;
                    if(!fresh && old.revealed==room.revealed && q.answer==old.questions[i].answer && q.departed==old.questions[i].departed &&
                        (old.sent.Length==room.sent.Length || !room.sent.Skip(old.sent.Length).Any(h=>h.qid==q.qid))) continue;
                    if(!fresh)log.Children.RemoveAt(i);
                    var item=Bubble(q);log.Children.Insert(i,item);refresh=true;
                    if(old!=null && !room.revealed)Enter(item);
                }
                if(added && pinned)chat.ScrollToEnd();
                if(added && old!=null)Beep(760);
            }
            if(refresh)Hints();
        }
        void Hints() {
            clues.Children.Clear();
            var p=story;
            int act=room.pages==null?0:room.pages.Length;
            tabHints.Content="线索   "+room.sent.Length;
            if(act>0 && !room.revealed){
                var progress=Stack(Txt("第 "+act+" / "+p.chapters.Length+" 幕　"+p.chapters[act-1].title,17,true),
                    Txt("已推理 "+room.cleared.Length+" / "+p.clues.Length+"   ·   仅主持人可见",13,false,Gray),
                    Btn("本幕速查",()=>Manual(story,act+2),Navy,true));
                if(act<p.chapters.Length) {
                    var chapterInfo=p.chapters[act];
                    Put(progress,Btn("公开下一幕　→",()=>Prompt("公开「"+chapterInfo.title+"」？",chapterInfo.page,"公开材料",async ()=>await Send("advance",new {id=room.id,act})),Sun,true));
                }
                Put(clues,Card(progress,"#FFF1B8",9));
            }
            var selected=room.questions.LastOrDefault(q=>q.qid==focusQ && q.answer!=null)??room.questions.LastOrDefault(q=>q.answer!=null);
            if(!room.revealed) {
                var desc=Txt(selected==null?"回答后可向全体发放线索。":"关联问题 #"+selected.qid+"   "+selected.text,14,true,Blue);
                desc.Margin=Gap(8);Put(clues,desc);
            }
            var order=Enumerable.Range(0,p.clues.Length).Where(i=>p.clues[i].act<=act).OrderByDescending(i=>p.clues[i].act);
            foreach(int i in order) {
                var c=p.clues[i];
                var sent=room.sent.FirstOrDefault(h=>h.index==i);
                if(room.revealed && sent==null)continue;
                bool done=room.cleared.Contains(i);
                bool match=sent==null && selected!=null && c.keys.Any(k=>selected.text.IndexOf(k,StringComparison.OrdinalIgnoreCase)>=0);
                var body=Stack(Badge("线索 "+(i+1)+(match?"   推荐":""),match?Sun:Navy,match?Navy:Cream));
                if(!room.revealed && c.point!=null) {
                    var point=Btn(c.point,async ()=>await Send("point",new {id=room.id,index=i,done=!done}),done?Mint:Cream,true);
                    point.Content=Txt((done?"★ ":"☆ ")+c.point,14,true);Put(body,point);
                }
                Put(body,Txt(c.text,16,true,Navy,Pen));
                if(sent!=null)Put(body,Txt((sent.important?"★ 关键":"已发")+"  ·  问题 #"+sent.qid,13,true,Blue));
                else if(selected!=null){
                    var buttons=Cols(-1,-1);
                    foreach(bool key in new[]{false,true})Put(buttons,Btn(key?"发关键":"发普通",async ()=>{
                        if(await Send("hint",new {id=room.id,index=i,qid=selected.qid,important=key}) && key)Sound("critical");
                    },key?Navy:Sun,true),key?1:0);
                    Put(body,buttons);
                }
                Put(clues,Card(body,match?"#FFF1B8":Cream,10,9));
            }
        }
    }
}
