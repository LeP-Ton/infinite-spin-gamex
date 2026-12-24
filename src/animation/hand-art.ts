import type { Style } from '../core/model.js'
import type { Weight } from './footwork.js'

// 整手矢量原画。每幅图以腕心为原点，手朝右，掌面朝向已画入轮廓。
// 轮廓、暗部和折线作为一整张图使用，所有姿势共享绳环、握球中心。
interface Cel {
  silhouette:string
  shadow:string
  folds:string
  glint:string
  hook:[number,number]
}
export const handCels = {
  // 手背朝外，末三指自然并拢，腕部甩动时保留弧度。
  loose:{
    silhouette:'M-7 -8 Q2 -8 12 -11 Q18 -13 27 -11 L41 -8 Q44 -7 47 -3 L52 4 Q54 8 50 8 Q48 8 44 4 L40 1 L43 9 Q44 12 41 13 Q40 17 36 17 Q34 21 30 19 L23 15 Q14 13 9 10 Q5 8 -7 8Z',
    shadow:'M-5 4 Q9 3 16 9 L30 12 L29 9 L35 12 L33 5 L40 9 L38 0 L32 -4 L40 -2 L46 3 L54 7 L52 21 L-5 24Z',
    folds:'M26 -4 L36 -2 Q39 -1 40 1 M41 13 Q37 12 35 8 L31 4 M36 17 L29 12 L26 8 M16 3 L21 2',
    glint:'M7 -7 L18 -10 L32 -8 L22 -7 L17 -6Z M39 -6 L43 -5 L49 3 L43 -3Z',
    hook:[49,5],
  },
  // 侧手收紧。外轮廓是一条弧线，指节只保留短折线。
  turn:{
    silhouette:'M-7 -8 Q3 -8 11 -11 Q16 -13 25 -12 L38 -9 Q41 -8 43 -4 L47 3 Q48 6 44 8 L41 9 Q41 13 37 14 Q36 17 31 17 L22 14 Q19 17 14 14 L7 10 L-7 8Z',
    shadow:'M-6 4 L13 7 L22 11 Q20 6 26 5 L35 8 L31 1 Q40 4 43 5 L45 0 L51 0 L48 19 L-7 20Z',
    folds:'M22 14 L21 10 M37 14 L32 12 L29 9 M41 9 L36 6 L34 2 M25 -5 L36 -3 L38 0',
    glint:'M7 -7 L18 -10 L30 -9 L19 -7Z M36 -7 L40 -6 L44 1Z',
    hook:[44,4],
  },
  // 食指引线，指腹与其余指组之间留出一个清楚的缺口。
  guide:{
    silhouette:'M-7 -8 Q2 -8 13 -11 Q20 -12 30 -10 L42 -9 L55 -8 Q60 -7 57 -4 Q56 -2 51 -2 L37 -2 L33 -1 L43 3 Q45 4 46 7 L47 12 Q46 15 43 14 L39 9 Q41 15 38 16 Q36 17 33 15 Q32 19 29 18 L21 14 L12 11 Q7 8 -7 8Z',
    shadow:'M-6 4 L9 5 L17 9 L29 12 L28 8 L35 11 L33 5 L39 7 L48 13 L48 21 L-6 20Z M27 -5 L51 -4 L59 -6 L60 1 L34 0Z',
    folds:'M25 -4 L33 -1 M39 9 L33 5 L27 4 M33 15 L30 11 L25 9 M12 0 L18 -2',
    glint:'M7 -7 L18 -10 L43 -7 L22 -7Z M36 2 L42 4 L44 8Z',
    hook:[54,-5],
  },
  // 放球，末三指仍有遮挡，避免每根手指都与相邻指平行分开。
  cast:{
    silhouette:'M-7 -8 Q3 -8 13 -11 Q20 -13 30 -10 L44 -8 L56 -4 Q60 -2 56 1 Q53 2 47 0 L39 -1 L45 3 L54 10 Q57 14 52 14 L44 10 L46 14 Q47 18 43 17 L37 14 Q38 18 34 18 L25 14 Q14 13 8 9 L-7 8Z',
    shadow:'M-7 4 L9 5 Q19 10 24 9 L35 14 L32 8 L42 12 L38 6 L53 13 L60 9 L60 21 L-7 21Z M25 -6 L45 -3 L60 0 L59 4 L39 0Z',
    folds:'M27 -4 L39 -1 M44 10 L35 5 L28 3 M37 14 L30 9 L24 8',
    glint:'M8 -7 L18 -10 L41 -7 L17 -6Z M33 0 L43 3 L48 7Z',
    hook:[54,-2],
  },
  // 掌心向上，拇指与掌根连成一个体块，最远两指从掌后露出。
  palm:{
    silhouette:'M-7 -8 L4 -8 L14 -15 L23 -22 Q27 -24 27 -20 Q27 -16 21 -11 L20 -8 Q25 -5 31 -6 L41 -9 L51 -13 Q56 -15 55 -10 L53 -8 Q61 -10 59 -6 L54 -2 Q59 -2 55 1 L42 8 Q34 12 25 12 L9 9 L-7 8Z',
    shadow:'M-8 3 Q7 3 17 7 Q24 10 37 5 L59 -4 L59 10 L36 17 L-6 14Z M7 -5 L16 -10 L23 -9 L29 -4 L20 -5Z M25 4 L31 -4 L57 -12 L56 -8Z',
    folds:'M53 -8 L42 -3 L36 -2 M54 -2 L42 3 M8 -4 Q15 -9 23 -3 M25 4 Q29 -1 37 -2',
    glint:'M5 -6 L22 -20 L19 -15 L11 -8Z M7 1 Q15 -2 20 5Z M30 4 L46 -3 L38 2Z',
    hook:[53,-5],
  },
  lift:{
    silhouette:'M-7 -8 L6 -8 Q10 -15 21 -19 Q26 -20 24 -16 L18 -10 Q23 -5 32 -5 L43 -8 L52 -10 Q56 -11 55 -7 Q61 -7 58 -3 L50 1 Q55 2 50 5 L36 11 Q31 14 21 13 L7 9 L-7 8Z',
    shadow:'M-8 4 Q3 3 16 7 Q24 11 42 4 L59 -1 L52 13 L31 17 L-8 15Z M9 -5 L15 -11 L24 -7 L30 -4 L20 -5Z M27 2 L33 -4 L56 -9 L53 -5Z',
    folds:'M55 -7 L40 -2 L34 -2 M50 1 L39 5 M8 -4 Q16 -10 23 -3 M26 4 Q29 -2 35 -2',
    glint:'M7 -7 L14 -15 L21 -17 L14 -12Z M9 1 Q15 -1 20 5Z M32 4 L43 -2 L40 1Z',
    hook:[53,-5],
  },
  pinch:{
    silhouette:'M-7 -8 Q4 -7 10 -12 Q19 -20 30 -15 L40 -10 Q44 -6 40 -5 L29 -9 Q24 -8 27 -3 L37 1 L49 -3 Q53 -3 51 1 L40 8 Q34 13 23 13 L6 9 L-7 8Z',
    shadow:'M-6 3 Q22 11 32 7 L51 0 L52 14 L-6 14Z M12 -8 Q28 -14 40 -6 L22 1Z',
    folds:'M10 -6 Q19 -10 25 -4 M35 6 L43 3 M26 3 L31 1',
    glint:'M10 -10 Q20 -18 29 -14 L20 -13Z M9 0 L19 4 L13 4Z',
    hook:[49,0],
  },
  // 合握前一拍先打开虎口。收球和放球经过同一幅过渡原画。
  receive:{
    silhouette:'M-7 -8 Q3 -8 12 -13 L27 -16 Q31 -17 36 -15 L50 -10 Q54 -8 50 -6 Q48 -5 44 -6 L34 -8 L44 -3 Q47 0 43 1 L28 -3 Q19 -3 16 6 L22 15 L32 23 Q34 27 29 27 Q23 26 18 22 L9 14 Q3 9 -7 8Z',
    shadow:'M-8 3 L7 5 L18 18 L31 26 L30 30 L-8 13Z M20 -6 L29 -11 L47 -6 L49 3 L17 4Z',
    folds:'M34 -8 L27 -10 L22 -9 M15 -1 L22 -5 M12 8 L18 14',
    glint:'M12 -11 L27 -14 L36 -13 L24 -12Z M21 18 L29 23 L25 22Z',
    hook:[48,-8],
  },
  // 握球原画同时用作后层和前层。虎口为负形，球盖中心始终留空。
  carry:{
    silhouette:'M-7 -8 Q3 -8 11 -12 L23 -16 Q29 -18 36 -15 L45 -10 Q49 -7 45 -5 L39 -6 L43 -3 Q45 1 41 1 L32 -3 L25 -3 Q19 0 19 6 Q19 13 27 17 L34 18 Q38 20 34 23 Q29 26 22 23 L10 14 Q5 9 -7 8Z',
    shadow:'M-7 3 L7 4 Q12 9 18 10 L24 18 Q29 22 38 20 L37 28 L19 26 L-7 13Z M18 -6 L30 -10 L47 -6 L46 4 L22 2Z',
    folds:'M39 -6 L31 -10 L25 -10 M16 -2 L21 -5 M14 10 L20 14',
    glint:'M10 -10 L25 -15 L32 -14 L17 -10Z M23 17 L32 19 L27 20Z',
    hook:[44,-8],
  },
} satisfies Record<string,Cel>

