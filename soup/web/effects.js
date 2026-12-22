// 单声道短音在设备上合成。相同动作跨案保留节奏和音程，只换乐器与调性。
const rate = 24000, tau = 2*Math.PI;
// 主音、泛音（频率倍数和相对振幅）、衰减时间系数。
const voices = {
  lobby:[69,[[2,.22],[3,.11]],1],
  coast:[64,[[1.006,.46],[2,.27],[3,.13]],1.36],   // 雾中回波
  phone:[74,[[1.334,.64],[2,.18],[3,.09]],.84],    // 双频电话铃
  rail:[66,[[2.72,.54],[5.1,.17],[1.5,.22]],.75],  // 车轮与钢轨
  garden:[77,[[2.01,.26],[3.96,.25],[2.005,.19]],1.42], // 玻璃杯沿
  stage:[72,[[2,.55],[3,.34],[4,.19],[5,.09]],.87] // 舞台拨弦
};

// 以半音记谱。短促按钮音与需要玩家注意的消息分开控制力度。
const actions = {
  detail:[60,67], random:[54,60,57,65,69,76], import:[55,62,67],
  file:[67,72], settings:[60,61,67], invite:[62,69,74], roster:[55,59,62],
  choose:[57,64], chooseQ:[64,69], forQ:[62,66,69], point:[68,75], unpoint:[75,68],
  notes:[65,69], hints:[69,76], mark:[72,79,84], saved:[64,71,76], copy:[71,83],
  duplicate:[67,67], error:[61,54], offline:[64,59,52], online:[52,59,64],
  close:[64,60], back:[67,62], confirm:[55,62], warn:[57,53,50], leave:[65,60,53],
  reveal:[55,62,66,71], closeRoom:[55,48,43], leaveRoom:[65,62,57],
  start:[55,62,70,74], join:[62,66,74], guest:[76,79], next:[62,65,72],
  dossier:[50,57,62], evidence:[60,67,72], manual:[57,60,64], preview:[60,64,67],
  truth:[55,64,72], catchUp:[60,67,74,81], volume:[67,74], demo:[69,76,81],
  expand:[64,70], fold:[70,64], max:[57,69], part:[62,74], prev:[72,67], nextPage:[67,72],
  code:[67,79], imported:[55,62,67,71], endNow:[60,55,48]
};
const paper = new Set(['prev','nextPage','part','dossier','manual','preview','evidence','notes','mark','detail','import','file']);
const alert = new Set(['error','offline','warn','closeRoom','leaveRoom']);

