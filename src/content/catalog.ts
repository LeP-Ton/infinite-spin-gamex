import type { ArenaId, Athlete, Build, MatchRule, Mode, Module, ModuleSlot, Passive, Performance, Strategy, Yoyo } from '../core/model.js'

export const athletes: Athlete[] = [
  {id:'lin',name:'林燃',nickname:'苍焰先锋',style:'1A',color:'#ff884d',bio:'南桥中学悠悠球社的新人。练球总挑最难看的错动作反复来，直到能把失误也变成新起手。',quote:'给我一根绳，我能打开整座赛场。',control:70,technique:73,burst:78,speed:74,stability:67,composure:71,trait:'press',talent:'燎原绳势',talentText:'每次连携提升压制强度。',personality:'attack',signature:'f-lin'},
  {id:'su',name:'苏翎',nickname:'双轮霜律',style:'2A',color:'#60deee',bio:'校园计时员出身，她能听出两只球相差几毫秒的转拍。比赛时习惯给搭档打一声节拍。',quote:'听见了吗？两只球，只有一拍。',control:74,technique:72,burst:63,speed:85,stability:74,composure:72,trait:'rhythm',talent:'双拍同步',talentText:'执行多段招式后额外推进 5% 行动条。',personality:'safe',signature:'f-su'},
  {id:'fang',name:'方弈',nickname:'星矩棋手',style:'3A',color:'#ffd266',bio:'在街角修球铺长大，习惯把两条绳的关系画成格子。等待几拍只为了最漂亮的一次交叉。',quote:'现在，两个支点都对齐了。',control:76,technique:82,burst:83,speed:59,stability:66,composure:74,trait:'focus',talent:'双界校准',talentText:'处在双绳架势或交叉搭绳时提高技巧完成度。',personality:'burst',signature:'f-fang'},
  {id:'qi',name:'祁夏',nickname:'逆落疾火',style:'4A',color:'#ff6872',bio:'从露台抛接练到地区冠军，看起来任性，却记得每一次失手的高度。最擅长把来势接回来。',quote:'尽管出招，我接得住。',control:75,technique:72,burst:77,speed:70,stability:70,composure:86,trait:'catch',talent:'借力回潮',talentText:'反击额外削弱 7 点气势，并多获得 4 点斗志。',personality:'counter',signature:'f-qi'},
  {id:'bai',name:'白屿',nickname:'游弦旅人',style:'5A',color:'#68e8b4',bio:'擅长把地铁扶手的摆动变成配重练习。这次参赛只是为了找到肯跟他换拍的搭档。',quote:'你看着我的手，就看不见那颗配重。',control:82,technique:70,burst:64,speed:79,stability:73,composure:75,trait:'feint',talent:'半拍失衡',talentText:'技巧产生的行动条延迟额外增加 5%。',personality:'adapt',signature:'f-bai'},
  {id:'ye',name:'叶澄',nickname:'长夜弦师',style:'1A',color:'#ad95ff',bio:'联赛录像剪辑师开始下场比赛后，总能把别人放过的空隙变成一条新线路。',quote:'掌声会停。节奏不会。',control:83,technique:78,burst:66,speed:69,stability:81,composure:80,trait:'read',talent:'循迹阅读',talentText:'对手重复使用招式时，提升自身下一次技巧完成度。',personality:'combo',signature:'f-ye'},
]

const ball = (id: string, name: string, style: Yoyo['style'], color: string, index: number, unlock: number,
  spin: number, stability: number, recovery: number, control: number, agility: number, burst: number, text: string): Yoyo => ({
    id,name,style,color,index,unlock,performance:{spin,stability,recovery,control,agility,burst},text,
  })
export const yoyos: Yoyo[] = [
  ball('flare','苍焰轴心','1A','#ff8950',0,0,74,69,60,68,65,82,'高爆发的竞技球。宽口着绳面便于从搭绳进入交叉。'),
  ball('glacier','冰河切线','1A','#64dfea',1,1,91,78,50,78,55,62,'厚实外缘提供更长空转。适合稳定地跑完整个线上组合。'),
  ball('pulse','赤脉双轮','2A','#ff6573',2,2,60,64,92,68,89,73,'轻快双轮，回收与变向利落。更频繁地起手、抢拍。'),
  ball('lumen','光栅双轮','2A','#64dfea',3,0,64,78,85,71,78,64,'双侧配重对称，适合控制同调。'),
  ball('atlas','星矩双核','3A','#ffc765',4,0,80,77,56,76,60,82,'重心居中。双绳均衡且能把高难度动作转化成集中爆发。'),
  ball('gilt','耀金共振','3A','#ffb969',5,3,90,86,46,70,56,92,'比常规双核更吃回收。适合有把握的一次长连段。'),
  ball('meteor','陨红飞轮','4A','#ff6c78',6,0,69,72,83,74,65,79,'宽口离线飞轮，快速回收并在低位保持旋转。'),
  ball('ivory','白瓷流弧','4A','#ffe2a4',7,2,78,85,66,87,57,65,'软缘缓冲抛接，适合连续离线或反手。'),
  ball('current','翠潮配重','5A','#6fe7b7',8,0,68,71,64,80,82,62,'自由配重带内凹防跳槽。擅长迅速变换支点。'),
  ball('jade','流金浮标','5A','#73ebcc',9,4,76,75,62,92,78,72,'黄铜配重与鲍鱼纹球沿，兼顾高速干扰和稳态收线。'),
  ball('violet','紫弦棱镜','1A','#af98ff',10,0,83,87,69,83,61,68,'易于长时间控制着绳面。适合打磨精度。'),
  ball('zenith','子夜极点','1A','#b287fa',11,5,82,83,75,76,71,85,'职业联赛球体，均衡跨度与爆发。'),
]

