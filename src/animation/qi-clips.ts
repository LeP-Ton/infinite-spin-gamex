import type { Fighter } from '../battle/engine.js'
import type { Point } from '../yoyo/flight.js'

// 每格直接画完整人物。脚底是画面对位点，球心只用于定位冲击特效。
interface Cel {
  sheet:string
  x:number
  y:number
  width:number
  height:number
  foot:number
  floor:number
  scale:number
  ball:Point
}
type Mark = [foot:number, floor:number, ballX:number, ballY:number]
function sheet(name:string,scale:number,rows:number[],columns:number[][],marks:Mark[]):Cel[] {
  return marks.map(([foot,floor,bx,by],i)=>{
    const row=Math.floor(i/4),col=i%4
    const cuts=columns[row],x=cuts[col],y=rows[row]
    return {sheet:name,x,y,width:cuts[col+1]-x,height:rows[row+1]-y,foot,floor,scale,
      ball:{x:(bx-foot)*scale,y:(by-floor)*scale}}
  })
}

const launch=sheet('qi-launch.png',.89,[0,410,835,1254],[
  [0,318,620,920,1254],[0,310,597,909,1254],[0,303,619,932,1254],
],[
  [165,398,254,267],[466,398,548,308],[764,398,846,337],[1076,398,1172,211],
  [157,818,272,488],[467,818,548,464],[766,818,829,432],[1054,818,1174,521],
  [145,1235,246,1076],[436,1234,562,1126],[747,1234,862,1073],[1072,1234,1169,1095],
])
const stance=sheet('qi-stance.png',.85,[0,416,830,1254],[
  [0,330,621,940,1254],[0,304,593,954,1254],[0,320,625,948,1254],
],[
  [174,407,252,286],[478,407,504,203],[783,407,820,197],[1097,407,1154,199],
  [175,820,242,597],[484,819,517,580],[795,819,862,621],[1092,820,1176,758],
  [172,1242,202,1020],[480,1242,456,949],[777,1242,720,927],[1086,1242,1200,1109],
])
const strike=sheet('qi-strike.png',.86,[0,409,844,1254],[
  [0,308,614,909,1254],[0,301,589,903,1254],[0,285,570,908,1254],
],[
  [159,401,218,204],[462,402,557,75],[760,402,825,125],[1068,401,1186,119],
  [152,836,217,502],[452,836,461,430],[744,836,811,678],[1076,836,1164,800],
  [144,1244,43,1132],[417,1265,526,1035],[700,1285,760,913],[1023,1242,1232,1073],
])
// 飞踢的鞋尖和落地帧的后脚横坐标重合，按上下位置分开。
strike[10].height=306

// 起跳前的蓄力、空中收展和落地缓冲。
const flight=sheet('qi-flight.png',.80,[0,409,818,1254],[
  [0,301,625,948,1254],[0,286,595,937,1254],[0,278,583,937,1254],
],[
  [131,394,50,254],[446,394,358,248],[750,395,691,243],[1083,396,1006,199],
  [154,757,191,450],[448,764,493,465],[740,773,787,494],[1050,780,1087,597],
  [132,1227,160,1047],[434,1234,412,1090],[747,1233,895,1058],[1056,1235,1090,1094],
])
const arc=sheet('qi-arc.png',.88,[0,412,832,1254],[
  [0,318,619,924,1254],[0,308,594,911,1254],[0,302,610,927,1254],
],[
  [166,400,241,282],[464,400,540,333],[760,399,850,314],[1073,399,1164,211],
  [155,818,252,492],[458,818,534,471],[759,818,817,441],[1051,818,1164,525],
  [137,1236,232,1039],[441,1236,543,1100],[744,1236,850,1102],[1076,1237,1160,1104],
])
const regularRows=[0,417,835,1254]
const regularCuts=Array(3).fill([0,310,625,943,1254])
const sweep=sheet('qi-sweep.png',.85,regularRows,regularCuts,[
  [169,408,244,289],[482,408,510,220],[795,408,828,190],[1108,408,1132,181],
  [169,826,193,617],[482,826,456,547],[795,826,750,545],[1108,826,1228,531],
  [169,1244,229,967],[482,1244,535,974],[795,1244,862,1048],[1108,1244,1209,1117],
])
const link=sheet('qi-link.png',.85,regularRows,regularCuts,[
  [168,409,205,237],[482,408,542,203],[795,408,839,166],[1109,408,1130,142],
  [168,826,230,493],[482,826,550,515],[795,826,840,566],[1109,826,1191,614],
  [168,1244,126,932],[482,1244,503,964],[795,1244,880,970],[1109,1244,1216,1098],
])

export const qiSheets=[launch,stance,strike,flight,arc,sweep,link].map(row=>row[0].sheet)
export function usesQiClips(fighter:Pick<Fighter,'build'>) {
  return fighter.build.athlete==='qi' && fighter.build.yoyo==='meteor'
}

