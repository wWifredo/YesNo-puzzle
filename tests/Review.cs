// 仅由 host.cjs --test 编译进独立验收程序，使用临时目录与虚构数据。
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Windows.Controls.Primitives;
using System.Windows.Automation;

namespace Screening {
    partial class Desk {
        static void Expect(bool ok,string name){if(!ok)throw new Exception(name);}
        static IEnumerable<DependencyObject> Elements(DependencyObject root) {
            yield return root;
            for(int i=0;i<VisualTreeHelper.GetChildrenCount(root);i++)
                foreach(var e in Elements(VisualTreeHelper.GetChild(root,i)))yield return e;
        }
        async Task Settle() {
            for(int i=0;i<240 && busy;i++)await Task.Delay(25);
            Expect(!busy,"request timeout");
            UpdateLayout();
            await Dispatcher.InvokeAsync(()=>{},DispatcherPriority.ApplicationIdle);
        }
        async Task Click(string name) {
            await Settle();
            var list=Elements(overlay==null?root:shade).OfType<Button>().Where(b=>b.IsVisible && AutomationProperties.GetName(b)==name).ToArray();
            Expect(list.Length>0,"Missing button "+name);
            list[0].RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            await Settle();
        }
        async Task Shot(string name) {
            await Settle();await Task.Delay(420);
            var target=(Grid)Content;
            var bmp=new RenderTargetBitmap((int)target.ActualWidth,(int)target.ActualHeight,96,96,PixelFormats.Pbgra32);
            bmp.Render(target);
            var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(bmp));
            using(var f=File.Create(Path.Combine(Environment.GetEnvironmentVariable("SOUP_SHOTS"),name+".png")))png.Save(f);
        }
        async Task Review() {
            Width=1344;Height=844;
            Expect(!AppDomain.CurrentDomain.GetAssemblies().Any(a=>a.FullName.Contains("WebView")),"WebView loaded");
            Expect(state.library.Length==5 && state.library[0].title=="R1Z1规则怪谈","bundled");
            await Shot("bundled");
            var pairs=new List<string>();
            var rest=Judgments("「甲」「乙」分别答是、否。「丙」「丁」均答无关。保留原文。",(q,a)=>pairs.Add(q+a));
            Expect(string.Join(",",pairs)=="甲是,乙否,丙无关,丁无关" && rest=="保留原文。","rules");
            ImportFile(Environment.GetEnvironmentVariable("SOUP_FIXTURE"));await Settle();
            Expect(state.library.Length==6,"import");
            SubmitAddress("relay.test:57851");await Settle();
            Expect(state.invite.StartsWith("https://relay.test:57851/#") && state.qr.Length>100,"invite");
            await Click("去选案");
            var player=new Service(state.port);
            var guest=await player.Call("join",new {name="小满",code=room.code});
            player.Authorize(guest.token);
            await RefreshState();
            await Shot("lobby");
            await Click("校对稿1");await Click("主持手册");await Click("第 1 幕");
            await Shot("manual");
            var view=Elements(shade).OfType<DocumentPageView>().Single();
            Expect(view.DocumentPaginator.PageCount>1,"manual pagination");
            flip(1);await Shot("hints");
            Expect(view.PageNumber==1,"next page");flip(-1);await Settle();
            Expect(view.PageNumber==0,"previous page");
            await Click("查看本幕原文");await Shot("original");
            await Click("返回选案");await Click("全员开场　▶");
            await player.Call("ask",new {id=room.id,text="邮戳的时间准确吗？"});
            await RefreshState();await Click("是");
            await Click("发关键");await Settle();
            Expect(room.sent.Length==1 && room.sent[0].important,"send");
            await player.Call("ask",new {id=room.id,text="有人改动过信封吗？"});await RefreshState();
            await Shot("table");
            Width=1024;Height=656;await Shot("compact");
            await Click("本幕速查");await Shot("compact-guide");await Click("回到本局");
            Expect(Grid.GetColumn(tabNotes)!=Grid.GetColumn(tabHints),"overlapping tabs");
            await Click("笔记本");Expect(notes.IsVisible && !clueList.IsVisible,"notes tab");
            await Click("线索");Expect(!notes.IsVisible && clueList.IsVisible,"hints tab");
            await Click("笔记本");notes.Text="测试笔记";
            await Click("全员回等候室");await Click("全员返回");
            Expect(room.waiting && room.paused!=null,"pause");
            await Shot("pause");
            await Click("继续原局　▶");
            Expect(notes.Text=="测试笔记" && room.sent.Length==1,"restore");
            await Click("否");await Click("发普通");
            Expect(room.sent.Length==2 && !room.sent[1].important,"ordinary clue");
            for(int act=2;act<=4;act++){
                await Click("公开下一幕　→");await Click("公开材料");
                Expect(room.pages.Length==act,"advance");
            }
            string invite=room.code;
            await Click("全员回等候室");await Click("全员返回");
            Expect(room.paused.act==4,"pause chapter");
            await Click("校对稿2");await Click("全员开场　▶");await Click("取消");
            Expect(room.paused.act==4 && room.waiting,"cancel replacement");
            await Click("校对稿2");await Click("全员开场　▶");await Click("确认换本");
            Expect(room.title=="校对稿2" && room.players.Length==1 && room.code==invite,"keep seats");
            Expect(room.pages.Length==1 && notes.Text=="" && room.questions.Length==0 && room.sent.Length==0,"clear previous");
            await player.Call("ask",new {id=room.id,text="纸张颜色重要吗？"});
            await RefreshState();await Click("无关");
            Expect(room.questions.Single().answer=="无关","irrelevant");
            Roster();await Click("移出");await Click("确认移出");
            Expect(room.players.Length==0 && room.questions.Single().departed,"kick");
            await Click("揭晓汤底");await Click("取消");
            Expect(!room.revealed && room.result==null,"cancel reveal");
            await Click("揭晓汤底");await Shot("decision");await Click("已猜中");await Settle();
            Expect(room.revealed && room.result.score==99 && stats.Text.Contains("99 分"),"team score");
            await Task.Delay(850);
            await Shot("verdict-start");
            Console.WriteLine("ink="+(finishInk!=null)+" WPF animation="+SystemParameters.ClientAreaAnimation+" track="+trackName+" target="+requested+" ending="+ending+" cue="+(cue!=null));
            if(SystemParameters.ClientAreaAnimation) {
                Expect(finishInk!=null,"typewriter missing");
                var pageView=Elements(shade).OfType<DocumentPageView>().Single();
                var doc=(System.Windows.Documents.FlowDocument)pageView.DocumentPaginator.Source;
                var text=(System.Windows.Documents.Paragraph)doc.Blocks.LastBlock;
                Expect(text.Inlines.FirstInline.Foreground.Opacity>0 && text.Inlines.ElementAt(45).Foreground.Opacity==0,"gradual ink");
            }
            FinishInk();
            await Shot("verdict-full");
            flip(1);await Settle();
            var verdictPage=Elements(shade).OfType<DocumentPageView>().Single();
            Expect(verdictPage.PageNumber==1,"verdict next");
            await Shot("verdict-next");
            flip(-1);await Settle();
            Expect(verdictPage.PageNumber==0 && finishInk==null,"no replay on back");
            await Task.Delay(2800);
            Console.WriteLine("music="+trackName+" target="+requested+" duck="+duck);
            Expect(requested=="credits" && !ending,"credits handoff");
            await Click("关闭");await Click("看汤底");await Settle();
            Expect(requested=="credits" && cue==null,"reopening keeps music");
            await Click("关闭");await Click("全员回等候室");await Click("全员返回");
            await Click("返回复盘");
            Expect(room.revealed && room.code==invite,"return to review");
            await Click("全员回等候室");await Click("全员返回");
            await Click("校对稿1");await Click("全员开场　▶");
            await Click("揭晓汤底");await Click("未解开");
            Expect(room.result.score==null && stats.Text.Contains("未解开"),"unsolved");
            Dismiss();
            await Click("全员回等候室");await Click("全员返回");await Task.Delay(900);
            Expect(!ending && cue==null && requested=="lobby" && finishInk==null,"no late cue on leave");
            await Click("返回复盘");
            await Click("全员回等候室");await Click("全员返回");
            Width=1344;Height=844;
            await Click("R1Z1规则怪谈");await Shot("rules");
            await Click("全员开场　▶");
            Expect(story.scoreBase==30 && stats.Text.Contains("0 问") && room.result==null,"score reset");
            await Click("全员回等候室");await Click("全员返回");
            await Click("谎言之界");await Click("全员开场　▶");await Click("确认换本");
            var last=await player.Call("join",new {name="小满",code=invite});
            player.Authorize(last.token);
            await player.Call("ask",new {id=room.id,text="这里是长廊吗？"});await RefreshState();
            Expect(room.phase=="正","first answer");
            await Click("是");
            Expect(room.phase=="反" && stats.Text.Contains("反轮"),"second answer");
            await Click("本幕速查");await Shot("rule-guide");
            await Click("正轮");await Click("反轮");await Click("回到本局");
            Width=1024;Height=656;await Shot("reverse");
            await Click("选择结局");await Shot("endings");
            await Click("反轮  ·  第一结局　观测者悖论");await Click("确认揭晓");
            Expect(room.revealed && room.truth.Contains("观测者悖论") && !room.truth.Contains("向晦宴息"),"selected ending");
            Expect(room.result.score==99.5 && room.result.scoreBase==40,"ending score");
            FinishInk();await Shot("ending-score");
            FinishInk();await Click("关闭");await Click("看汤底");
            Expect(room.truth.Contains("夜半推理社"),"reopen ending");
            Console.WriteLine("WPF UI, guide, rules, import, invite, answers, clues, notes, resume, advance, replacement, kick, reveal, ink, credits, skip and review OK");
            quitting=true;Application.Current.Shutdown(0);
        }
    }
}
