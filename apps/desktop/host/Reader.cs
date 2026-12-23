using System;
using System.Collections.Generic;
using System.Linq;
using System.Globalization;
using System.Threading.Tasks;
using System.Windows.Media.Animation;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Documents;
using System.Windows.Media;

namespace Screening {
    partial class Desk {
        class Sheet {
            public string name,title,text;
            public Chapter chapter;
            public Clue[] hints;
            public bool alternating;
            public Sheet(string tab,string heading,string content) {name=tab;title=heading;text=content;}
        }
        void Manual(Story p,int start,Action back=null) {
            var parts=new List<Sheet>{new Sheet("汤面",p.title,p.surface)};
            if(p.chapters!=null) {
                parts.Add(new Sheet("人物","人物关系",p.cast));
                parts.Add(new Sheet("时间线","时间线",p.timeline));
                for(int i=0;i<p.chapters.Length;i++){
                    var c=p.chapters[i];
                    parts.Add(new Sheet("第 "+(i+1)+" 幕",c.title,c.page){chapter=c,alternating=p.endings!=null,hints=p.clues.Where(k=>k.act==i+1).ToArray()});
                }
            } else if(p.clues.Length>0)parts.Add(new Sheet("线索","主持提示",""){hints=p.clues});
            parts.Add(new Sheet("汤底","完整汤底",p.truth));
            if(p.endings!=null) {
                parts.Add(new Sheet("反轮","里世界",p.endings.reverse));
                parts.Add(new Sheet("正轮","表世界",p.endings.normal));
            }
            Read("主持人手册",parts.ToArray(),start,Btn(back==null?"回到本局":"返回选案",back??Dismiss,Sun,true));
        }
        void Dossier() {
            var pages=new List<Sheet>{new Sheet("汤面",room.title,story.surface)};
            if(room.pages!=null)foreach(var c in room.pages)pages.Add(new Sheet("第 "+pages.Count+" 幕",c.title,c.page));
            Read("已公开卷宗",pages.ToArray(),pages.Count-1);
        }
        void Truth(){Read(room.revealed?"汤底揭晓":"汤底   /   仅主持人",new[]{new Sheet("汤底",story.title,room.truth)},0,verdict:room.revealed);}
        static void RuleColors(InlineCollection runs,string text) {
            if(!text.Contains("【红】"))return;
            runs.Clear();
            foreach(var line in text.Split('\n')) {
                if(runs.Count>0)runs.Add(new LineBreak());
                var run=new Run(line);
                if(line.StartsWith("【红】")){run.Foreground=Ink(Rust);run.FontWeight=FontWeights.Bold;}
                runs.Add(run);
            }
        }
        static Paragraph Para(FlowDocument doc,string text,double size,bool bold=false,string color=Navy,string font=Sans) {
            var p=new Paragraph(new Run(text)){FontFamily=new FontFamily(font),FontSize=size,Foreground=Ink(color),
                FontWeight=bold?FontWeights.Bold:FontWeights.Normal,LineHeight=Math.Ceiling(size*1.62),Margin=new Thickness(0,0,0,9)};
            doc.Blocks.Add(p);return p;
        }
        static void Label(FlowDocument doc,string label,string color) {
            var p=Para(doc,label,14,true,color);
            p.BorderThickness=new Thickness(4,0,0,0);p.BorderBrush=Ink(color);p.Padding=new Thickness(9,0,0,0);
            p.Margin=new Thickness(0,10,0,6);p.KeepWithNext=true;
        }
        // 仅提取明确并完整给出的判定。复合句无法一一对应时保留原文。
        static string Judgments(string source,Action<string,string> add) {
            return Regex.Replace(source,@"(?:问)?((?:「[^「」\r\n]+」)+)(均|分别)?答(无关|是|否)((?:、(?:无关|是|否))*)(?=[。！；\s]|$)[。；]?",m=>{
                var qs=Regex.Matches(m.Groups[1].Value,"「([^「」]+)」");
                var answers=(m.Groups[3].Value+m.Groups[4].Value).Split('、');
                bool same=m.Groups[2].Value=="均" && answers.Length==1;
                if(!same && qs.Count!=answers.Length)return m.Value;
                for(int i=0;i<qs.Count;i++)add(qs[i].Groups[1].Value,answers[same?0:i]);
                return "";
            }).Trim();
        }
        static void FillBook(FlowDocument doc,Sheet s,bool original) {
            doc.Blocks.Clear();
            var title=Para(doc,s.title,25,true,Navy,Display);
            title.FontWeight=FontWeights.Black;title.KeepWithNext=true;
            if(s.chapter!=null && !original){
                var core=Regex.Match(s.text,@"(?m)^\s*本幕之问[\s　：:]+([^\r\n]+)");
                var question=Para(doc,core.Success?core.Groups[1].Value:"本幕判定与追问",21,true,Navy,Display);
                question.Background=Ink("#FFE58A");question.Padding=new Thickness(14,8,14,8);
                question.BorderBrush=Ink(Navy);question.BorderThickness=new Thickness(5,0,0,0);

                int n=0;
                string guide=Judgments(s.chapter.guide,(q,answer)=>{
                    if(n++==0)Label(doc,s.alternating?"正轮判定   /   反轮请对调是和否，无关照答":"快速判定",s.alternating?Rust:Blue);
                    var row=Para(doc,"",17,true);
                    row.Inlines.Add(new Run("  "+answer+"  "){Background=Ink(VerdictColor(answer)),FontWeight=FontWeights.ExtraBold});
                    row.Inlines.Add(new Run("    "+q));row.KeepTogether=true;
                });
                if(guide.Length>0) {
                    var blocks=Regex.Split(guide,@"(?m)^\s*追问[ 　：:]+",RegexOptions.None);
                    if(blocks[0].Trim().Length>0){Label(doc,"回答依据",Blue);Para(doc,blocks[0].Trim(),17,false,Navy,Print);}
                    foreach(var part in blocks.Skip(1)){Label(doc,"继续追问",Rust);Para(doc,part,19,true,Rust,Pen);}
                }
            } else if(!string.IsNullOrEmpty(s.text)) {
                if(original)Label(doc,"已编入卷宗   /   本幕原文",Blue);
                var body=Para(doc,s.text,18,false,Navy,Print);
                if(s.name=="汤面")RuleColors(body.Inlines,s.text);
                if(original) {Label(doc,"判定原文   /   仅主持人可见",Rust);Para(doc,s.chapter.guide,17);}
            }
            if(s.hints!=null && !original && s.hints.Length>0) {
                Label(doc,"推理点与可给提示",Rust);
                for(int i=0;i<s.hints.Length;i++){
                    var hint=s.hints[i];
                    if(hint.point!=null)Para(doc,(i+1).ToString("00")+"    "+hint.point,16,true).KeepWithNext=true;
                    var p=Para(doc,"可提示   "+hint.text,19,false,"#116653",Pen);p.Margin=new Thickness(8,0,0,12);
                }
            }
        }
        Action finishInk;
        void FinishInk() {
            if(finishInk!=null)finishInk();
            finishInk=null;
        }
        // 用当前分页器确定可见字，动画只改变笔刷透明度，换行与页数保持不变。
        static List<Run> LetterRuns(FlowDocument doc) {
            var result=new List<Run>();
            var color=Ink(Navy);
            foreach(var p in doc.Blocks.OfType<Paragraph>().ToArray()) {
                var text=((Run)p.Inlines.FirstInline).Text;
                p.Inlines.Clear();
                var letters=StringInfo.GetTextElementEnumerator(text);
                while(letters.MoveNext()) {
                    var run=new Run(letters.GetTextElement()){Foreground=color.Clone()};
                    p.Inlines.Add(run);result.Add(run);
                }
            }
            return result;
        }
        async void WritePage(List<Run> letters,DynamicDocumentPaginator pages,int pos,Border seal) {
            var start=pages.GetPagePosition(pages.GetPage(pos)) as TextPointer;
            var end=pos+1<pages.PageCount?pages.GetPagePosition(pages.GetPage(pos+1)) as TextPointer:null;
            var visible=letters.Where(r=>(start==null || r.ContentStart.CompareTo(start)>=0) &&
                (end==null || r.ContentStart.CompareTo(end)<0)).ToArray();
            foreach(var r in visible)r.Foreground.Opacity=0;
            bool stopped=false;
            finishInk=()=>{
                stopped=true;
                if(seal!=null) {
                    seal.Opacity=1;
                    if(ending && cue==null)StartCredits();
                }
                foreach(var r in visible) {
                    r.Foreground.BeginAnimation(Brush.OpacityProperty,null);
                    r.Foreground.Opacity=1;
                }
            };
            if(seal!=null) {
                await Task.Delay(390);
                if(stopped)return;
                var scale=new ScaleTransform();
                seal.RenderTransformOrigin=new Point(.5,.5);
                seal.RenderTransform=scale;seal.Opacity=1;
                var stamp=new DoubleAnimation(1.85,1,TimeSpan.FromMilliseconds(330)){
                    EasingFunction=new BackEase{EasingMode=EasingMode.EaseOut,Amplitude=.55}};
                scale.BeginAnimation(ScaleTransform.ScaleXProperty,stamp);
                scale.BeginAnimation(ScaleTransform.ScaleYProperty,stamp);
                Sound("finale");
                await Task.Delay(280);
            } else await Task.Delay(180);
            if(stopped)return;
            int due=0;
            foreach(var r in visible) {
                r.Foreground.BeginAnimation(Brush.OpacityProperty,new DoubleAnimation(0,1,TimeSpan.FromMilliseconds(180)){
                    BeginTime=TimeSpan.FromMilliseconds(due),EasingFunction=new QuadraticEase{EasingMode=EasingMode.EaseOut}});
                due+=Regex.IsMatch(r.Text,"[。？！…!?]")?215:Regex.IsMatch(r.Text,"[，、：；,]")?104:33;
                if(r.Parent==letters[0].Parent && r.NextInline==null)due+=180;
            }
            await Task.Delay(due+200);
            if(!stopped)FinishInk();
        }
        void Read(string title,Sheet[] sheets,int start,UIElement actions=null,string track="reading",bool verdict=false) {
            var body=Rows(0,0,-1,0);
            var tabs=Put(body,new WrapPanel{Margin=new Thickness(20,9,20,0)});
            var toolbar=Put(body,Cols(-1,0),0,1);
            toolbar.Margin=new Thickness(27,5,24,0);
            var page=Put(body,new DocumentPageView{Margin=new Thickness(30,10,30,6),IsHitTestVisible=false,ClipToBounds=true},0,2);
            var footer=Put(body,Cols(0,0,0,-1,0),0,3);
            footer.Margin=new Thickness(20,3,20,12);
            Dialog(title,body,840,true);
            bool write=verdict && SystemParameters.ClientAreaAnimation;
            if(!verdict && !ending)Play(track);
            List<Run> letters=null;
            Border seal=null;
            int lastWritten=-1;
            if(write) {
                page.IsHitTestVisible=true;
                body.PreviewMouseLeftButtonDown+=(o,e)=>{if(e.GetPosition(page).Y>=0 && e.GetPosition(page).Y<=page.ActualHeight)FinishInk();};
            }
            var doc=new FlowDocument{PagePadding=Gap(2),ColumnWidth=2000,IsOptimalParagraphEnabled=false};
            var paginator=((IDocumentPaginatorSource)doc).DocumentPaginator;
            page.DocumentPaginator=paginator;
            int part=start,pos=0;
            bool original=false;
            Action<int> show=null;
            var prev=Put(footer,Btn("←  上页",()=>flip(-1),Cream,true));
            var count=Put(footer,Txt("",14,true,Blue),1);
            var next=Put(footer,Btn("下页  →",()=>flip(1),Sun,true),2);
            Put(footer,actions??Btn("关闭",Dismiss,Cream,true),4);
            Action measure=()=>{
                if(page.ActualWidth<=10 || page.ActualHeight<=10)return;
                if(write)FinishInk();
                paginator.PageSize=new Size(Math.Floor(page.ActualWidth),Math.Floor(page.ActualHeight));
                paginator.ComputePageCount();
                pos=Math.Max(0,Math.Min(pos,paginator.PageCount-1));
                page.PageNumber=pos;
                if(write && pos>lastWritten && letters!=null) {
                    WritePage(letters,(DynamicDocumentPaginator)paginator,pos,lastWritten<0?seal:null);
                    lastWritten=pos;
                }
                count.Text="   "+(pos+1)+"  /  "+paginator.PageCount+"   ";
                prev.IsEnabled=pos>0 || part>0;
                next.IsEnabled=pos+1<paginator.PageCount || part+1<sheets.Length;
            };
            show=i=>{
                part=i;var sheet=sheets[part];
                for(int j=0;j<tabs.Children.Count;j++){
                    var t=(Button)tabs.Children[j];t.Background=Ink(j==part?Navy:Cream);t.Foreground=Ink(j==part?Sun:Navy);
                }
                toolbar.Children.Clear();
                if(sheet.chapter!=null) {
                    Put(toolbar,Badge(original?"原始材料   /   仅主持人":"本幕之问   /   仅主持人",Navy,Sun));
                    Put(toolbar,Btn(original?"返回速查":"查看本幕原文",()=>{original=!original;pos=0;show(part);},Cream,true),1);
                }
                if(verdict) {
                    if(room.result!=null) {
                        var result=room.result;
                        var summary=Line(Badge("全队  "+room.questions.Length+" 问   /   基准 "+result.scoreBase+" 问",Navy,Cream),
                            Txt("   "+result.Label(),23,true,result.score.HasValue?Blue:Rust,Display));
                        Put(toolbar,summary);
                        if(ending)Enter(summary);
                    }
                    seal=Put(toolbar,Badge("  真 相 大 白  ",Rust,Cream),1);
                    seal.LayoutTransform=new RotateTransform(-6);
                    if(ending && write)seal.Opacity=0;
                    else {if(ending)Sound("finale");seal=null;}
                }
                FillBook(doc,sheet,original);
                if(write)letters=LetterRuns(doc);
                measure(); Enter(page,true);
            };
            if(sheets.Length>1)for(int i=0;i<sheets.Length;i++){
                int n=i;Put(tabs,Btn(sheets[i].name,()=>{pos=0;original=false;show(n);},Cream,true));
            }
            flip=delta=>{
                if(pos+delta>=0 && pos+delta<paginator.PageCount){pos+=delta;measure();Enter(page,true);}
                else if(part+delta>=0 && part+delta<sheets.Length){
                    pos=delta>0?0:int.MaxValue;original=false;show(part+delta);
                }
            };
            body.Background=Brushes.Transparent;
            int last=0;
            body.PreviewMouseWheel+=(o,e)=>{if(flip!=null && Math.Abs((long)e.Timestamp-last)>260){flip(e.Delta<0?1:-1);last=e.Timestamp;}e.Handled=true;};
            page.SizeChanged+=delegate{measure();};
            show(part);
        }
    }
}
