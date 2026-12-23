using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Input;
using System.Windows.Threading;
using System.Windows.Shell;

namespace Screening {
    partial class Desk : Window {
        [STAThread]
        static int Main(string[] args) {
            if(args.Length!=1)return 1;
            var app=new Application();
            using(var skin=Asset("Skin.xaml")) app.Resources=(ResourceDictionary)XamlReader.Load(skin);
            var win=new Desk(int.Parse(args[0]));
            return app.Run(win);
        }
        readonly Service api;
        State state;
        Room room {get{return state.room;}}
        Story story {get{return state.library.First(s=>s.title==room.title);}}
        readonly Grid root=Rows(70,-1);
        readonly DispatcherTimer poll=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(1280)};
        readonly SemaphoreSlim requests=new SemaphoreSlim(1);
        bool busy, quitting, disconnected;
        string memberKey;
        public Desk(int port) {
            api=new Service(port);
            Title="疑案放映社   /   正在启动";
            Background=(Brush)FindResource("Paper");FontFamily=new FontFamily(Sans);
            Width=Math.Min(1440,SystemParameters.WorkArea.Width);
            Height=Math.Min(920,SystemParameters.WorkArea.Height);
            MinWidth=Math.Min(980,SystemParameters.WorkArea.Width);MinHeight=Math.Min(600,SystemParameters.WorkArea.Height);
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            WindowChrome.SetWindowChrome(this,new WindowChrome{CaptionHeight=0,ResizeBorderThickness=Gap(5),GlassFrameThickness=Gap(0),CornerRadius=new CornerRadius(0),UseAeroCaptionButtons=false});
            UseLayoutRounding=true;
            TextOptions.SetTextFormattingMode(this,TextFormattingMode.Display);
            var layers=new Grid{Background=Background};
            Put(layers,root);
            Put(layers,shade);
            Put(layers,message);
            message.HorizontalAlignment=HorizontalAlignment.Center;message.VerticalAlignment=VerticalAlignment.Bottom;
            message.Margin=Gap(30);message.Visibility=Visibility.Collapsed;message.IsHitTestVisible=false;
            messageTimer.Tick+=delegate{message.Visibility=Visibility.Collapsed;};
            Content=layers;
            ConfigureSound();
            poll.Tick+=async delegate{
                if(busy || requests.CurrentCount==0)return;
                await requests.WaitAsync();
                try {await RefreshState();disconnected=false;}
                catch {if(!disconnected)Toast("连接中断，正在重新连接…"); disconnected=true;}
                finally {requests.Release();}
            };
            PreviewKeyDown+=(s,e)=>{
                if(e.Key==Key.Escape && overlay!=null){Dismiss();e.Handled=true;}
                if(e.Key==Key.Space && finishInk!=null){FinishInk();e.Handled=true;return;}
                if(flip==null)return;
                if(e.Key==Key.Right || e.Key==Key.PageDown) {flip(1);e.Handled=true;}
                else if(e.Key==Key.Left || e.Key==Key.PageUp){flip(-1);e.Handled=true;}
            };
            Closing+=(s,e)=>{
                if(quitting || state==null)return;
                e.Cancel=true;
                Prompt("退出客户端？","保留本局进度。主持端关闭期间玩家会断开连接。","确认退出",async ()=>{
                    if(!await SavePending())return;
                    quitting=true;Close();
                });
            };
            Closed+=delegate{poll.Stop();};
            Loaded+=async delegate{
                try {
                    await api.Call("login",new {ticket=Console.ReadLine()});
                    await RefreshState();
                    Title="疑案放映社   /   主持人";
#if REVIEW
                    await Review();
#else
                    poll.Start();
#endif
                } catch(Exception ex) {
#if REVIEW
                    Console.Error.WriteLine(ex.ToString());Application.Current.Shutdown(1);
#else
                    System.Diagnostics.Debug.WriteLine(ex.GetType().Name);
                    MessageBox.Show("无法加载主持界面，请重新启动客户端。","疑案放映社");Application.Current.Shutdown(1);
#endif
                }
            };
        }
        async Task RefreshState() {
            var next=await api.Call("state",new {version=state==null?null:state.version});
            if(next.library==null)return;
            var prev=state;
            state=next;
            bool changed=prev==null || (prev.room==null)!=(room==null) ||
                (room!=null && prev.room.id!=room.id) || prev.library.Length!=state.library.Length;
            if(changed) {
                Dismiss();
                root.Children.Clear();
                Header();
                if(room==null || room.waiting) Library(); else Table();
                Enter((UIElement)root.Children[1],true);
                memberKey=null;
            } else if(room!=null && !room.waiting) UpdateTable(prev.room);
            if(room!=null) {
                string key=string.Join(",",room.seatIds)+"|"+string.Join(",",room.presence);
                if(key!=memberKey) {
                    if(memberKey!=null && prev.room.players.Length<room.players.Length) Beep(810);
                    memberKey=key;
                    if(room.waiting) FillSeats(lobbySeats);
                    rosterButton.Content="成员  "+Attendance();
                    if(refreshModal!=null)refreshModal();
                }
            }
            if(!changed && room!=null && room.revealed && !prev.room.revealed)BeginEnding();
            Score();
        }
        async Task<bool> Send(string cmd,object body,Action then=null) {
            if(busy)return false;
            busy=true;
            await requests.WaitAsync();
            try {
                await api.Call(cmd,body);
                if(cmd!="note")Dismiss();
                await RefreshState();
                if(then!=null)then();
                return true;
            } catch(InvalidOperationException ex) { Toast(ex.Message); }
              catch {Toast("操作未确认，请检查本机连接和存档权限");}
            finally {busy=false;requests.Release();}
            return false;
        }
        void Maximize() {WindowState=WindowState==WindowState.Maximized?WindowState.Normal:WindowState.Maximized;}
        Button rosterButton;
        void Header() {
            var bar=Cols(-1,0);
            var left=Line(Badge("▶",Sun,Navy),Txt("  疑案放映社",22,true,Navy,Display),Txt("   /   主持人",13,true,Gray));
            left.Margin=new Thickness(22,0,0,0);
            Put(bar,left);
            var tools=Put(bar,Line(),1);
            if(room!=null) {
                if(!room.waiting)Put(tools,Btn("全员回等候室",Pause,Cream,true));
                rosterButton=Put(tools,Btn("成员",Roster,Navy,true));
                Put(tools,Btn("邀请玩家",Invite,Sun,true));
                Put(tools,Btn("解散房间",()=>Prompt("解散房间？","所有玩家将退出，本局进度无法恢复，当前邀请码失效。","确认解散",async ()=>await Send("close",new {id=room.id})),Cream,true));
            } else Put(tools,Btn("联机设置",Settings,Cream,true));
            Put(tools,Btn("音量",Mixer,Cream,true));
            Put(tools,Btn("─",()=>WindowState=WindowState.Minimized,Cream,true));
            Put(tools,Btn("□",Maximize,Cream,true));
            Put(tools,Btn("✕",Close,Cream,true));
            tools.Margin=new Thickness(0,0,16,0);
            var band=Put(root,new Border{Background=Ink(Cream),BorderBrush=Ink(Navy),BorderThickness=new Thickness(0,0,0,3),Child=bar});
            band.MouseLeftButtonDown+=(s,e)=>{if(e.ClickCount==2)Maximize();else if(e.LeftButton==MouseButtonState.Pressed)DragMove();};
        }
    }
}