export const slots: Record<ModuleSlot,string> = { shell:'球体', bearing:'轴承', string:'球绳', weight:'配重', response:'回收系统' }
export const performanceNames: Record<keyof Performance,string> = {
  spin:'空转',stability:'稳定',recovery:'回收',control:'控制',agility:'灵活',burst:'爆发',
}
export const modules: Module[] = [
  {id:'shell-wide',slot:'shell',name:'宽口轻合金',text:'扩大着绳面，牺牲峰值爆发以获得更高稳定和柔韧换线。',boost:{control:10,stability:8,burst:-7},unlock:0},
  {id:'shell-rim',slot:'shell',name:'外圈惯量环',text:'长时间保持转速。轮缘更重，导致回收和抢拍下降。',boost:{spin:13,burst:5,recovery:-11,agility:-9},unlock:2},
  {id:'bearing-ceramic',slot:'bearing',name:'陶瓷凹轴承',text:'提高周期起始转速并减少自然衰减，适合长连段。',boost:{spin:15,stability:5,recovery:-6},unlock:0},
  {id:'bearing-react',slot:'bearing',name:'回弹快轴承',text:'重抛后返还更多行动条，但缩短长连段空间。',boost:{recovery:19,spin:-8},unlock:1},
  {id:'string-soft',slot:'string',name:'软芯编织绳',text:'压低动作失误率，牺牲少量爆发。',boost:{stability:11,control:7,burst:-4},unlock:0},
  {id:'string-slick',slot:'string',name:'高速细束绳',text:'允许更快切换姿态，但会放大技巧波动。',boost:{agility:15,stability:-7},unlock:2},
  {id:'weight-slide',slot:'weight',name:'滑槽微配重',text:'加快变向，降低高难度动作的有效绳耗。',boost:{agility:10,control:6,spin:-5},unlock:0},
  {id:'weight-dense',slot:'weight',name:'密芯配重',text:'增强气势压制力，放慢起手。',boost:{burst:16,agility:-10},unlock:3},
  {id:'response-hard',slot:'response',name:'抓绳硅胶圈',text:'回收更短促，重抛后可提前再次行动。',boost:{recovery:14,stability:3,spin:-6},unlock:0},
  {id:'response-slip',slot:'response',name:'低阻回收贴',text:'压低转速漏损并提升控制，但收绳时需要更久。',boost:{spin:10,control:7,recovery:-10},unlock:3},
]

export const passives: Record<Passive, {name:string; text:string}> = {
  footwork:{name:'轻步',text:'开场行动条增加 9%。'},
  bearing:{name:'留转',text:'每次行动的自然转速衰减减少 2。'},
  tempo:{name:'连拍',text:'完成连携额外积累 4 点斗志。'},
  firm:{name:'稳手',text:'技巧完成度增加 4。'},
  poise:{name:'从容',text:'首回合结束后额外消除 6 点压制，压力对完成度的影响降低 55%。'},
}
export const personalities = {
  attack:'激进型',combo:'技巧型',safe:'稳健型',counter:'反击型',burst:'爆发型',adapt:'适应型',
} as const
export const roster = Object.fromEntries(athletes.map(item => [item.id,item]))
export const equipment = Object.fromEntries(yoyos.map(item => [item.id,item]))
export const moduleById = Object.fromEntries(modules.map(item => [item.id,item]))
export const stockKits: Record<string,Pick<Build,'yoyo'|'passive'|'moves'>> = {
  lin:{yoyo:'flare',passive:'tempo',moves:['1-sleep','1-mount','1-cradle','1-flare']},
  su:{yoyo:'lumen',passive:'bearing',moves:['2-pulse','2-switch','2-gale','2-breath']},
  fang:{yoyo:'atlas',passive:'firm',moves:['3-frame','3-lattice','3-collapse','3-reseat']},
  qi:{yoyo:'meteor',passive:'poise',moves:['4-launch','4-catch','4-comet','4-shield']},
  bai:{yoyo:'current',passive:'footwork',moves:['5-flip','5-halo','5-snare','5-exchange']},
  ye:{yoyo:'violet',passive:'firm',moves:['1-mount','1-cradle','1-eclipse','1-thread']},
}