export function effectBuffer(ctx, kind, theme, instant=false) {
  const data = new Float32Array(rate*2);
  let end = 0;
  // 轻微滑音与快速消退的高次泛音，避免长时间听纯正弦提示音。
  function tone(at,m,dur,v,voice='lobby',bend=0) {
    const [,partials,decay]=voices[voice];
    const start=Math.round(at*rate), n=Math.round(dur*decay*rate);
    const hz=440*2**((m-69)/12), g=v/(1+partials.reduce((s,p)=>s+p[1],0)*.48);
    for (let i=0;i<n;i++) {
      const t=i/rate, u=i/n, phase=tau*hz*(t+bend*.028*(1-Math.exp(-t/.028)));
      let y=Math.sin(phase);
      for (const [f,a] of partials) y+=a*Math.sin(phase*f)*Math.exp(-u*(f-1)*1.9);
      data[start+i]+=g*y*Math.min(1,t/.004,(1-u)*15)*Math.exp(-4.1*u);
    }
    end=Math.max(end,start+n);
  }
  // 两个低通之差给纸张、笔锋和机械敲击不同的频带。
  function sweep(at,dur,v,from,to) {
    const start=Math.round(at*rate), n=Math.round(dur*rate);
    let seed=1741, hi=0, lo=0;
    for (let i=0;i<n;i++) {
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const x=seed/2147483648-1, u=i/n, f=from+(to-from)*u;
      hi+=(x-hi)*(1-Math.exp(-tau*f/rate));
      lo+=(x-lo)*(1-Math.exp(-tau*f*.18/rate));
      data[start+i]+=(hi-lo)*v*Math.sin(Math.PI*u)**2;
    }
    end=Math.max(end,start+n);
  }
  const notes=actions[kind];
  if (notes) {
    const sheet=paper.has(kind), important=alert.has(kind), drawn=kind==='random';
    const dt=drawn ? .061 : important ? .096 : sheet ? .046 : .052;
    if (sheet) sweep(0,.178,.108,kind==='prev'?5600:850,kind==='prev'?850:5600);
    if (kind==='mark'||kind==='point'||kind==='copy') sweep(0,.056,.16,5100,960);
    notes.forEach((m,i)=>{
      const last=i===notes.length-1;
      if (drawn) sweep(i*dt,.044,.21,4400,920);
      tone(i*dt,m,important ? .26 : last ? .19 : .114,important ? .15 : sheet ? .082 : last ? .112 : .081,
        drawn?'rail':important?'stage':'lobby',important ? .11 : .035);
    });
  } else {
    const [root]=voices[theme];
    const hit=(at,m,d,v,bend=0)=>{
      tone(at,root+m,d,v,theme,bend);
      if (theme==='coast') tone(at+.126,root+m,d*.92,v*.23,'coast');
      if (theme==='phone') tone(at+.036,root+m+7,d*.40,v*.26,'phone');
      if (theme==='rail') {
        tone(at+.061,root+m-12,.094,v*.46,'rail',.21);
        sweep(at+.054,.04,v*.61,6200,1100);
      }
      if (theme==='garden') tone(at+.047,root+m+12,d*1.05,v*.19,'garden');
      if (theme==='stage') tone(at+.011,root+m-12,d*1.27,v*.61,'stage',.022);
    };
    switch(kind) {
      case 'send':
        sweep(0,.14,.145,630,5400);
        hit(.045,-7,.115,.13,-.17);hit(.124,0,.23,.16,-.16);
        break;
      case 'question':
        hit(0,-5,.19,.18);hit(.106,2,.32,.18,-.065);
        break;
      case 'yes': {
        const t=instant?0:.24;
        sweep(t,.189,.108,640,4600);
        hit(t,0,.245,.215,-.11);hit(t+.13,7,.39,.23,-.04);
        hit(t+.148,12,.31,.085);
        break;
      }
      case 'no':
        for (const [t,m] of [[0,-5],[.23,-12]]) {
          const a=t+(instant?0:.24);
          sweep(a,.159,.26,5700,480);
          hit(a+.018,m,.29,.25,.38);
          tone(a+.036,44,.175,.2,'stage',.81);
        }
        break;
      case 'aside': {
        const t=instant?0:.63;
        if (!instant) sweep(.18,.208,.10,3100,790);
        [4,0,4].forEach((m,i)=>hit(t+i*.14,m,.185,.195,-.17));
        break;
      }
      case 'clue':
        sweep(0,.181,.164,950,4700);
        sweep(.083,.169,.143,4800,800);
        tone(.15,48,.126,.148,'stage',1.05);
        hit(.172,7,.366,.18);
        hit(.189,0,.218,.091);
        break;
      case 'critical':
        sweep(0,.223,.22,350,4200);
        hit(.024,-12,.4,.24,.09);hit(.123,0,.245,.136);
        hit(.63,12,.36,.112);
        break;
      case 'chapter':
        sweep(0,.25,.21,4400,740);sweep(.104,.25,.15,800,4500);
        [-12,-5,0,4].forEach((m,i)=>hit(.064+i*.08,m,.295,.141));
        break;
      case 'open':
        [-12,-5,0].forEach((m,i)=>hit(i*.098,m,.36,.155));
        break;
      case 'ring':
        for (const t of [0,.28]) hit(t,0,.259,.195);
        break;
      case 'strike':
        sweep(0,.23,.36,440,4700);tone(.064,50,.193,.2,'stage',1.07);
        break;
      case 'finale':
        sweep(0,.077,.54,5100,380);tone(0,36,.33,.41,'stage',1.94);
        [55,60,64,67,72].forEach((m,i)=>tone(.044+i*.071,m,.32,.115));
        break;
      default: throw Error('未登记的交互音效');
    }
  }
  const buffer=ctx.createBuffer(1,end,rate);
  buffer.copyToChannel(data.subarray(0,end),0);
  return buffer;
}
