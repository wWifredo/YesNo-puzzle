/* =========================================================
   示例剧本《梅园夜雨》——结构与导入结果完全相同
   ========================================================= */
const SAMPLE = {
  id:"sample", isSample:true, title:"梅园夜雨", tagline:"一杯参茶，一纸遗嘱，一桩二十年前的旧账。",
  genre:"民国悬疑 · 本格推理", playerCount:5, duration:"约3小时",
  analysis:{
    summary:"1936年深秋，茶商沈鹤年在雨夜的书房中砒霜中毒身亡。家庭医生周景澜是二十年前被沈鹤年吞并的周记茶庄后人，借复诊调换了死者每晚冲服的安神散。丫鬟苏小棠是死者私生女，长子、续弦夫人、账房各有隐情，均非凶手。",
    tone:"阴雨、压抑，旧上海式的克制与哀伤。",
    structure:"序幕由主持人朗读 → 选择角色 → 第一幕阅读个人剧本 → 自我介绍 → 第一轮搜证（书房）→ 讨论 → 转折“遗嘱里的名字” → 第二幕阅读个人剧本 → 第二轮搜证（各人房间）→ 转折“方折纸包” → 讨论 → 投票 → 复盘。",
    roleSelection:"先由主持人朗读序幕，全员了解案情后再选择角色。",
    chapterTitles:["第二幕"], gaps:[], issues:["示例剧本：流程已人工核对。"]
  },
  intro:"1936年深秋，上海西郊的沈家梅园下了一整夜的雨。\n茶商沈鹤年的六十寿辰将至，家人与几位常客留宿园中。当晚23:30，夫人林婉清端着宵夜走进书房，发现沈鹤年伏在书桌上，已经没了气息。桌上半杯参茶，尚有余温。\n电话线被暴雨冲断，巡捕房要到天亮才能赶来。在那之前，留在园中的每一个人，都要说清楚自己今晚去过哪里。",
  publicGoals:["天亮之前，找出毒杀沈鹤年的凶手。","完成你身份卡上的个人目标。"],
  rules:["每位玩家只能阅读自己的身份卡，不得给他人看。","除凶手外，其他玩家可以隐瞒，但不能说谎。凶手可以说谎。","每轮搜证每人可选两处地点，搜到的线索先自己看，再决定是否公开。","投票时不能投自己，得票最多者被视为全场指认的凶手。"],
  map:{description:"沈家梅园坐北朝南，书房在东厢，客房与下人房在西侧，回廊连通各处。", images:[],
    locations:[{name:"书房",desc:"案发现场，书桌、书架、药匣"},{name:"花厅",desc:"晚饭地点"},{name:"东回廊",desc:"通往书房的必经之路"},{name:"客房",desc:"周景澜留宿处"},{name:"下人房",desc:"苏小棠的住处"},{name:"账房",desc:"顾怀安的住处兼办公处"},{name:"门房",desc:"大门旁，门房老陈值夜"},{name:"梅林",desc:"园中梅树，雨夜无人"}]},
  characters:[
    {name:"沈慕白",gender:"男",age:"28",identity:"沈家长子",isCulprit:false,publicIntro:"沈家大少爷，留英归来，在自家茶行挂个闲职。平日爱去跑马厅，和父亲关系冷淡。",
     card:{background:"你从小被父亲送去英国念书，回来后发现自己在这个家里像个外人。父亲眼里只有茶行和账本，从不问你想做什么。\n半年前你在福昌赌坊输红了眼，欠下三千大洋，下月初就要还。今晚是你最后的机会。",
      secret:"21:30你进书房向父亲要钱，被一口回绝。争吵中你说了一句“你迟早死在你那些账本上”。摔门离开时，你顺手把父亲的金怀表揣进了口袋。怀表现在压在你的枕头底下。",
      timeline:[{time:"19:00",action:"花厅晚饭，父亲说要请律师理账。"},{time:"21:30",action:"进书房要钱，争吵约十五分钟，拿走金怀表。"},{time:"22:20",action:"去门房借伞，和门房老陈聊到22:45。"},{time:"23:30",action:"听见继母尖叫，赶到书房。"}],
      goals:["找出杀害父亲的真凶。","不让任何人知道你拿走了怀表，尽量瞒住赌债。","弄清遗嘱里那个陌生名字是怎么回事。"],
      knows:["父亲最近常对着一份泛黄的旧剪报发呆，只说“欠人的，总要还”。","22:00左右你在回廊看见周医生提着药箱往书房走。","门房老陈可以证明你22:20到22:45一直在门房。"],
      tips:"你开局会被怀疑。先承认争吵，用门房的证词为自己脱罪。",
      chapters:[{title:"第二幕",step:"s8",text:"你想起来，22:00在回廊看见周医生时，他手里除了药箱，还攥着一个小纸包。你当时以为是给父亲的新药。"}]}},
    {name:"林婉清",gender:"女",age:"35",identity:"续弦夫人",isCulprit:false,publicIntro:"沈鹤年的第二任妻子，嫁入沈家八年，打理内宅，与继子关系客气而疏远。",
     card:{background:"你出身没落的书香人家，二十七岁嫁给比你大二十五岁的沈鹤年。外人说你图沈家的钱，你从不辩解。\n一周前你在书房抽屉里看见一份遗嘱草稿：要把三成家产留给一个叫“苏小棠”的人。那是家里的丫鬟。",
      secret:"你偷看过遗嘱草稿。22:50你写信给张律师，请他在修改遗嘱之前先来见你。23:30发现尸体后，你做的第一件事，是把遗嘱草稿塞进书堆底下。",
      timeline:[{time:"20:00",action:"回房核对家用账目。"},{time:"22:10",action:"关窗时看见周医生打着伞从书房方向快步走回客房。"},{time:"22:50",action:"给张律师写信，未寄出。"},{time:"23:30",action:"进书房发现尸体，惊叫，随后藏起遗嘱草稿。"}],
      goals:["找出杀害丈夫的凶手。","不让人知道你动过遗嘱草稿、写过那封信。","查清苏小棠和丈夫的关系。"],
      knows:["丈夫说过，顾先生的账“等律师来了一并查”。","丈夫的安神散一直是同仁堂送来的，他从不让别人碰。","苏小棠送完茶回来，眼睛是红的。"],
      tips:"你是发现尸体的人，又有遗产动机。你没有下毒，可以大方说明行踪。",
      chapters:[{title:"第二幕",step:"s8",text:"你记起丈夫上个月说过：周医生的父亲，好像也是做茶叶生意的。你当时没在意。"}]}},
    {name:"顾怀安",gender:"男",age:"45",identity:"茶行账房",isCulprit:false,publicIntro:"沈记茶行的账房先生，跟随沈鹤年十五年，为人谨小慎微。",
     card:{background:"你是沈鹤年一手提拔起来的人。三年前你儿子得了肺病，医药费像个无底洞，你开始在账上做手脚，三年下来竟有两千多元。\n上个月老爷把总账收进了书房，今晚又说要请律师来理账。",
      secret:"22:40你想溜进书房拿回账本，在门口听见屋里连声咳嗽、杯子磕在桌上的声音，就退了回去。23:35众人乱成一团时，你撕走了账本里的三页，回房烧掉。",
      timeline:[{time:"20:00",action:"在账房整理单据。"},{time:"22:40",action:"到书房门外，听见咳嗽声，未进门。"},{time:"23:35",action:"趁乱撕走账本三页。"}],
      goals:["隐瞒挪用公款的事。","找出真凶，别背黑锅。"],
      knows:["同仁堂的安神散每七天送一次，每包都是三角折的纸包。","老爷和周医生十年前就认识，老爷从没提过周医生是哪里人。","22:40的咳嗽很急，不像平常。"],
      tips:"“22:40听到咳嗽”能帮大家锁定毒发时间，但说出来等于承认你去过书房门口。",
      chapters:[{title:"第二幕",step:"s8",text:"你翻出自己的旧账簿：1916年沈记吞并了一家叫“周记”的茶庄，经手人正是老爷本人。"}]}},
    {name:"苏小棠",gender:"女",age:"19",identity:"丫鬟",isCulprit:false,publicIntro:"两年前进沈家的丫鬟，苏州人，负责老爷书房的茶水。",
     card:{background:"你娘是苏州的绣娘，临终前把一只银长命锁塞进你手里：“去上海，找沈家，看看你爹是什么样的人。”\n你没有去认亲，只是进了沈家做丫鬟。两年来你每晚给老爷送参茶。",
      secret:"你是沈鹤年的女儿。今晚20:30，老爷拿出旧照片认出了你的长命锁，说要“给你一个交代”。22:15你送茶时，他嘱咐你：“明天当着大家的面叫你一声，不要怕。”",
      timeline:[{time:"20:30",action:"被叫进书房，老爷认出了你。"},{time:"22:15",action:"送参茶进书房，药匣开着，里面只剩一包药。"},{time:"23:30",action:"听见尖叫赶到书房。"}],
      goals:["证明自己的清白。","决定要不要说出身份。","找出害死父亲的人。"],
      knows:["22:15你看见药匣里那包安神散折得方方正正，平时都是三角形的。","茶是你亲手泡的，整壶都是同一壶，你自己也喝过一口。","老爷说周医生今晚给他“加了一味药”。"],
      tips:"茶是你送的，开局会被集火。你握有两条关键信息：药包形状异常、茶壶没有问题。",
      chapters:[{title:"第二幕",step:"s8",text:"你决定：如果有人冤枉你，你就拿出长命锁。你不能让父亲死得不明不白。"}]}},
    {name:"周景澜",gender:"男",age:"40",identity:"家庭医生",isCulprit:true,publicIntro:"沈家的家庭医生，留日学医，为人温和，每周三晚上来为老爷复诊。",
     card:{background:"二十年前，你是周记茶庄的少东家。沈鹤年设局吞并了茶庄，你父亲周伯庸在铺子里悬梁自尽。\n你东渡学医，回国后以医生的身份接近沈家。十年来你每周为仇人诊脉，一直没有下手。直到今晚。",
      secret:"你是凶手。22:00复诊时，你说他脉象虚浮要加一味药，趁他转身取茶叶罐，把药匣里的安神散换成了掺砒霜的药包。你习惯把药包折成方形。剩下的方折空纸包还在你药箱里，1916年的旧剪报夹在你的医书中。",
      timeline:[{time:"21:00",action:"在客房准备好药包。"},{time:"22:00",action:"进书房复诊，调换药包。"},{time:"22:12",action:"回到客房，无人证明。"},{time:"23:30",action:"赶到书房，第一个检查尸体，宣布砒霜中毒。"}],
      goals:["隐藏身份和罪行，不被投票指认。","把嫌疑引向苏小棠或沈慕白。","尽量不让人去查你的药箱。"],
      knows:["沈慕白和父亲吵过架，你听见了“你迟早死在账本上”。","苏小棠今晚被老爷单独叫进书房很久。","顾怀安的账有问题。"],
      tips:"可以承认复诊，只说诊了脉。强调“毒在茶里，茶是谁送的”。",
      chapters:[{title:"第二幕",step:"s8",text:"有人开始注意药包了。你必须让大家相信，方折纸包只是你复诊时随手留下的空包，与毒无关。"}]}}
  ],
  clues:[
    {id:"c1",title:"尸体检查",location:"书房 · 书桌",content:"嘴唇发绀，指甲青黑，口中有蒜臭味，符合砒霜中毒。死亡时间在22:50到23:10之间。",pointsTo:"死因与死亡时间"},
    {id:"c2",title:"半杯参茶",location:"书房 · 书桌",content:"茶杯底部沉着少量白色粉末。一旁茶壶里的参茶清澈无渣。",pointsTo:"毒在杯中不在壶里，减轻泡茶人的嫌疑"},
    {id:"c3",title:"遗嘱草稿",location:"书房 · 书堆底部",content:"一份新拟的遗嘱草稿：“……另将家产三成，赠予苏小棠。”",pointsTo:"林婉清、沈慕白的动机；苏小棠身份"},
    {id:"c4",title:"缺页的账本",location:"书房 · 书架",content:"茶行总账被撕去三页，撕口很新。",pointsTo:"顾怀安"},
    {id:"c5",title:"空怀表盒",location:"书房 · 抽屉",content:"沈鹤年随身的金怀表不见了，只剩空盒。",pointsTo:"沈慕白"},
    {id:"c6",title:"药匣与药单",location:"书房 · 书桌",content:"药匣已空。匣底压着同仁堂药单：“安神散，每晚一包，三角折包。”茶杯旁落着一张方折的空纸包。",pointsTo:"药包被调换"},
    {id:"c7",title:"枕下的怀表",location:"沈慕白房间",content:"枕头下压着金怀表，旁边是福昌赌坊三千大洋的欠条。",pointsTo:"沈慕白拿走怀表，与毒无关"},
    {id:"c8",title:"未寄出的信",location:"林婉清房间",content:"写给张律师的信：“遗嘱一事，请先生务必先来见我。”落款22:50。",pointsTo:"林婉清知道遗嘱内容"},
    {id:"c9",title:"炭盆残片",location:"账房",content:"炭盆里有烧剩的账页残片，抽屉里有仁济医院的缴费单。",pointsTo:"顾怀安挪用公款"},
    {id:"c10",title:"银长命锁",location:"下人房",content:"银长命锁背面刻着一个“鹤”字，与书房旧照片中婴儿佩戴的相同。",pointsTo:"苏小棠是沈鹤年之女"},
    {id:"c11",title:"药箱与登记簿",location:"客房",content:"药箱里有一叠方折空纸包，折法与书房那张完全相同。登记簿上“砒霜（外用）”本月少了两钱。",pointsTo:"周景澜"},
    {id:"c12",title:"旧剪报",location:"客房",content:"1916年《申报》剪报：“周记茶庄因债倒闭，店主周伯庸自缢身亡，遗有一子。”",pointsTo:"周景澜的动机"},
    {id:"c13",title:"门房证词",location:"门房",content:"老陈：“大少爷22:20来借伞，跟我聊到快22:45才走。”",pointsTo:"排除沈慕白"}
  ],
  scenes:[
    {name:"梅园雨夜",description:"雨夜里的中式宅院，檐下灯笼摇晃",art:{setting:"mansion",time:"night",particles:"rain",light:"lanterns",moon:false,palette:["#0b1720","#2a3e48","#060d12","#e9a24c"]},music:{mood:"mystery",instrument:"guzheng",scale:"pentatonic_minor",root:"D",tempo:66,ambience:"rain",density:0.5}},
    {name:"书房烛影",description:"烛光下的书房，窗外是雨夜庭院",art:{setting:"interior",time:"night",particles:"dust",light:"candles",moon:false,palette:["#101a22","#2b3b44","#16100b","#f2b65c"]},music:{mood:"tension",instrument:"piano",scale:"harmonic_minor",root:"A",tempo:72,ambience:"clock",density:0.42}},
    {name:"回廊夜搜",description:"雾气笼罩的回廊与厢房",art:{setting:"village",time:"night",particles:"fog",light:"windows",moon:true,palette:["#0f171e","#2a3842","#070c10","#d8c27c"]},music:{mood:"eerie",instrument:"strings",scale:"phrygian",root:"E",tempo:58,ambience:"wind",density:0.35}},
    {name:"天将破晓",description:"雨停，梅枝在晨光中落花",art:{setting:"mansion",time:"dawn",particles:"petals",light:"none",moon:false,palette:["#363452","#d8998a","#1b1726","#f6d4c4"]},music:{mood:"sorrow",instrument:"flute",scale:"minor",root:"F",tempo:60,ambience:"wind",density:0.4}}
  ],
  skin:"apothecary",
  motion:{theme:"noir",intensity:0.75,titleEffect:"typewriter",transition:"shutter",clueReveal:"drawer",twistEffect:"flash",endingEffect:"lightRays"},
  twists:[
    {title:"遗嘱里的名字",when:"第一轮讨论之后",content:"遗嘱草稿上写着，沈家三成家产将留给丫鬟苏小棠。一个丫鬟，为什么会出现在遗嘱上？",hostAction:"若无人追问苏小棠，可借此提示。"},
    {title:"方折纸包",when:"第二轮搜证之后",content:"客房药箱里的纸包，与书房茶杯旁那张方折纸包一模一样。",hostAction:"放慢节奏，让顾怀安、苏小棠的玩家回想安神散平时的包装。"}
  ],
  flow:[
    {id:"s1",title:"序幕 · 梅园夜雨",kind:"story",publicText:"1936年深秋，上海西郊的沈家梅园下了一整夜的雨。\n当晚23:30，夫人林婉清端着宵夜走进书房，发现茶商沈鹤年伏在书桌上，已经没了气息。桌上半杯参茶，尚有余温。\n电话线被暴雨冲断，巡捕房要到天亮才能赶来。",hostScript:"请全场安静，熄灯，播放雨声。主持人朗读序幕。",scene:0,clues:[],twist:-1},
    {id:"s2",title:"选择角色",kind:"select",publicText:"",hostScript:"请每位玩家选择自己的角色。可以自选，也可以抽签。",scene:0,clues:[],twist:-1},
    {id:"s3",title:"第一幕 · 阅读剧本",kind:"read",publicText:"",hostScript:"请每位玩家独自阅读自己的身份卡，约20分钟。",scene:0,clues:[],twist:-1},
    {id:"s4",title:"自我介绍",kind:"intro",publicText:"",hostScript:"按座位顺序，请每位玩家介绍自己的公开身份和今晚的大致行踪。",scene:0,clues:[],twist:-1},
    {id:"s5",title:"第一轮搜证 · 书房",kind:"search",publicText:"天亮之前，书房是唯一能找到答案的地方。",hostScript:"请各位依次搜查书房，每人选择两处地点。",scene:1,clues:["c1","c2","c3","c4","c5","c6"],twist:-1},
    {id:"s6",title:"第一轮讨论",kind:"discuss",publicText:"",hostScript:"围绕书房的线索自由讨论，约20分钟。",scene:1,clues:[],twist:-1},
    {id:"s7",title:"转折 · 遗嘱里的名字",kind:"twist",publicText:"",hostScript:"触发转折动效，朗读转折内容。",scene:1,clues:[],twist:0},
    {id:"s8",title:"第二幕 · 阅读剧本",kind:"read",publicText:"雨越下越大。有人提议：搜查每一个人的房间。",hostScript:"请玩家阅读第二幕剧本，约5分钟。",scene:2,clues:[],twist:-1},
    {id:"s9",title:"第二轮搜证 · 各人房间",kind:"search",publicText:"",hostScript:"这一轮的线索可能改变你们对彼此的看法。",scene:2,clues:["c7","c8","c9","c10","c11","c12","c13"],twist:-1},
    {id:"s10",title:"转折 · 方折纸包",kind:"twist",publicText:"",hostScript:"触发转折动效。",scene:2,clues:[],twist:1},
    {id:"s11",title:"第二轮讨论",kind:"discuss",publicText:"",hostScript:"最后一轮讨论。请大家把时间线拼完整。",scene:2,clues:[],twist:-1},
    {id:"s12",title:"投票指认",kind:"vote",publicText:"",hostScript:"每位玩家做一分钟最终陈述，然后同时指认凶手。",scene:3,clues:[],twist:-1},
    {id:"s13",title:"真相与结局",kind:"reveal",publicText:"",hostScript:"根据投票结果选择结局并揭晓，再复盘真相。",scene:3,clues:[],twist:-1}
  ],
  truth:{culprit:"周景澜",motive:"1916年沈鹤年设局吞并周记茶庄，周景澜之父周伯庸自尽。周景澜改以家庭医生身份进入沈家。近日沈鹤年要请律师清理旧账，周景澜担心身世曝光，决定动手。",
    method:"沈鹤年每晚22:30用参茶冲服安神散。22:00复诊时，周景澜调换了药匣中当晚那一包。他习惯方折纸包，而同仁堂一向是三角折包，这是最大的破绽。",
    story:"周景澜十年来每周为仇人诊脉。晚饭时沈鹤年宣布要请律师理账，周景澜知道身世迟早败露。22:00他借口加药调换了药包；22:15苏小棠送来参茶；22:30沈鹤年照例冲服；22:40顾怀安在门外听到的咳嗽正是毒发的开始；23:00沈鹤年身亡。23:30林婉清发现尸体，周景澜第一个上前宣布“砒霜中毒”，又有意提起茶是苏小棠送的，把众人视线引了过去。"},
  timeline:[{time:"19:00",event:"晚饭，沈鹤年宣布要请律师理账。"},{time:"20:30",event:"沈鹤年认出苏小棠是自己的女儿。"},{time:"21:30",event:"沈慕白要钱被拒，顺走怀表。"},{time:"22:00",event:"周景澜复诊，调换药包。"},{time:"22:15",event:"苏小棠送参茶。"},{time:"22:20",event:"沈慕白在门房，至22:45。"},{time:"22:30",event:"沈鹤年冲服安神散。"},{time:"22:40",event:"顾怀安在门外听见咳嗽。"},{time:"22:50",event:"林婉清写信给律师。"},{time:"23:00",event:"沈鹤年毒发身亡。"},{time:"23:30",event:"林婉清发现尸体。"},{time:"23:35",event:"顾怀安撕走账页。"}],
  endings:[
    {name:"真凶伏法",condition:"多数票指认周景澜",text:"雨停了。巡捕赶到时，周景澜没有反抗。他看着窗外的梅树说：“我父亲死的那年，铺子门口也种着一棵梅。”\n沈家的旧账终于翻开。",effect:"lightRays"},
    {name:"父女相认",condition:"指认周景澜，且苏小棠在游戏中公开了身份",text:"巡捕带走周景澜时，苏小棠跪在灵前，第一次叫了一声“爹”。林婉清把遗嘱草稿放回了书桌。",effect:"petals"},
    {name:"真凶逃脱",condition:"指认了其他人或平票",text:"天亮时，巡捕带走了被众人指认的那个人。周景澜提着药箱离开梅园，回头看了一眼书房的窗。二十年的旧账，就此无人再提。",effect:"inkSpread"}
  ],
  keyPoints:["毒在杯中不在壶里（c2）：下毒发生在泡茶之后。","安神散平时是三角折包（c6、顾怀安的知识），茶杯旁却是方折纸包，与周景澜药箱里的纸包一致（c11）。","22:40的急咳（顾怀安）与死亡时间（c1）说明毒发在22:30冲服之后。","门房证词（c13）排除沈慕白。","旧剪报（c12）给出周景澜的动机。"],
  suggestions:["苏小棠玩家开局容易被集火，第一轮讨论可引导大家关注c2。","讨论卡住时，可提示顾怀安玩家回想安神散的包装。","搜证阶段可以调低 BGM 音量。"],
  hostRequirements:["开局前熟读真相与时间线。","不得主动透露线索指向，只能在卡关时给方向性提示。","每轮讨论控制在15到20分钟。","投票前给每位玩家一分钟最终陈述。"],
  filled:[], images:[]
};