export const modes: Record<Mode, {name:string; short:string; text:string; arena:ArenaId}> = {
  duel:{name:'单人竞技',short:'1V1',text:'选择出战流派，预设绝技释放时机。',arena:'campus'},
  team:{name:'团体竞技',short:'3V3',text:'安排前中后排，组合攻势、蓄势与防守。',arena:'club'},
  relay:{name:'团体擂台',short:'擂台 3V3',text:'三人依次上台，合理安排流派与出场顺序。',arena:'stadium'},
}
export const arenas = {
  campus:{name:'南桥校园竞技场',short:'校园竞技场'},
  club:{name:'极昼悠悠球俱乐部',short:'城市俱乐部'},
  stadium:{name:'穹顶专业竞技馆',short:'专业体育馆'},
} as const
export const ruleNames: Record<MatchRule, {name:string; text:string}> = {
  standard:{name:'标准赛制',text:'按常规旋转、斗志和气势规则计分。'},
  fresh:{name:'速度组',text:'双方开场行动条提高 22%。'},
  crowd:{name:'观众挑战',text:'出场双方以 20 点斗志开局。'},
  overtime:{name:'高压决赛',text:'双方开场有短暂的竞技压力，重抛可以清除。'},
}

export interface League {
  id:string; name:string; rank:string; arena:ArenaId; mode:Mode; rule:MatchRule;
  opponents:string[][]; credits:number; text:string; unlocks:string
}
export const leagues: League[] = [
  {id:'school',name:'校园挑战赛',rank:'校园挑战',arena:'campus',mode:'team',rule:'standard',opponents:[['ye','bai','fang'],['bai','fang','su']],credits:105,text:'校队新人有 23% 起步行动条加成。赢下两场资格赛即可晋级。',unlocks:'冰河切线、快轴承，开放俱乐部赛区'},
  {id:'club',name:'俱乐部联赛',rank:'俱乐部成员',arena:'club',mode:'duel',rule:'fresh',opponents:[['bai'],['qi']],credits:140,text:'紧凑节奏下，以改装和技巧熟练度争取主动。',unlocks:'方弈、赤脉双轮、白瓷流弧、中阶技巧'},
  {id:'city',name:'城市竞技赛',rank:'城市选手',arena:'club',mode:'team',rule:'standard',opponents:[['fang','lin','qi'],['lin','bai','qi']],credits:185,text:'三人同时上场，分配支援和集中攻势。',unlocks:'白屿、耀金共振、高阶技巧'},
  {id:'regional',name:'区域锦标赛',rank:'区域强手',arena:'stadium',mode:'relay',rule:'crowd',opponents:[['qi','su','fang'],['bai','ye','lin']],credits:220,text:'调整出战顺序，接力打满三席。',unlocks:'叶澄、流金浮标'},
  {id:'pro',name:'职业竞技联赛',rank:'职业球手',arena:'stadium',mode:'team',rule:'crowd',opponents:[['fang','ye','bai'],['lin','qi','su']],credits:260,text:'观众挑战赛里，提前的绝技窗口改变团体节奏。',unlocks:'子夜极点'},
  {id:'crown',name:'冠军挑战赛',rank:'冠军种子',arena:'stadium',mode:'relay',rule:'overtime',opponents:[['su','bai','qi'],['ye','fang','lin']],credits:320,text:'面对开赛压制与三位风格截然不同的对手。',unlocks:'年度冠军记录'},
]

export function defaultStrategy(): Strategy {
  return {risk:50,target:'weak',hold:65,rules:[
    {when:'lowSpin',action:'relaunch',threshold:22,weight:60},
    {when:'combo',action:'combo',threshold:0,weight:30},
  ]}
}
export function stockBuild(id: string, advanced = false): Build {
  const kit = stockKits[id]
  const moves = [...kit.moves]
  if (advanced && id === 'bai') moves[3] = '5-sweep'
  return {athlete:id,yoyo:kit.yoyo,modules:{},moves,passive:kit.passive,training:0,practice:{},strategy:defaultStrategy()}
}
export function performance(build: Build): Performance {
  const result = {...equipment[build.yoyo].performance}
  for (const id of Object.values(build.modules)) {
    const entry = moduleById[id]
    if (!entry) continue
    for (const key of Object.keys(entry.boost) as (keyof Performance)[]) result[key] += entry.boost[key] ?? 0
  }
  return result
}