export type Gesture = keyof typeof handCels
export function gesture(style:Style,rear:boolean,w:Weight):Gesture {
  const hold=rear?w.farHold:w.hold
  if(hold>.74)return 'carry'
  if(hold>.10)return 'receive'
  if(rear && w.pinch>.52)return 'pinch'
  if(style==='2A'){
    const roll=rear?-w.roll:w.roll
    return roll>.50?'turn':roll<-.50?'cast':'loose'
  }
  if(rear)return w.hook>.48?'palm':'lift'
  if(w.hook>.45)return 'guide'
  return w.grip<.12?'cast':'loose'
}

type Ctx=CanvasRenderingContext2D
const paths=new Map<string,Path2D>()
function shape(d:string) {
  let path=paths.get(d)
  if(!path){path=new Path2D(d);paths.set(d,path)}
  return path
}

// 握球与交接用的整手姿势沿用各角色的肤色、护腕及手套配色。
type Colors=[ink:string,skin:string,shadow:string,cuff:string,dark:string,light:string,edge:string]
const colors:Record<string,Colors>={
  su:['#43263e','#ffe6d8','#e59b95','#444263','#27243d','#938db6','#19182d'],
  qi:['#561b31','#ffdaae','#e88869','#bd143c','#870e33','#ff5767','#520c28'],
  lin:['#572435','#ffce98','#e78550','#f99915','#ab3811','#ffde77','#51182a'],
  fang:['#582539','#ffd6a9','#d9875d','#fcf7ef','#bcabb2','#ffffff','#392a38'],
  bai:['#542334','#ffd7b7','#dc886e','#28534b','#132f32','#709689','#132537'],
  ye:['#542139','#ffe1c7','#e49f86','#743456','#422140','#d38fb3','#462341'],
}
export function drawCel(ctx:Ctx,id:string,pose:Gesture,rear:boolean) {
  // 无画布的规则测试只读取挂点。
  if(typeof Path2D==='undefined')return
  const art=handCels[pose],su=id==='su'
  const [ink,skin,shadow,base,dark,light,outline]=colors[id]
  const fill=(d:string,color:string)=>{ctx.fillStyle=color;ctx.fill(shape(d))}
  const stroke=(d:string,color:string,width:number)=>{
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(shape(d))
  }
  ctx.lineJoin='round';ctx.lineCap='round'
  fill(art.silhouette,skin)
  ctx.save()
  ctx.clip(shape(art.silhouette))
  fill(art.shadow,shadow)
  fill(art.glint,'#fff6db')
  stroke(art.folds,'#ae5553',.9)
  if(id==='lin'||id==='fang'){
    const glove='M-12 -19 L24 -19 Q29 -12 24 -6 Q18 -1 19 5 L24 17 L-12 17Z'
    fill(glove,base)
    fill('M-9 1 Q9 6 18 2 L24 12 L21 17 L-10 12Z',dark)
    stroke(glove,outline,1)
    if(id==='fang'){
      stroke('M6 -11 Q0 -6 4 11 M12 -13 Q6 -3 10 12 M18 -15 Q12 -5 16 4',dark,1.4)
    }else{
      fill('M3 -7 L14 -10 L20 -8 L12 -6Z',light)
      stroke('M8 -4 L15 -6 L19 -3 L15 0 L6 2Z',dark,1.4)
    }
  }else if(su){
    const edge='M-12 -19 L24 -19 Q28 -11 25 -6 Q29 -1 25 4 L23 9 L19 17 L-12 17Z'
    fill(edge,'#504c75')
    fill('M-10 -3 L7 0 L21 -2 L26 -7 L25 2 L14 7 L24 5 L23 15 L-8 13Z','#292840')
    fill('M0 -10 L20 -14 L25 -9 L11 -9Z','#908bb8')
    stroke(edge,'#24172e',1)
    if(!rear){
      const plate='M4 -6 Q11 -9 18 -8 L22 -5 L19 -1 L7 0Z'
      fill(plate,'#aba5ca')
      fill('M6 -6 L17 -7 L11 -5Z','#eae5f7')
      stroke(plate,'#28203b',1)
    }else stroke('M5 -4 Q12 -8 20 -2 M8 6 L19 3','#9189b6',.9)
  }
  ctx.restore()
  stroke(art.silhouette,ink,1.15)
  drawCuff(ctx,id)
  if(pose==='loose'||pose==='turn'||pose==='guide'||pose==='cast'){
    stroke('M30 -3 Q32 0 30 3','#823635',2.7)
    stroke('M30 -3 Q32 0 30 3','#ffe49c',1.2)
  }
}

// 护腕覆盖前臂和手掌的接缝，翻腕时保持完整的远近轮廓。
export function drawCuff(ctx:Ctx,id:string){
  if(typeof Path2D==='undefined')return
  const [,,,base,dark,light,outline]=colors[id]
  const fill=(d:string,color:string)=>{ctx.fillStyle=color;ctx.fill(shape(d))}
  const cuff='M-9 -11 Q-3 -12 4 -10 Q1 -2 4 10 L-9 11 Q-13 0 -9 -11Z'
  fill(cuff,base)
  fill('M-10 2 Q-4 4 2 3 L4 10 L-9 11Z',dark)
  fill('M-9 -9 L2 -9 L1 -6 L-8 -7Z',light)
  ctx.lineWidth=1.15
  ctx.strokeStyle=outline
  ctx.stroke(shape(cuff))
}
