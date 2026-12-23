using System;
using System.IO;
using System.Media;
using System.Diagnostics;
using System.Windows.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Screening {
    partial class Desk {
        MediaPlayer music, nextMusic, cue;
        readonly DispatcherTimer mixerTick=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(30)};
        readonly Stopwatch clock=Stopwatch.StartNew();
        string trackName, requested, loading;
        double musicLevel=.32,effectLevel=.38, blend, duck=1, fadeStart=-1, cueStart, loadStart;
        bool ending;
        double Now {get{return clock.Elapsed.TotalSeconds;}}
        readonly SoundPlayer sound=new SoundPlayer();
        string Song(string name){return Path.Combine(AppDomain.CurrentDomain.BaseDirectory,name+".mp3");}
        void ConfigureSound() {
            mixerTick.Tick+=delegate{Mix();};
            Closed+=delegate{
                mixerTick.Stop();
                if(music!=null)music.Close();
                if(nextMusic!=null)nextMusic.Close();
                if(cue!=null)cue.Close();
            };
            var path=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"volume.txt");
            if(File.Exists(path)) {
                var levels=File.ReadAllLines(path);
                int a,b;
                if(levels.Length==2 && int.TryParse(levels[0],out a) && int.TryParse(levels[1],out b) &&
                    a>=0 && a<=100 && b>=0 && b<=100){musicLevel=a/100.0;effectLevel=b/100.0;}
            }
            Closed+=delegate{
                try{File.WriteAllLines(path,new[]{Math.Round(musicLevel*100).ToString(),Math.Round(effectLevel*100).ToString()});}
                catch(IOException){}catch(UnauthorizedAccessException){}
            };
            Volume();
        }
        void Volume() {
            if(music!=null)music.Volume=musicLevel*duck*Math.Cos(blend*Math.PI/2);
            if(nextMusic!=null)nextMusic.Volume=musicLevel*duck*Math.Sin(blend*Math.PI/2);
            if(cue!=null)cue.Volume=musicLevel*.8;
        }
        void Score() {
            if(state==null || flip!=null)return;
            if(room==null || room.waiting){StopCue();Play("lobby");return;}
            if(ending)return;
            Play(room.revealed?"credits":(room.pages!=null && room.pages.Length>2 || Array.Exists(room.sent,h=>h.important))?"pursuit":"lobby");
        }
        void Play(string name) {
            requested=name;
            if(nextMusic!=null) {
                if(name==loading || fadeStart>=0)return;
                nextMusic.Close();nextMusic=null;
            }
            if(name==trackName || !File.Exists(Song(name)))return;
            var player=new MediaPlayer{Volume=0};
            nextMusic=player;loading=name;loadStart=Now;
            player.MediaEnded+=delegate{if(player==music){player.Position=TimeSpan.Zero;player.Play();}};
            player.MediaFailed+=delegate{if(player==nextMusic) CancelLoad();};
            player.Open(new Uri(Song(name)));player.Play();
            mixerTick.Start();
        }
        void CancelLoad() {
            nextMusic.Close();nextMusic=null;blend=0;fadeStart=-1;
            Volume();
            if(requested!=loading)Play(requested);
        }
        // 新曲实际起播后才交叉淡入。切换期间只保留最后一次选曲。
        void Mix() {
            if(nextMusic!=null) {
                if(fadeStart<0 && nextMusic.Position>TimeSpan.Zero)fadeStart=Now;
                if(fadeStart<0 && Now-loadStart>10) CancelLoad();
                if(fadeStart>=0) {
                    blend=Math.Min(1,(Now-fadeStart)/(music==null ? .55 : 1.3));
                    if(blend>=1) {
                        if(music!=null)music.Close();
                        music=nextMusic;trackName=loading;
                        nextMusic=null;blend=0;fadeStart=-1;
                        if(requested!=trackName)Play(requested);
                    }
                }
            }
            if(cue!=null) {
                if(Now-cueStart>8){StartCredits();StopCue();}
                else if(ending && cue.NaturalDuration.HasTimeSpan &&
                    (cue.NaturalDuration.TimeSpan-cue.Position).TotalSeconds<=1.3) StartCredits();
            }
            double target=cue!=null || ending ? .26 : 1;
            duck+=(target-duck)*(target<duck ? .19 : .09);
            if(Math.Abs(target-duck)<.002)duck=target;
            Volume();
            if(nextMusic==null && cue==null && duck==target)mixerTick.Stop();
        }
        void BeginEnding() {
            StopCue();
            ending=true;
            mixerTick.Start();
        }
        void StartCredits() {
            if(!ending)return;
            ending=false;
            Play("credits");
        }
        void StopCue() {
            ending=false;
            if(cue!=null){cue.Close();cue=null;}
            if(duck<1)mixerTick.Start();
        }
        void Sound(string name) {
            if(!File.Exists(Song(name)) || musicLevel==0){StartCredits();return;}
            if(cue!=null)cue.Close();
            var player=new MediaPlayer();
            cue=player;cueStart=Now;
            Action finish=()=>{if(player==cue){StartCredits();StopCue();}};
            player.MediaEnded+=delegate{finish();};
            player.MediaFailed+=delegate{finish();};
            Volume();player.Open(new Uri(Song(name)));player.Play();
            mixerTick.Start();
        }
        void Beep(double hz) {
            if(effectLevel<=0)return;
            var stream=new MemoryStream();
            var w=new BinaryWriter(stream);
            const int n=2205;
            w.Write(0x46464952);w.Write(36+n*2);w.Write(0x45564157);w.Write(0x20746D66);
            w.Write(16);w.Write((short)1);w.Write((short)1);w.Write(22050);w.Write(44100);w.Write((short)2);w.Write((short)16);
            w.Write(0x61746164);w.Write(n*2);
            for(int i=0;i<n;i++)w.Write((short)(Math.Sin(i*hz*2*Math.PI/22050)*Math.Exp(-i/490.0)*effectLevel*8500));
            stream.Position=0;
            try{sound.Stream=stream;sound.Play();}catch(InvalidOperationException){}
        }
        void Mixer() {
            var body=Stack();body.Margin=Gap(22);
            foreach(bool bgm in new[]{true,false}) {
                var label=Put(body,Txt(bgm?"背景音乐":"交互音效",17,true));
                var slider=Put(body,new Slider{Minimum=0,Maximum=100,Value=100*(bgm?musicLevel:effectLevel),Margin=Gap(13)});
                System.Windows.Automation.AutomationProperties.SetName(slider,label.Text);
                slider.ValueChanged+=delegate{if(bgm)musicLevel=slider.Value/100;else effectLevel=slider.Value/100;Volume();};
            }
            Dialog("音量",body,430);
        }
    }
}
