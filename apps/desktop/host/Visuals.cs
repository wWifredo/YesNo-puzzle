using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Media.Animation;
using System.Windows.Threading;
using System.Windows.Automation;
using System.Reflection;

namespace Screening {
    partial class Desk {
        const string Navy="#121F36", Cream="#FFFBEE", Sun="#FFCC27", Mint="#72DFBA", Red="#FF9486",
                     Violet="#C9BDFB", Gray="#52617A", Blue="#154F91", Rust="#AC3225";
        const string Sans="Microsoft YaHei UI,Microsoft YaHei", Display="Noto Sans SC,Microsoft YaHei",
                     Print="Noto Serif SC,SimSun", Pen="KaiTi,STKaiti,Microsoft YaHei";
        static SolidColorBrush Ink(string hex) {
            var b=(SolidColorBrush)new BrushConverter().ConvertFromString(hex);
            b.Freeze();
            return b;
        }
        static Thickness Gap(double n=10) {return new Thickness(n);}
        static Stream Asset(string name) {return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);}
        static BitmapImage Bitmap(Stream stream) {
            using(stream) {
                var image=new BitmapImage();
                image.BeginInit();image.CacheOption=BitmapCacheOption.OnLoad;image.StreamSource=stream;image.EndInit();image.Freeze();
                return image;
            }
        }
        readonly BitmapImage hero=Bitmap(Asset("hero.png"));
        ImageBrush Picture() {
            return new ImageBrush(hero){Stretch=Stretch.UniformToFill,AlignmentX=AlignmentX.Right,AlignmentY=AlignmentY.Center};
        }
        static TextBlock Txt(string s,double size=16,bool heavy=false,string color=Navy,string font=Sans) {
            return new TextBlock{Text=s,Foreground=Ink(color),TextWrapping=TextWrapping.Wrap,
                FontFamily=new FontFamily(font),FontWeight=heavy?FontWeights.Bold:FontWeights.Normal,
                FontSize=size,LineHeight=Math.Ceiling(size*1.52),VerticalAlignment=VerticalAlignment.Center};
        }
        static T Put<T>(Panel parent,T child,int col=0,int row=0) where T:UIElement {
            Grid.SetColumn(child,col);Grid.SetRow(child,row);parent.Children.Add(child);return child;
        }
        static GridLength Measure(double d) {
            return d==0?GridLength.Auto:d<0?new GridLength(-d,GridUnitType.Star):new GridLength(d);
        }
        static Grid Rows(params double[] heights) {
            var grid=new Grid();
            foreach(var h in heights)grid.RowDefinitions.Add(new RowDefinition{Height=Measure(h)});
            return grid;
        }
        static Grid Cols(params double[] widths) {
            var grid=new Grid();
            foreach(var w in widths)grid.ColumnDefinitions.Add(new ColumnDefinition{Width=Measure(w)});
            return grid;
        }
        static StackPanel Line(params UIElement[] children) {
            var row=new StackPanel{Orientation=Orientation.Horizontal,VerticalAlignment=VerticalAlignment.Center};
            foreach(var e in children)row.Children.Add(e);
            return row;
        }
        static StackPanel Stack(params UIElement[] children) {
            var box=new StackPanel();
            foreach(var e in children)box.Children.Add(e);
            return box;
        }
        static Grid Card(UIElement body,string color=Cream,double pad=14,double radius=14) {
            var grid=new Grid{Margin=new Thickness(3,3,8,9)};
            Put(grid,new Border{Background=Ink(Navy),CornerRadius=new CornerRadius(radius),Margin=new Thickness(4,5,-4,-5)});
            Put(grid,new Border{Child=body,Background=Ink(color),CornerRadius=new CornerRadius(radius),
                BorderBrush=Ink(Navy),BorderThickness=Gap(2.5),Padding=Gap(pad)});
            return grid;
        }
        static Border Badge(string text,string bg=Navy,string fg=Cream) {
            return new Border{Child=Txt(text,13,true,fg),CornerRadius=new CornerRadius(5),Background=Ink(bg),
                Padding=new Thickness(9,3,9,3),HorizontalAlignment=HorizontalAlignment.Left,VerticalAlignment=VerticalAlignment.Center};
        }
        static ScrollViewer Scroll(UIElement child) {
            return new ScrollViewer{Content=child,VerticalScrollBarVisibility=ScrollBarVisibility.Hidden,
                HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,PanningMode=PanningMode.VerticalOnly};
        }
        static TextBox Input(string label,string value="",int limit=255) {
            var box=new TextBox{Text=value??"",MaxLength=limit,Margin=Gap(5),VerticalContentAlignment=VerticalAlignment.Center};
            AutomationProperties.SetName(box,label);
            return box;
        }
        Button Btn(string text, Action click,string bg=Cream,bool small=false) {
            var b=new Button{Content=text,Foreground=Ink(bg==Navy?Cream:Navy),Background=Ink(bg),
                FontFamily=new FontFamily(Sans),VerticalAlignment=VerticalAlignment.Center};
            if(small){b.FontSize=13;b.Padding=new Thickness(10,5,10,5);}
            AutomationProperties.SetName(b,text);
            b.Click+=delegate{if(busy)return; Beep(635);click();};
            return b;
        }
        static void Enter(UIElement target,bool page=false) {
            if(!SystemParameters.ClientAreaAnimation)return;
            var ease=new CubicEase{EasingMode=EasingMode.EaseOut};
            var d=TimeSpan.FromMilliseconds(page?305:215);
            var x=new TranslateTransform();
            var tilt=new SkewTransform();
            var group=new TransformGroup();
            group.Children.Add(tilt);group.Children.Add(x);
            target.RenderTransform=group;
            target.RenderTransformOrigin=new Point(.5,.5);
            tilt.BeginAnimation(SkewTransform.AngleXProperty,new DoubleAnimation(page?-6:0,0,d){EasingFunction=ease});
            x.BeginAnimation(page?TranslateTransform.XProperty:TranslateTransform.YProperty,new DoubleAnimation(page?70:17,0,d){EasingFunction=ease});
            target.BeginAnimation(OpacityProperty,new DoubleAnimation(0,1,d){EasingFunction=ease});
        }
        readonly Grid shade=new Grid{Background=Ink("#BD0D1B32"),Visibility=Visibility.Collapsed};
        readonly Border message=Badge("",Navy,Sun);
        readonly DispatcherTimer messageTimer=new DispatcherTimer{Interval=TimeSpan.FromSeconds(3)};
        Action<int> flip;
        Action refreshModal;
        string overlay;
        void Dismiss() {
            FinishInk();
            if(overlay!=null && ending && cue==null)StartCredits();
            overlay=null;flip=null;refreshModal=null;
            shade.Children.Clear();shade.Visibility=Visibility.Collapsed;
            Score();
        }
        Grid Dialog(string title,UIElement body,double width=580,bool fill=false) {
            Dismiss();
            message.Visibility=Visibility.Collapsed;
            overlay=title;
            var bar=Cols(-1,0);
            bar.Background=Ink(Sun);
            var h=Put(bar,Txt(title,23,true,Navy,Display));
            h.Margin=new Thickness(20,8,8,8);h.FontStyle=FontStyles.Italic;
            var exit=Put(bar,Btn("✕",Dismiss),1);
            exit.Margin=new Thickness(8,8,16,10);
            AutomationProperties.SetName(exit,"关闭");
            var shell=Rows(0,fill?-1:0);
            Put(shell,bar);
            Put(shell,fill?body:Scroll(body),0,1);
            var panel=Put(shade,Card(shell,Cream,0,6));
            panel.MaxWidth=width;
            panel.VerticalAlignment=fill?VerticalAlignment.Stretch:VerticalAlignment.Center;
            panel.Margin=new Thickness(28,24,32,30);
            panel.SizeChanged+=delegate{
                if(!fill) ((ScrollViewer)shell.Children[1]).MaxHeight=Math.Max(210,ActualHeight-156);
            };
            panel.HorizontalAlignment=HorizontalAlignment.Stretch;
            shade.Visibility=Visibility.Visible;
            KeyboardNavigation.SetTabNavigation(panel,KeyboardNavigationMode.Cycle);
            exit.Focus();Enter(panel);return panel;
        }
        void Prompt(string title,string info,string ok,Action action) {
            var text=Txt(info,17);
            text.Margin=new Thickness(4,2,4,18);
            var tools=Line(Btn("取消",Dismiss),Btn(ok,action,Sun));
            tools.HorizontalAlignment=HorizontalAlignment.Right;
            Dialog(title,new Border{Padding=Gap(22),Child=Stack(text,tools)});
        }
        void Toast(string s) {
            ((TextBlock)message.Child).Text=s;
            message.Visibility=Visibility.Visible;
            messageTimer.Stop();messageTimer.Start();Enter(message);
        }
    }
}
