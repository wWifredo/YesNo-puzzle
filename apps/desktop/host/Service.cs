using System;
using System.Collections.Generic;
using System.Text;
using System.Net.Http;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Screening {
    // 属性与房间服务的 JSON 对应。私有的主持票据仅存在于当前进程。
    class State {
        public string version, address, invite, qr, token, error;
        public int port, imported;
        public Story[] library;
        public Room room;
    }
    class Story {
        public string title, tag, difficulty, surface, truth, cast, timeline;
        public int scoreBase;
        public Endings endings;
        public Chapter[] chapters;
        public Clue[] clues;
    }
    class Chapter { public string title, page, guide; }
    class Clue { public int act; public string text, point; public string[] keys; }
    class Endings { public string normal, reverse; }
    class Result {
        public int scoreBase;
        public double? score;
        public string Label() {return score.HasValue?score.Value.ToString("0.##")+" 分":"未解开";}
    }
    class Question { public int qid, order; public string pc, text, answer; public bool departed; }
    class Hint { public int index, qid; public string text; public bool important; }
    class Room {
        public string id, code, title, note, phase, truth;
        public Result result;
        public bool waiting, revealed;
        public Room paused;
        public int act;
        public string[] players, presence, seatIds;
        public Chapter[] pages;
        public Question[] questions;
        public int[] cleared;
        public Hint[] sent;
    }
    class Service {
        readonly HttpClient client;
        public readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 64*1024*1024, RecursionLimit=32 };
        public Service(int port) {
            client = new HttpClient(new HttpClientHandler { UseProxy=false, AllowAutoRedirect=false }) {
                BaseAddress=new Uri("http://127.0.0.1:"+port+"/api/"), Timeout=TimeSpan.FromSeconds(12)
            };
        }
        public void Authorize(string token) {client.DefaultRequestHeaders.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",token);}
        public async Task<State> Call(string name, object args) {
            using (var content=new ByteArrayContent(Encoding.UTF8.GetBytes(json.Serialize(args)))) {
                content.Headers.ContentType=new System.Net.Http.Headers.MediaTypeHeaderValue("application/json");
                using(var response=await client.PostAsync(name,content)) {
                    var result=json.Deserialize<State>(await response.Content.ReadAsStringAsync());
                    if(!response.IsSuccessStatusCode) throw new InvalidOperationException(result.error);
                    if(name=="login") Authorize(result.token);
                    return result;
                }
            }
        }
    }
}