// 每一段单独分配时间。增加过渡画不改变原有命中点，也不让收招挤掉蓄力。
const ready=launch[0], guard=stance[3], rest=stance[9]
const lift=[ready,arc[11],link[0],sweep[1],sweep[4]]
const load=[...lift,stance[1],link[9],rest,sweep[5],sweep[6],link[8],stance[10]]
const descend=[arc[6],arc[5],link[4],link[5],link[6],link[7],arc[8],launch[8]]
const settle=[arc[9],arc[10],launch[10],arc[11],ready]
const crouch=[ready,arc[0],launch[1],arc[1],arc[2],launch[2]]
const recoverGuard=[sweep[9],strike[2],sweep[8],link[2],sweep[2],guard]
const block=[guard,sweep[2],link[3],sweep[3],stance[2]]
const recoil=[sweep[0],link[0],sweep[1],stance[1],stance[4],stance[5],stance[6]]
function clip(impact:number,before:Cel[],after:Cel[]) {
  return {impact,before,after}
}
const clips:Record<string,ReturnType<typeof clip>>={
  '4-launch':clip(11/14,[
    ...crouch,arc[2],launch[1],arc[11],arc[3],launch[3],link[7],link[6],link[5],
    arc[4],launch[4],arc[5],launch[5],launch[6],...descend,
  ],[launch[9],...settle]),
  '4-catch':clip(8/12,[
    ready,arc[11],link[1],link[7],arc[7],launch[7],link[5],link[4],link[5],link[6],
    link[2],link[3],sweep[3],sweep[8],strike[2],sweep[9],link[10],
  ],[sweep[7],strike[3],...recoverGuard]),
  '4-comet':clip(8/13,[
    ...crouch,arc[1],arc[11],launch[3],link[7],strike[4],strike[5],strike[4],link[7],strike[6],launch[9],
  ],[strike[7],flight[9],flight[11],launch[9],...settle]),
  '4-shield':clip(4/8,[...lift,stance[1],sweep[2],sweep[3]],
    [stance[2],sweep[3],link[3],sweep[2],sweep[8],guard]),
  '4-still':clip(6/9,[...lift,stance[1],link[9],rest,sweep[5],link[9],link[10],sweep[10],link[11],sweep[11],stance[11]],
    [launch[10],arc[10],launch[8],arc[8],arc[11],ready]),
  '4-break':clip(8/12,[
    ...crouch,arc[11],launch[3],link[7],arc[4],launch[5],launch[6],link[4],link[5],sweep[8],sweep[9],
  ],[strike[3],sweep[7],link[10],link[7],arc[8],launch[8],arc[11],ready]),
  'f-qi':clip(12/18,[
    ...crouch,flight[11],flight[0],strike[8],flight[1],flight[2],flight[3],strike[9],
    flight[4],flight[5],flight[6],strike[10],flight[7],flight[8],flight[9],flight[10],
  ],[strike[11],flight[10],flight[11],launch[9],arc[9],arc[10],launch[10],arc[8],link[1],link[2],sweep[2],guard]),
  brace:clip(3/6,[ready,link[0],sweep[1],stance[1],sweep[3]],[stance[2],sweep[3],link[3],sweep[2],guard]),
  relaunch:clip(5/9,[...load,link[8],link[9],link[10],sweep[10]],
    [link[11],sweep[11],stance[11],launch[8],arc[10],arc[9],launch[9],arc[10],launch[10],arc[8],arc[11],ready]),
}

export function qiImpact(move:string) { return clips[move]?.impact }

// 空中没有可固定的鞋底，改用髋部对位。重心沿抛物线平移，保留每格原画的轮廓。
const hips=new Map<Cel,number>([
  [flight[4],627],[flight[5],649],[flight[6],665],[strike[10],1048],[flight[7],656],[flight[8],1073],
])
function airborne(cel:Cel,phase:number) {
  const hip=hips.get(cel)
  if(hip===undefined)return cel
  const t=phase/hips.size
  const height=174-56*t+4*93*t*(1-t)
  const floor=hip+height/cel.scale
  return {...cel,floor,ball:{x:cel.ball.x,y:cel.ball.y+(cel.floor-floor)*cel.scale}}
}

export function qiFrame(move:string|undefined,p:number,hit:number,guarded:boolean,collected:boolean,miss:boolean,result?:'win'|'lose'|'draw') {
  const idle=collected?rest:guarded?guard:ready
  if(result)return result==='win'?strike[5]:result==='lose'?stance[7]:rest
  if(!move){
    if(hit>.05){
      const react=guarded?block:recoil
      return react[Math.round(hit*(react.length-1))]
    }
    return idle
  }
  const action=clips[move]
  if(!action)return
  const {before,after,impact}=action
  if(miss && p>=impact)return p>.91?rest:stance[7]
  if(p>=impact){
    const i=Math.floor((p-impact)/(1-impact)*after.length)
    return after[Math.min(i,after.length-1)]
  }
  // 已收球时直接从肩侧握球起手，跳过从腰间收线的前段。
  const start=collected && move==='relaunch'?before.indexOf(rest):0
  const pos=start+p/impact*(before.length-start)
  const index=Math.min(Math.floor(pos),before.length-1)
  if(index===0)return idle
  if(guarded && !collected && index<3)return index===1?sweep[2]:link[1]
  if(move==='f-qi')return airborne(before[index],pos-before.indexOf(flight[4]))
  return before[index]
}

export function drawQiFrame(ctx:CanvasRenderingContext2D,img:HTMLImageElement,cel:Cel) {
  const {x,y,width,height,foot,floor,scale}=cel
  ctx.drawImage(img,x,y,width,height,(x-foot)*scale,(y-floor)*scale,width*scale,height*scale)
  if(cel===strike[11]){
    // 后鞋跟越过格线，单独取下方的窄条，避免混入左格的飞踢。
    ctx.drawImage(img,888,1150,20,104,(888-foot)*scale,(1150-floor)*scale,20*scale,104*scale)
  }
}