/* =========================================================
   工具
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const arr = x => Array.isArray(x) ? x : [];
const str = x => x == null ? "" : (typeof x === "string" ? x : (typeof x === "object" ? JSON.stringify(x) : String(x)));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const paras = t => String(t || "").split(/\n+/).map(s => s.trim()).filter(Boolean).map(s => `<p>${esc(s)}</p>`).join("");
function rngFrom(seed){ let h = 2166136261 >>> 0; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = (h + 0x6D2B79F5) | 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hexRgb(h){ const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = parseInt(m ? m[1] : "000000", 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mixHex(a, b, t){ const A = hexRgb(a), B = hexRgb(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }
function rgba(h, a){ const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
const isHex = h => /^#[0-9a-f]{6}$/i.test(h || "");
const pick = (v, obj, d) => Object.prototype.hasOwnProperty.call(obj, v) ? v : d;

/* =========================================================
   场景画面（Canvas 实时绘制）
   ========================================================= */
const ART = {
  setting:{mansion:"中式宅院",palace:"宫殿",temple:"寺庙",village:"村落",oldtown:"老城街巷",city:"现代都市",school:"校园",space:"未来/太空",castle:"欧式城堡",forest:"森林",mountain:"山野",desert:"荒漠",sea:"海边/航船",interior:"室内"},
  time:{night:"夜",dusk:"黄昏",dawn:"黎明",day:"白天"},
  particles:{rain:"雨",snow:"雪",fog:"雾",fireflies:"萤火",petals:"落花",embers:"火星",stars:"星光",dust:"浮尘",none:"无"},
  light:{lanterns:"灯笼",windows:"窗灯",neon:"霓虹",candles:"烛火",none:"无"}
};
const MUSIC = {
  mood:{mystery:"悬疑",tension:"紧张",sorrow:"哀伤",warm:"温情",eerie:"诡异",epic:"壮阔",playful:"轻快",calm:"平静"},
  instrument:{guzheng:"古筝",piano:"钢琴",strings:"弦乐",musicbox:"八音盒",bells:"钟琴",flute:"笛",synth:"合成器"},
  scale:{minor:"小调",major:"大调",dorian:"多利亚",phrygian:"弗里几亚",harmonic_minor:"和声小调",pentatonic_minor:"五声(羽)",pentatonic_major:"五声(宫)",hirajoshi:"平调子"},
  root:{C:"C","C#":"C#",D:"D","D#":"D#",E:"E",F:"F","F#":"F#",G:"G","G#":"G#",A:"A","A#":"A#",B:"B"},
  ambience:{rain:"雨声",wind:"风声",fire:"炉火",night:"虫鸣",sea:"海浪",clock:"钟摆",none:"无"}
};
const DEFAULT_PAL = { night:["#0d1620","#2a3a46","#070c11","#e3b25e"], dusk:["#2b2140","#d0805a","#1a1420","#ffc07a"], dawn:["#3a3a5a","#d9a08e","#1c1a28","#f7d6c2"], day:["#7fa7c7","#d9e6ea","#33424a","#fff2c8"] };
function sanitizeArt(a){ a = a || {}; const time = pick(a.time, ART.time, "night"); const pal = arr(a.palette).filter(isHex);
  return { setting:pick(a.setting, ART.setting, "mansion"), time, particles:pick(a.particles, ART.particles, "none"), light:pick(a.light, ART.light, "none"), moon:!!a.moon, palette: pal.length >= 4 ? pal.slice(0, 4) : DEFAULT_PAL[time].slice() }; }
function sanitizeMusic(m){ m = m || {};
  return { mood:pick(m.mood, MUSIC.mood, "mystery"), instrument:pick(m.instrument, MUSIC.instrument, "piano"), scale:pick(m.scale, MUSIC.scale, "minor"), root:pick(m.root, MUSIC.root, "D"), tempo:clamp(Math.round(Number(m.tempo) || 70), 50, 130), ambience:pick(m.ambience, MUSIC.ambience, "none"), density:clamp(Number(m.density) || 0.45, 0.15, 1) }; }

const HOME_ART = sanitizeArt({setting:"mountain", time:"night", particles:"fog", light:"lanterns", moon:true, palette:["#070b12","#1c2a36","#04070a","#d9b26a"]});
function glow(ctx, x, y, r, color){ const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
function ridge(ctx, w, h, y, color, rng, amp, rough){
  const p = [rng() * 9, rng() * 9, rng() * 9, rng() * 9];
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w + 4; x += Math.max(2, w / 260)) { const t = x / w; const v = Math.sin(t * 2.7 + p[0]) * 0.45 + Math.sin(t * 6.1 + p[1]) * 0.3 + Math.sin(t * 13.7 + p[2]) * 0.15 * rough + Math.sin(t * 31 + p[3]) * 0.06 * rough; ctx.lineTo(x, y - (v * 0.5 + 0.5) * amp); }
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
}
function roof(ctx, x, y, bw, rh){ const o = bw * 0.14; ctx.beginPath(); ctx.moveTo(x - o, y - rh * 0.3); ctx.quadraticCurveTo(x + bw * 0.1, y - rh * 0.12, x + bw * 0.2, y - rh); ctx.lineTo(x + bw * 0.8, y - rh); ctx.quadraticCurveTo(x + bw * 0.9, y - rh * 0.12, x + bw + o, y - rh * 0.3); ctx.lineTo(x + bw + o * 0.3, y + 2); ctx.lineTo(x - o * 0.3, y + 2); ctx.closePath(); ctx.fill(); }
function branch(ctx, x, y, a, len, d, rng, tips){ const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; ctx.lineWidth = Math.max(1, d * d * 0.9); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + x2) / 2 + (rng() - .5) * len * .35, (y + y2) / 2 + (rng() - .5) * len * .2, x2, y2); ctx.stroke(); if (d <= 1) { tips.push([x2, y2]); return; } const n = 2 + (rng() < .35 ? 1 : 0); for (let i = 0; i < n; i++) branch(ctx, x2, y2, a + (rng() - .5) * 1.2, len * (0.62 + rng() * .18), d - 1, rng, tips); }
function pine(ctx, x, base, hh, ww){ ctx.fillRect(x - ww * 0.06, base - hh * 0.2, ww * 0.12, hh * 0.25); for (let k = 0; k < 4; k++) { const y0 = base - hh * 0.15 - k * hh * 0.22, tw = ww * (1 - k * 0.2); ctx.beginPath(); ctx.moveTo(x - tw / 2, y0); ctx.lineTo(x, y0 - hh * 0.34); ctx.lineTo(x + tw / 2, y0); ctx.closePath(); ctx.fill(); } }
const GEN = {
  eaves(ctx, w, h, base, mid, near, rng, L, art){
    const S = art.setting, sc = S === "palace" ? 1.45 : S === "village" ? 0.8 : S === "oldtown" ? 0.9 : 1;
    let x = -w * 0.04; ctx.fillStyle = mid;
    while (x < w) {
      const bw = w * (0.08 + rng() * 0.1) * sc, wall = h * (0.05 + rng() * 0.06) * sc, top = base - wall, rh = bw * 0.3;
      if (S === "oldtown" && rng() < 0.3) { const th = h * (0.1 + rng() * 0.1); ctx.fillRect(x, base - th, bw * 0.7, h); for (let k = 0; k < 3; k++) if (rng() < .5) L.push({x:x + bw * (0.15 + k * 0.2), y:base - th * (0.3 + rng() * 0.5), t:"window", s:bw * 0.05}); x += bw * 0.7 + w * 0.01; continue; }
      ctx.fillRect(x, top, bw, h - top); roof(ctx, x, top, bw, rh);
      const pag = (S === "temple" && rng() < 0.4) || (S === "palace" && rng() < 0.22);
      if (pag) { let ty = top - rh, tw = bw * 0.78; for (let k = 0; k < 3; k++) { const tx = x + (bw - tw) / 2, seg = tw * 0.22; ctx.fillRect(tx + tw * 0.18, ty - seg, tw * 0.64, seg + 2); roof(ctx, tx, ty - seg, tw, tw * 0.3); ty -= seg + tw * 0.3; tw *= 0.76; } }
      if (rng() < 0.75 && art.light !== "none") L.push({x:x + bw * (0.3 + rng() * 0.4), y:top + wall * 0.5, t:"window", s:bw * 0.07});
      if (art.light === "lanterns" && rng() < 0.85) { L.push({x:x + bw * 0.04, y:top + bw * 0.06, t:"lantern", s:bw * 0.045}); L.push({x:x + bw * 0.96, y:top + bw * 0.06, t:"lantern", s:bw * 0.045}); }
      x += bw + w * (0.012 + rng() * 0.05);
    }
    const wy = base + h * 0.12; ctx.fillStyle = near; ctx.fillRect(0, wy, w, h - wy);
    ctx.beginPath(); ctx.moveTo(-5, wy - h * 0.022); ctx.lineTo(w + 5, wy - h * 0.022); ctx.lineTo(w + 5, wy + 2); ctx.lineTo(-5, wy + 2); ctx.fill();
    ctx.strokeStyle = near; ctx.lineCap = "round"; const tips = []; const left = rng() < 0.5;
    branch(ctx, left ? -w * 0.02 : w * 1.02, h * 0.98, left ? -1.05 : -2.09, h * 0.26, 6, rng, tips);
    if (art.particles === "petals" || S === "mansion") { const pc = mixHex(art.palette[3], "#ffffff", .45); ctx.fillStyle = rgba(pc, art.particles === "petals" ? 0.9 : 0.55); for (const [tx, ty] of tips) if (rng() < .7) { ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.5, h * 0.005), 0, 7); ctx.fill(); } }
  },
  towers(ctx, w, h, base, mid, near, rng, L, art){
    const S = art.setting; let x = -10;
    while (x < w) { const school = S === "school"; const bw = w * (school ? 0.12 + rng() * 0.1 : 0.035 + rng() * 0.06), bh = h * (school ? 0.08 + rng() * 0.06 : 0.12 + rng() * 0.32), top = base - bh;
      ctx.fillStyle = mid; ctx.fillRect(x, top, bw, h - top);
      if (S === "space" && rng() < .45) { ctx.beginPath(); ctx.arc(x + bw / 2, top, bw / 2, Math.PI, 0); ctx.fill(); }
      if (!school && rng() < .3) ctx.fillRect(x + bw * .46, top - bh * .16, Math.max(1, bw * .06), bh * .16);
      if (art.light !== "none") for (let wy = top + bw * .18; wy < base + h * .06; wy += Math.max(6, bw * (school ? .16 : .26))) for (let wx = x + bw * .14; wx < x + bw * .86; wx += Math.max(5, bw * (school ? .1 : .24))) if (rng() < (school ? .3 : .2) && L.length < 420) L.push({x:wx, y:wy, t:"window", s:Math.max(2, bw * (school ? .05 : .08))});
      x += bw + w * (0.004 + rng() * 0.02); }
    if (S === "school") { const cx = w * (0.4 + rng() * 0.2), tw = w * 0.06, th = h * 0.26; ctx.fillStyle = mid; ctx.fillRect(cx, base - th, tw, h); ctx.beginPath(); ctx.moveTo(cx - tw * .1, base - th); ctx.lineTo(cx + tw / 2, base - th - tw * .8); ctx.lineTo(cx + tw * 1.1, base - th); ctx.fill(); L.push({x:cx + tw / 2, y:base - th + tw * .55, t:"clock", s:tw * .32}); }
    if (art.light === "neon") for (let i = 0; i < 6; i++) L.push({x:rng() * w, y:base - h * (0.04 + rng() * 0.18), t:"neon", s:w * (0.03 + rng() * 0.05), c:rng() < .5});
    ctx.fillStyle = near; ctx.fillRect(0, base + h * 0.14, w, h);
    for (let i = 0; i < 5; i++) { const lx = w * (0.1 + i * 0.2 + rng() * 0.05), ly = base + h * 0.14; ctx.fillRect(lx, ly - h * 0.12, Math.max(2, w * .003), h * .12); if (art.light !== "none") L.push({x:lx, y:ly - h * .12, t:"lamp", s:h * .012}); }
  },
  castle(ctx, w, h, base, mid, near, rng, L, art){
    ridge(ctx, w, h, base + h * 0.04, mid, rng, h * 0.08, 1);
    const cx = w * (0.35 + rng() * 0.3); ctx.fillStyle = mid; ctx.fillRect(cx - w * 0.12, base - h * 0.12, w * 0.24, h * 0.3);
    for (let k = -2; k <= 2; k++) { const tw = w * (0.03 + rng() * 0.025), th = h * (0.16 + rng() * 0.18) * (k === 0 ? 1.3 : 1), tx = cx + k * w * 0.065 - tw / 2, top = base - th; ctx.fillRect(tx, top, tw, th + h * 0.2);
      if (rng() < 0.65) { ctx.beginPath(); ctx.moveTo(tx - tw * .15, top); ctx.lineTo(tx + tw / 2, top - th * .55); ctx.lineTo(tx + tw * 1.15, top); ctx.fill(); } else for (let b = 0; b < 4; b++) ctx.fillRect(tx + b * tw / 3.5, top - tw * .2, tw / 7, tw * .22);
      if (art.light !== "none") L.push({x:tx + tw / 2, y:top + th * .35, t:"window", s:tw * .16}); }
    ctx.fillStyle = near; ridge(ctx, w, h, base + h * 0.2, near, rng, h * 0.06, 2);
    for (let i = 0; i < 14; i++) pine(ctx, rng() * w, base + h * 0.22 + rng() * h * .1, h * (0.12 + rng() * .1), w * .035);
  },
  trees(ctx, w, h, base, mid, near, rng, L, art){
    ctx.fillStyle = mid; for (let x = -10; x < w + 10; x += w * (0.015 + rng() * 0.02)) pine(ctx, x, base + h * 0.04, h * (0.12 + rng() * 0.16), w * (0.03 + rng() * 0.02));
    ctx.fillRect(0, base + h * 0.03, w, h); ctx.fillStyle = near; ctx.fillRect(0, base + h * 0.2, w, h);
    for (let i = 0; i < 9; i++) { const side = i % 2 ? rng() * w * 0.25 : w - rng() * w * 0.25; pine(ctx, side, base + h * 0.24, h * (0.3 + rng() * 0.25), w * (0.07 + rng() * 0.04)); }
    if (art.light === "lanterns" || art.light === "candles") L.push({x:w * (0.4 + rng() * .2), y:base + h * .16, t:"lantern", s:h * .012});
  },
  mountain(ctx, w, h, base, mid, near, rng, L, art){
    ridge(ctx, w, h, base + h * 0.02, mid, rng, h * 0.2, 3);
    if (rng() < 0.8) { const px = w * (0.2 + rng() * 0.6), py = base - h * 0.12; ctx.fillStyle = mid; ctx.fillRect(px - w * .012, py - h * .04, w * .024, h * .05); roof(ctx, px - w * .02, py - h * .04, w * .04, w * .016); if (art.light !== "none") L.push({x:px, y:py - h * .02, t:"lantern", s:h * .008}); }
    ridge(ctx, w, h, base + h * 0.2, near, rng, h * 0.12, 2);
    ctx.fillStyle = near; for (let i = 0; i < 8; i++) pine(ctx, rng() * w, base + h * 0.24 + rng() * h * .1, h * (0.1 + rng() * .08), w * .03);
  },
  desert(ctx, w, h, base, mid, near, rng){ ridge(ctx, w, h, base + h * 0.04, mid, rng, h * 0.06, 0); ridge(ctx, w, h, base + h * 0.18, near, rng, h * 0.08, 0); },
  sea(ctx, w, h, base, mid, near, rng, L, art){
    const hy = base - h * 0.02, [, sky2, ground, acc] = art.palette;
    const g = ctx.createLinearGradient(0, hy, 0, h); g.addColorStop(0, mixHex(sky2, ground, .45)); g.addColorStop(1, ground); ctx.fillStyle = g; ctx.fillRect(0, hy, w, h - hy);
    ctx.strokeStyle = rgba(mixHex(acc, "#ffffff", .4), .25); ctx.lineWidth = 1;
    for (let i = 0; i < 120; i++) { const y = hy + Math.pow(rng(), 1.6) * (h - hy), x = rng() * w, l = w * (0.01 + rng() * 0.04) * (1 + (y - hy) / h * 3); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke(); }
    if (rng() < .8) { const sx = w * (0.2 + rng() * 0.5), sy = hy + h * 0.015, sw = w * 0.12; ctx.fillStyle = mid; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + sw, sy); ctx.lineTo(sx + sw * .85, sy + sw * .12); ctx.lineTo(sx + sw * .12, sy + sw * .12); ctx.fill(); for (let m = 0; m < 2; m++) { const mx = sx + sw * (0.35 + m * 0.3); ctx.fillRect(mx, sy - sw * .6, 2, sw * .6); ctx.beginPath(); ctx.moveTo(mx + 2, sy - sw * .55); ctx.lineTo(mx + sw * .2, sy - sw * .1); ctx.lineTo(mx + 2, sy - sw * .08); ctx.fill(); } if (art.light !== "none") L.push({x:sx + sw * .5, y:sy - sw * .05, t:"lantern", s:sw * .03}); }
    ctx.fillStyle = near; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * .82); for (let x = 0; x < w * .3; x += w * .02) ctx.lineTo(x, h * (0.8 + rng() * 0.06) + x / w * h * .2); ctx.lineTo(w * .32, h); ctx.fill();
  },
  interior(ctx, w, h, base, mid, near, rng, L, art){
    const [, sky2, ground] = art.palette;
    GEN.eaves(ctx, w, h, base, mixHex(ground, sky2, .45), mixHex(ground, sky2, .3), rng, [], {...art, light:"none", particles:"none", setting:"mansion"});
    const portrait = h > w, ww = portrait ? w * 0.72 : w * 0.42, wh = h * 0.5, wx = (w - ww) / 2 - (portrait ? 0 : w * 0.08), wy = h * 0.1;
    ctx.fillStyle = mixHex(ground, sky2, 0.1); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(wx, wy, ww, wh); ctx.fill("evenodd");
    ctx.strokeStyle = ground; ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.012); ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.006);
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(wx + ww * i / 4, wy); ctx.lineTo(wx + ww * i / 4, wy + wh); ctx.stroke(); }
    for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(wx, wy + wh * i / 3); ctx.lineTo(wx + ww, wy + wh * i / 3); ctx.stroke(); }
    if (!portrait) { const bx = w * 0.78, bw = w * 0.2; ctx.fillStyle = ground; ctx.fillRect(bx, h * 0.12, bw, h); for (let s = 0; s < 5; s++) { const sy = h * (0.18 + s * 0.13); let x = bx + bw * .05; while (x < bx + bw * .93) { const bkw = bw * (0.03 + rng() * 0.05), bkh = h * (0.06 + rng() * 0.04); ctx.fillStyle = mixHex(ground, art.palette[3], 0.08 + rng() * 0.14); ctx.fillRect(x, sy + h * .1 - bkh, bkw, bkh); x += bkw + 1; } } }
    ctx.fillStyle = ground; ctx.fillRect(0, h * 0.8, w, h * 0.2);
    if (art.light !== "none") { const cx = w * (portrait ? .5 : .36); ctx.fillStyle = mixHex(ground, "#ffffff", .5); ctx.fillRect(cx - w * .006, h * .74, w * .012, h * .06); L.push({x:cx, y:h * .725, t:"candle", s:Math.min(w, h) * .012}); }
  }
};
const SETTING_GEN = { mansion:"eaves", palace:"eaves", temple:"eaves", village:"eaves", oldtown:"eaves", city:"towers", school:"towers", space:"towers", castle:"castle", forest:"trees", mountain:"mountain", desert:"desert", sea:"sea", interior:"interior" };
function paintStatic(ctx, w, h, art, seed){
  const rng = rngFrom(seed + "|" + art.setting + art.time), [sky1, sky2, ground, acc] = art.palette, u = Math.min(w, h), L = [];
  let g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sky1); g.addColorStop(0.72, sky2); g.addColorStop(1, sky2); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (art.time === "night") {
    const n = art.particles === "rain" || art.particles === "fog" ? 50 : 180;
    for (let i = 0; i < n; i++) { ctx.fillStyle = `rgba(255,255,255,${0.15 + rng() * 0.55})`; const s = (rng() * 1.4 + 0.4) * Math.max(1, u / 800); ctx.fillRect(rng() * w, rng() * h * 0.55, s, s); }
    if (art.moon) { const mx = w * (0.62 + rng() * 0.22), my = h * 0.17, mr = u * 0.05; glow(ctx, mx, my, mr * 7, rgba(mixHex(acc, "#ffffff", .7), .16)); ctx.fillStyle = mixHex(acc, "#ffffff", .82); ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill(); }
  } else { const sx = w * (0.25 + rng() * 0.5), sy = art.time === "day" ? h * 0.12 : h * 0.56; glow(ctx, sx, sy, u * 0.95, rgba(acc, art.time === "day" ? .22 : .42)); if (art.time !== "day") { ctx.fillStyle = rgba(mixHex(acc, "#ffffff", .55), .92); ctx.beginPath(); ctx.arc(sx, sy, u * 0.055, 0, 7); ctx.fill(); } }
  const base = h * 0.64, far = mixHex(ground, sky2, 0.62), mid = mixHex(ground, sky2, 0.3);
  if (art.setting !== "interior") ridge(ctx, w, h, base - h * 0.05, far, rng, h * 0.08, 2);
  GEN[SETTING_GEN[art.setting] || "eaves"](ctx, w, h, base, mid, ground, rng, L, art);
  const fg = ctx.createLinearGradient(0, base - h * 0.1, 0, base + h * 0.2); fg.addColorStop(0, rgba(sky2, 0)); fg.addColorStop(0.5, rgba(sky2, art.particles === "fog" ? .45 : .16)); fg.addColorStop(1, rgba(sky2, 0)); ctx.fillStyle = fg; ctx.fillRect(0, base - h * 0.1, w, h * 0.3);
  const warm = mixHex(acc, "#ff5a36", .25);
  for (const l of L) {
    if (l.t === "window") { if (L.length < 80) glow(ctx, l.x, l.y, l.s * 4, rgba(acc, .22)); ctx.fillStyle = rgba(acc, .85); ctx.fillRect(l.x - l.s / 2, l.y - l.s * .7, l.s, l.s * 1.4); }
    else if (l.t === "lantern") { glow(ctx, l.x, l.y, l.s * 9, rgba(warm, .38)); ctx.fillStyle = warm; ctx.beginPath(); ctx.ellipse(l.x, l.y + l.s, l.s * .8, l.s * 1.05, 0, 0, 7); ctx.fill(); }
    else if (l.t === "candle") { glow(ctx, l.x, l.y, l.s * 40, rgba(acc, .32)); ctx.fillStyle = mixHex(acc, "#ffffff", .5); ctx.beginPath(); ctx.ellipse(l.x, l.y, l.s * .45, l.s * 1.1, 0, 0, 7); ctx.fill(); }
    else if (l.t === "lamp") { glow(ctx, l.x, l.y, l.s * 8, rgba(acc, .35)); ctx.fillStyle = mixHex(acc, "#ffffff", .5); ctx.beginPath(); ctx.arc(l.x, l.y, l.s * .6, 0, 7); ctx.fill(); }
    else if (l.t === "clock") { ctx.fillStyle = rgba(acc, .8); ctx.beginPath(); ctx.arc(l.x, l.y, l.s, 0, 7); ctx.fill(); }
    else if (l.t === "neon") { const c = l.c ? "#ff4fa3" : "#3fd6ff"; ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.strokeStyle = c; ctx.lineWidth = Math.max(2, u * .004); ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + l.s, l.y); ctx.stroke(); ctx.restore(); }
  }
  const vg = ctx.createRadialGradient(w / 2, h * 0.45, u * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.8); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.5)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  return L.filter(l => l.t === "lantern" || l.t === "candle").slice(0, 40).map((l, k) => ({...l, k}));
}
const STAGES = new Set();
const REDUCED_Q = matchMedia("(prefers-reduced-motion: reduce)");
class Stage {
  constructor(canvas){ this.c = canvas; this.ctx = canvas.getContext("2d"); this.bg = document.createElement("canvas"); this.parts = []; this.flick = []; this.raf = 0; this.key = ""; this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas); STAGES.add(this); }
  setArt(art, seed){ const key = JSON.stringify(art) + seed; if (key === this.key) return false; this.key = key; this.art = art; this.seed = seed; this.resize(true); return true; }
  resize(force){
    if (!this.art) return; const r = this.c.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (r.width < 2) return; const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (!force && w === this.c.width && h === this.c.height) return;
    this.c.width = this.bg.width = w; this.c.height = this.bg.height = h;
    this.flick = paintStatic(this.bg.getContext("2d"), w, h, this.art, this.seed); this.initParts(); this.last = 0; this.frame(performance.now()); this.loop();
  }
  initParts(){ const w = this.c.width, h = this.c.height, a = w * h; const n = {rain:a / 6500, snow:a / 11000, fog:9, fireflies:30, petals:34, embers:46, stars:36, dust:46}[this.art.particles] || 0; this.parts = []; for (let i = 0; i < Math.min(420, n); i++) this.parts.push({x:Math.random() * w, y:Math.random() * h, v:Math.random(), p:Math.random() * 6.28, s:Math.random()}); }
  loop(){ if (this.raf || this.still || REDUCED_Q.matches) return; const step = t => { this.raf = 0; if (!this.c.isConnected) { this.ro.disconnect(); STAGES.delete(this); return; } if (this.still || document.hidden || this.c.getBoundingClientRect().width < 2) return; this.frame(t); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
  frame(t){
    const ctx = this.ctx, w = this.c.width, h = this.c.height; if (!this.art || w < 3) return;
    ctx.drawImage(this.bg, 0, 0); const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0.016; this.last = t;
    const u = Math.min(w, h) / 700, acc = this.art.palette[3], P = this.parts;
    switch (this.art.particles) {
      case "rain": ctx.strokeStyle = "rgba(205,222,236,.32)"; ctx.lineWidth = Math.max(1, u * 1.1); ctx.beginPath(); for (const q of P) { q.y += (950 + q.v * 500) * u * dt; q.x -= 140 * u * dt; if (q.y > h) { q.y = -30; q.x = Math.random() * w * 1.15; } if (q.x < -10) q.x += w + 20; ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + 6 * u, q.y - 24 * u * (0.6 + q.v)); } ctx.stroke(); break;
      case "snow": ctx.fillStyle = "rgba(255,255,255,.82)"; for (const q of P) { q.y += (28 + q.v * 40) * u * dt; q.x += Math.sin(t / 1100 + q.p) * 22 * u * dt; if (q.y > h) { q.y = -5; q.x = Math.random() * w; } ctx.beginPath(); ctx.arc(q.x, q.y, (1 + q.s * 2.2) * u, 0, 7); ctx.fill(); } break;
      case "fog": for (const q of P) { q.x += (9 + q.v * 14) * u * dt; if (q.x > w * 1.3) q.x = -w * 0.3; glow(ctx, q.x, h * (0.45 + q.s * 0.5), (220 + q.s * 260) * u, "rgba(220,228,232,.075)"); } break;
      case "fireflies": for (const q of P) { q.p += dt * (0.5 + q.v); q.x += Math.cos(q.p * 1.3) * 16 * u * dt; q.y += Math.sin(q.p) * 12 * u * dt; if (q.y < h * .45) q.y = h * .45 + q.s * h * .4; const a = .5 + .5 * Math.sin(t / 600 + q.p * 3); glow(ctx, ((q.x % w) + w) % w, q.y, 10 * u, `rgba(245,240,160,${.55 * a})`); } break;
      case "petals": { ctx.fillStyle = rgba(mixHex(acc, "#ffffff", .5), .85); for (const q of P) { q.y += (24 + q.v * 34) * u * dt; q.x += (14 + Math.sin(t / 900 + q.p) * 24) * u * dt; q.p += dt * (1 + q.v); if (q.y > h) { q.y = -8; q.x = Math.random() * w; } if (q.x > w + 8) q.x = -8; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.p); ctx.scale(1, Math.abs(Math.sin(q.p * .7)) + .25); ctx.beginPath(); ctx.ellipse(0, 0, 4.5 * u, 2.6 * u, 0, 0, 7); ctx.fill(); ctx.restore(); } break; }
      case "embers": for (const q of P) { q.y -= (30 + q.v * 60) * u * dt; q.x += Math.sin(t / 700 + q.p) * 12 * u * dt; if (q.y < h * .15) { q.y = h + 5; q.x = Math.random() * w; } const a = clamp((q.y / h - .15) * 1.3, 0, 1); ctx.fillStyle = `rgba(255,${130 + q.s * 70 | 0},60,${a})`; ctx.beginPath(); ctx.arc(q.x, q.y, (1 + q.s * 1.6) * u, 0, 7); ctx.fill(); } break;
      case "stars": for (const q of P) { const a = .25 + .75 * Math.abs(Math.sin(t / (700 + q.v * 1600) + q.p)); ctx.fillStyle = `rgba(255,255,255,${a})`; const s = (1 + q.s * 1.5) * u; ctx.fillRect(q.x, q.y * 0.55, s, s); } break;
      case "dust": ctx.fillStyle = rgba(mixHex(acc, "#ffffff", .6), .35); for (const q of P) { q.y += Math.sin(t / 2000 + q.p) * 6 * u * dt - 3 * u * dt; q.x += (4 + q.v * 6) * u * dt; if (q.x > w) q.x = 0; if (q.y < 0) q.y = h; ctx.beginPath(); ctx.arc(q.x, q.y, (0.6 + q.s) * u, 0, 7); ctx.fill(); } break;
    }
    for (const l of this.flick) { const a = 0.06 + 0.06 * Math.sin(t / (120 + l.k * 37) + l.k * 7) + 0.03 * Math.sin(t / 53 + l.k); glow(ctx, l.x, l.y, l.s * (l.t === "candle" ? 24 : 7), rgba(acc, Math.max(0, a))); }
  }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) STAGES.forEach(s => s.loop()); });

/* =========================================================
   配乐：Web Audio 实时合成
   ========================================================= */
const NOTE = {C:0,"C#":1,D:2,"D#":3,E:4,F:5,"F#":6,G:7,"G#":8,A:9,"A#":10,B:11};
const SCALES = {minor:[0,2,3,5,7,8,10], major:[0,2,4,5,7,9,11], dorian:[0,2,3,5,7,9,10], phrygian:[0,1,3,5,7,8,10], harmonic_minor:[0,2,3,5,7,8,11], pentatonic_minor:[0,3,5,7,10], pentatonic_major:[0,2,4,7,9], hirajoshi:[0,2,3,7,8]};
const PROG = {mystery:[0,5,3,4], tension:[0,1,0,4], sorrow:[0,3,5,4], warm:[0,4,5,3], eerie:[0,1,4,1], epic:[0,5,6,4], playful:[0,3,4,0], calm:[0,3,0,4]};
const CUTOFF = {mystery:900, tension:750, sorrow:1000, warm:1500, eerie:620, epic:1300, playful:1700, calm:1200};
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
class Music {
  constructor(){ this.c = null; this.bus = null; this.vol = 0.6; this.on = false; this.spec = null; this.timer = 0; this.key = ""; this.lastScene = -1; }
  ensure(){ if (this.c) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    const c = this.c = new AC(); this.master = c.createGain(); this.master.gain.value = this.vol; const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    this.verb = c.createConvolver(); const len = c.sampleRate * 3.2, b = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.verb.buffer = b; const vg = c.createGain(); vg.gain.value = 0.6; this.verb.connect(vg); vg.connect(this.master);
    const nl = c.sampleRate * 2; this.noise = c.createBuffer(1, nl, c.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1; return true; }
  play(spec){ if (!this.ensure()) return false; this.c.resume(); const key = JSON.stringify(spec); this.on = true; if (this.bus && this.key === key) return true;
    this.teardown(1.6); this.spec = spec; this.key = key; const c = this.c, t = c.currentTime, bus = { out:c.createGain(), wet:c.createGain(), stops:[] };
    for (const gg of [bus.out, bus.wet]) { gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(1, t + 2.5); }
    bus.out.connect(this.master); bus.wet.connect(this.verb); this.bus = bus; this.ambience(bus, spec);
    this.next = t + 0.15; this.step = 0; this.deg = 3; this.nextTick = t + 0.3; clearInterval(this.timer); this.timer = setInterval(() => this.schedule(), 90); return true; }
  stop(){ this.on = false; this.teardown(1.2); this.key = ""; this.lastScene = -1; clearInterval(this.timer); }
  teardown(fade){ const b = this.bus; if (!b) return; const t = this.c.currentTime;
    for (const g of [b.out, b.wet]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(0.0001, t + fade); }
    setTimeout(() => { b.stops.forEach(s => { try { s.stop(); } catch {} }); try { b.out.disconnect(); b.wet.disconnect(); } catch {} }, fade * 1000 + 300); this.bus = null; }
  setVolume(v){ this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.c.currentTime, 0.1); }
  schedule(){ if (!this.bus) return; const beat = 60 / this.spec.tempo; while (this.next < this.c.currentTime + 0.4) { this.tick(this.next, this.step, beat); this.next += beat / 2; this.step++; } }
  midi(deg, oct){ const sc = SCALES[this.spec.scale], n = sc.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n; return 12 * (oct + 1 + o) + NOTE[this.spec.root] + sc[i]; }
  voiceOut(g, wet){ g.connect(this.bus.out); const s = this.c.createGain(); s.gain.value = wet; g.connect(s); s.connect(this.bus.wet); }
  osc(type, f, t, end, dest, det){ const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(dest); o.start(t); o.stop(end + 0.1); return o; }
  env(g, t, a, peak, d){ g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tick(t, step, beat){
    const s = this.spec, pos = step % 8, bar = Math.floor(step / 8), prog = PROG[s.mood], cd = prog[bar % prog.length];
    if (pos === 0) { this.pad(t, cd, beat * 4); this.bass(t, cd, beat * 4); }
    if (s.mood === "tension" && pos % 2 === 0) this.pulse(t, cd);
    if ((s.mood === "epic" && (pos === 0 || pos === 4)) || (s.mood === "tension" && pos === 0 && bar % 2 === 0)) this.drum(t);
    let p = s.density * (pos % 2 === 0 ? 0.78 : 0.3); if (s.mood === "calm" || s.mood === "sorrow") p *= 0.75; if (s.mood === "playful") p *= 1.25;
    if (Math.random() < p) { this.deg = clamp(this.deg + [-2,-1,-1,0,1,1,2][Math.random() * 7 | 0], 0, 10); if (pos === 0 && Math.random() < .6) this.deg = cd + [0,2,4][Math.random() * 3 | 0]; this.lead(t, hz(this.midi(this.deg, 4)), beat * (pos % 2 === 0 ? 1 + Math.random() : 0.5)); }
    if (s.mood === "eerie" && Math.random() < 0.05) this.glint(t);
    this.ambEvents(t, beat / 2);
  }
  pad(t, cd, dur){ const s = this.spec, c = this.c, g = c.createGain(), f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = CUTOFF[s.mood]; f.connect(g); this.voiceOut(g, 0.7);
    const att = Math.min(dur * .4, 1.4); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + att); g.gain.setValueAtTime(0.05, t + dur - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.4);
    const type = s.instrument === "strings" || s.instrument === "synth" ? "sawtooth" : "triangle"; const tones = [0, 2, 4]; if (s.mood === "eerie") tones.push(1);
    for (const k of tones) { const fr = hz(this.midi(cd + k, 3)); this.osc(type, fr, t, t + dur + 1.5, f, -6); this.osc(type, fr, t, t + dur + 1.5, f, 6); } }
  bass(t, cd, dur){ const g = this.c.createGain(); this.voiceOut(g, 0.15); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5); this.osc("sine", hz(this.midi(cd, 2)), t, t + dur + 0.6, g); }
  pulse(t, cd){ const g = this.c.createGain(); this.voiceOut(g, 0.2); this.env(g, t, 0.01, 0.09, 0.2); this.osc("triangle", hz(this.midi(cd, 2)) * 2, t, t + 0.3, g); }
  drum(t){ const c = this.c, g = c.createGain(), o = c.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.3); o.connect(g); this.voiceOut(g, 0.3); this.env(g, t, 0.005, 0.5, 0.45); o.start(t); o.stop(t + 0.6); }
  glint(t){ const g = this.c.createGain(); this.voiceOut(g, 1.4); this.env(g, t, 0.01, 0.04, 2.6); this.osc("sine", hz(this.midi(this.deg + 14, 4)), t, t + 2.8, g); }
  lead(t, f, dur){
    const c = this.c, g = c.createGain();
    switch (this.spec.instrument) {
      case "guzheng": { this.voiceOut(g, 0.45); this.env(g, t, 0.004, 0.2, dur + 0.9); const o = this.osc("triangle", f * 1.015, t, t + dur + 1, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.07); const g2 = c.createGain(); g2.gain.value = 0.35; g2.connect(g); this.osc("sine", f * 2, t, t + dur + 1, g2); break; }
      case "piano": { this.voiceOut(g, 0.4); this.env(g, t, 0.004, 0.18, 1.7); this.osc("sine", f, t, t + 1.8, g); const g2 = c.createGain(); g2.gain.value = 0.35; g2.connect(g); this.osc("sine", f * 2, t, t + 1.8, g2); const g3 = c.createGain(); g3.gain.value = 0.12; g3.connect(g); this.osc("sine", f * 3, t, t + 1.8, g3); break; }
      case "musicbox": { this.voiceOut(g, 0.6); this.env(g, t, 0.003, 0.13, 1); this.osc("sine", f * 2, t, t + 1.1, g); const g2 = c.createGain(); g2.gain.value = 0.15; g2.connect(g); this.osc("sine", f * 8, t, t + 0.4, g2); break; }
      case "bells": { this.voiceOut(g, 0.7); this.env(g, t, 0.003, 0.13, 2.6); const car = this.osc("sine", f, t, t + 2.8, g); const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 2, t); mg.gain.exponentialRampToValueAtTime(1, t + 2); m.connect(mg); mg.connect(car.frequency); m.start(t); m.stop(t + 2.8); break; }
      case "flute": { this.voiceOut(g, 0.5); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13, t + 0.09); g.gain.setValueAtTime(0.13, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35); const o = this.osc("sine", f, t, t + dur + 0.4, g); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.value = f * 0.006; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.4); break; }
      case "strings": { const fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 1900; fl.connect(g); this.voiceOut(g, 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.25); g.gain.setValueAtTime(0.07, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.7); this.osc("sawtooth", f, t, t + dur + 0.8, fl, -7); this.osc("sawtooth", f, t, t + dur + 0.8, fl, 7); break; }
      default: { const fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.setValueAtTime(2600, t); fl.frequency.exponentialRampToValueAtTime(500, t + dur); fl.connect(g); this.voiceOut(g, 0.4); this.env(g, t, 0.01, 0.08, dur); this.osc("square", f, t, t + dur + 0.1, fl); }
    }
  }
  ambience(b, s){
    const c = this.c, t = c.currentTime;
    const src = () => { const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; n.start(t, Math.random() * 1.5); b.stops.push(n); return n; };
    const filt = (type, f, q) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; };
    const lfo = (rate, depth, target) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(target); o.start(t); b.stops.push(o); };
    const g = c.createGain(); g.connect(b.out);
    if (s.ambience === "rain") { g.gain.value = 0.065; const n = src(), hp = filt("highpass", 900), lp = filt("lowpass", 7000); n.connect(hp); hp.connect(lp); lp.connect(g); }
    if (s.ambience === "wind") { g.gain.value = 0.07; const n = src(), bp = filt("bandpass", 500, 0.9); n.connect(bp); bp.connect(g); lfo(0.06, 320, bp.frequency); lfo(0.09, 0.04, g.gain); }
    if (s.ambience === "sea") { g.gain.value = 0.08; const n = src(), lp = filt("lowpass", 480); n.connect(lp); lp.connect(g); lfo(0.085, 0.07, g.gain); }
    if (s.ambience === "fire") { g.gain.value = 0.08; const n = src(), lp = filt("lowpass", 280); n.connect(lp); lp.connect(g); }
  }
  burst(t, dur, type, f, q, gain, wet){ const c = this.c, n = c.createBufferSource(); n.buffer = this.noise; const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; const g = c.createGain(); n.connect(x); x.connect(g); this.voiceOut(g, wet || 0.1); this.env(g, t, 0.002, gain, dur); n.start(t, Math.random() * 1.5, dur + 0.05); }
  ambEvents(t, dt){
    const a = this.spec.ambience;
    if (a === "fire" && Math.random() < 0.4) this.burst(t + Math.random() * dt, 0.02, "highpass", 2200, 0, 0.12);
    if (a === "rain" && Math.random() < 0.15) { const g = this.c.createGain(); this.voiceOut(g, 0.3); this.env(g, t, 0.002, 0.02, 0.06); const o = this.osc("sine", 1900, t, t + 0.1, g); o.frequency.exponentialRampToValueAtTime(600, t + 0.06); }
    if (a === "night" && Math.random() < 0.14) { const g = this.c.createGain(); this.voiceOut(g, 0.3); const f = 4100 + Math.random() * 600; for (let k = 0; k < 3; k++) { const tt = t + k * 0.06; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.025, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.045); } this.osc("sine", f, t, t + 0.25, g); }
    if (a === "clock") while (this.nextTick < t + dt) { const tock = Math.round(this.nextTick) % 2; this.burst(this.nextTick, 0.03, "bandpass", tock ? 1900 : 2700, 8, 0.35, 0.25); this.nextTick += 1; }
  }
}
const music = new Music();

