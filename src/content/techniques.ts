import type { Technique, Rope, Style } from '../core/model.js'

export const ropeNames: Record<Rope, string> = {
  rest: '已收球', free: '自由空转', mount: '线上搭绳', cross: '交叉搭绳', wrap: '环绕',
  loop: '左右回旋', sync: '同步节奏', dual: '双绳架势', off: '离线', air: '空中抛接',
  weight: '配重在手', orbit: '配重环绕',
}

export const styleGuide: Record<Style, { title: string; text: string; color: string }> = {
  '1A': { title: '单球线上', text: '用搭绳和交叉累积连携，从容调整旋转周期。', color: '#ff884e' },
  '2A': { title: '双球回旋', text: '抢占行动顺序，维持同调并在短间隔内多段压制。', color: '#5ce4f2' },
  '3A': { title: '双球线上', text: '用两条绳建立架势，用高难度连携换爆发。', color: '#ffd374' },
  '4A': { title: '离线抛接', text: '以抛接引出反击。离线时转速衰减更快，失误会直接断转。', color: '#ff6e77' },
  '5A': { title: '自由配重', text: '通过配重换位扰乱对方节奏，并给队友提供切入时机。', color: '#74e7bb' },
}

export const relaunch: Technique = {
  id: 'relaunch', name: '收球重抛', style: 'any', kind: '基础', from: 'any', to: 'free',
  min: 0, cost: 0, difficulty: 0, target: 'self', shape: 'recover',
  effect: {}, text: '收回悠悠球，再次出球，补满有效转速并清除自身压制。高回收配置可返还行动条。',
}
export const brace: Technique = {
  id: 'brace', name: '稳绳防守', style: 'any', kind: '防守', from: 'any', min: 0, cost: 0, difficulty: 0,
  target: 'self', shape: 'guard', effect: { guard: 30, rage: 8 }, text: '维持当前绳位，获得 30% 防守与 8 点斗志。自身压制减轻。',
}

export const commons: Technique[] = [
  { id:'1-sleep',name:'睡眠定轴',style:'1A',kind:'续转',from:['free','wrap'],to:'free',min:7,cost:5,difficulty:2,target:'enemy',shape:'sleeper',effect:{power:13,spin:11,renew:2},text:'将球轴稳定下来，恢复转速，接下来两次空转衰减降低。',tier:1 },
  { id:'1-mount',name:'飞跃搭绳',style:'1A',kind:'基础',from:['free','wrap'],to:'mount',min:10,cost:9,difficulty:4,target:'enemy',shape:'throw',effect:{power:25},text:'将球搭上前绳，建立干净的线上起手。',tier:1 },
  { id:'1-cradle',name:'摇篮回摆',style:'1A',kind:'连携',from:['mount'],to:'cross',min:16,cost:13,difficulty:8,target:'enemy',shape:'triangle',effect:{power:35,focus:2},text:'摆动摇篮后换手交绳，提振随后两次技巧的完成度。',tier:1 },
  { id:'1-flare',name:'三角飞焰',style:'1A',kind:'攻势',from:['cross'],to:'wrap',min:22,cost:18,difficulty:12,target:'enemy',shape:'weave',effect:{power:50,pressure:9},text:'穿越三角绳口，以转轴能量压制对手。',tier:1 },
  { id:'1-eclipse',name:'日蚀环绕',style:'1A',kind:'攻势',from:['wrap','cross'],to:'free',min:32,cost:25,difficulty:17,target:'all',shape:'orbit',effect:{power:39,delay:12},text:'绕过手腕后展开绳圈，压制场上所有对手并推迟行动条。',tier:2 },
  { id:'1-thread',name:'牵星换线',style:'1A',kind:'支援',from:['mount','wrap'],to:'cross',min:15,cost:11,difficulty:9,target:'ally',shape:'triangle',effect:{relay:23,focus:2,spin:11},text:'把绳位节奏交给队友。为目标恢复转速、推进 23% 行动条并提升稳定。',tier:3 },
  { id:'2-pulse',name:'脉冲回旋',style:'2A',kind:'基础',from:['free','sync'],to:'loop',min:9,cost:8,difficulty:4,target:'enemy',shape:'loop',effect:{power:23,hits:2,advance:9},text:'交替绕腕，左右双球连续得分，并提前下次行动。',tier:1 },
  { id:'2-switch',name:'交错点火',style:'2A',kind:'连携',from:['loop'],to:'sync',min:16,cost:13,difficulty:8,target:'enemy',shape:'duet',effect:{power:34,hits:3,advance:11},text:'调齐双球回旋相位，将三段判定压入同一拍。',tier:1 },
  { id:'2-gale',name:'风眼连转',style:'2A',kind:'攻势',from:['sync'],to:'loop',min:22,cost:17,difficulty:10,target:'enemy',shape:'loop',effect:{power:42,hits:4,advance:19},text:'四段快速回旋压制，返还 19% 行动条。',tier:1 },
  { id:'2-breath',name:'双轮换气',style:'2A',kind:'续转',from:['free','loop','sync'],to:'free',min:6,cost:4,difficulty:3,target:'enemy',shape:'sleeper',effect:{power:14,renew:2,spin:13},text:'左右球交替卸力，在维持轻压的同时续转。',tier:1 },
  { id:'2-tide',name:'逆风双摆',style:'2A',kind:'防守',from:['loop','sync'],to:'loop',min:12,cost:10,difficulty:8,target:'self',shape:'duet',effect:{guard:43,retort:17,advance:8},text:'用交替的回摆挡掉下一次攻势，并立刻还击。',tier:2 },
  { id:'2-cheer',name:'同拍号令',style:'2A',kind:'支援',from:['sync'],to:'free',min:20,cost:14,difficulty:11,target:'ally',shape:'loop',effect:{relay:32,focus:2,rage:10},text:'双球同步给队友节拍，显著提前目标行动。',tier:3 },
  { id:'3-frame',name:'凌空双架',style:'3A',kind:'基础',from:['free','sync'],to:'dual',min:11,cost:10,difficulty:6,target:'enemy',shape:'duet',effect:{power:26,hits:2},text:'同时架起两条绳，形成两球互穿需要的支点。',tier:1 },
  { id:'3-lattice',name:'井字交锁',style:'3A',kind:'连携',from:['dual'],to:'cross',min:20,cost:16,difficulty:12,target:'enemy',shape:'weave',effect:{power:37,pressure:11,focus:2},text:'双绳交叉锁定节奏，给对手施压并提振自身技巧。',tier:1 },
  { id:'3-collapse',name:'折叠坠星',style:'3A',kind:'攻势',from:['cross'],to:'sync',min:31,cost:26,difficulty:18,target:'enemy',shape:'duet',effect:{power:68,hits:2},text:'让两球穿过对侧绳口，形成高难度的集中爆发。',tier:1 },
  { id:'3-reseat',name:'平衡换轨',style:'3A',kind:'续转',from:['free','dual','sync'],to:'dual',min:12,cost:9,difficulty:6,target:'enemy',shape:'triangle',effect:{power:11,spin:13,renew:2},text:'调整轴线，同步续转并直接重新架绳。',tier:1 },
  { id:'3-impact',name:'双极星阵',style:'3A',kind:'攻势',from:['cross','sync'],to:'free',min:36,cost:32,difficulty:23,target:'all',shape:'weave',effect:{power:50,hits:2,punish:12},text:'展开双球轨道，额外压过处在防守中的对手。',tier:2 },
  { id:'3-ribbon',name:'裁云交错',style:'3A',kind:'干扰',from:['dual','sync'],to:'cross',min:23,cost:15,difficulty:14,target:'enemy',shape:'duet',effect:{power:27,delay:24,spinDrain:14},text:'打断对手节拍，同时削减其转速和行动条。',tier:3 },
  { id:'4-launch',name:'脱绳掠影',style:'4A',kind:'基础',from:['free','air'],to:'off',min:11,cost:10,difficulty:7,target:'enemy',shape:'toss',effect:{power:29},text:'让球轴离开绳面，建立离线周期。',tier:1 },
  { id:'4-catch',name:'折返抛接',style:'4A',kind:'连携',from:['off'],to:'air',min:18,cost:13,difficulty:10,target:'enemy',shape:'toss',effect:{power:37,guard:24,retort:12},text:'抛接后留在防御位。受到下一次压制时反击。',tier:1 },
  { id:'4-comet',name:'回天坠落',style:'4A',kind:'攻势',from:['air','off'],to:'free',min:25,cost:21,difficulty:16,target:'enemy',shape:'toss',effect:{power:55,punish:14},text:'接住落球，把陈旧绳势尽数打回去。对防守目标有额外压力。',tier:1 },
  { id:'4-shield',name:'借浪反手',style:'4A',kind:'防守',from:['free','air','off'],to:'free',min:10,cost:8,difficulty:5,target:'self',shape:'guard',effect:{guard:53,retort:22,rage:8},text:'降低下一次气势损失，成功格挡可返还压制并积蓄斗志。',tier:1 },
  { id:'4-still',name:'回绳留转',style:'4A',kind:'续转',from:['air','off','free'],to:'free',min:7,cost:6,difficulty:4,target:'enemy',shape:'recover',effect:{power:13,spin:13,renew:2},text:'提前接回球轴，缓解离线衰减。',tier:2 },
  { id:'4-break',name:'弧落穿场',style:'4A',kind:'攻势',from:['air'],to:'off',min:32,cost:25,difficulty:21,target:'all',shape:'toss',effect:{power:43,pressure:14},text:'高抛贯穿队列。转速充足时可以保留离线球路。',tier:3 },
  { id:'5-flip',name:'斜抛配重',style:'5A',kind:'基础',from:['free','cross'],to:'weight',min:10,cost:9,difficulty:5,target:'enemy',shape:'orbit',effect:{power:22,delay:10},text:'给配重换位，摸清对方行动节拍。',tier:1 },
  { id:'5-halo',name:'回钩绕月',style:'5A',kind:'连携',from:['weight'],to:'orbit',min:15,cost:12,difficulty:8,target:'enemy',shape:'orbit',effect:{power:30,delay:16,spinDrain:8},text:'配重绕过手侧，压低对手转速并推迟行动。',tier:1 },
  { id:'5-snare',name:'缚弦截拍',style:'5A',kind:'干扰',from:['orbit'],to:'cross',min:23,cost:19,difficulty:13,target:'enemy',shape:'weave',effect:{power:39,delay:24,pressure:14},text:'切开对手的节拍并制造持续两次行动的心理压制。',tier:1 },
  { id:'5-exchange',name:'交换支点',style:'5A',kind:'支援',from:['free','cross','weight'],to:'free',min:8,cost:6,difficulty:5,target:'ally',shape:'triangle',effect:{spin:14,relay:21,focus:2},text:'将配重拉回。调整友方的旋转与行动节拍。',tier:1 },
  { id:'5-sweep',name:'矢量回游',style:'5A',kind:'攻势',from:['cross','orbit'],to:'weight',min:28,cost:20,difficulty:17,target:'all',shape:'orbit',effect:{power:38,spinDrain:14},text:'利用自由配重横扫赛区，降低场上对手的有效转速。',tier:2 },
  { id:'5-slick',name:'偷走一拍',style:'5A',kind:'干扰',from:['weight','cross'],to:'orbit',min:20,cost:14,difficulty:12,target:'enemy',shape:'weave',effect:{power:26,delay:30,advance:18},text:'用换位制造一个动作差。延迟对手并提前自己的下一次行动。',tier:3 },
]

export const signatures: Technique[] = [
  { id:'f-lin',name:'燃弦·苍焰三角',style:'1A',kind:'绝技',from:['mount','cross','wrap'],to:'free',min:17,cost:17,difficulty:8,target:'enemy',shape:'finale',effect:{power:93,pressure:13},text:'高转速唤起沿球绳展开的苍焰。消耗 60 斗志。',signature:true },
  { id:'f-su',name:'霜律·双轮极光',style:'2A',kind:'绝技',from:['loop','sync'],to:'loop',min:16,cost:16,difficulty:8,target:'all',shape:'finale',effect:{power:67,hits:5,advance:20},text:'双球以同相节拍画出极光。消耗 60 斗志。',signature:true },
  { id:'f-fang',name:'星矩·双界坍缩',style:'3A',kind:'绝技',from:['dual','cross','sync'],to:'free',min:22,cost:22,difficulty:11,target:'enemy',shape:'finale',effect:{power:107,hits:2,punish:15},text:'双球合在同一个瞬间穿越星阵。消耗 60 斗志。',signature:true },
  { id:'f-qi',name:'流火·逆落陨轮',style:'4A',kind:'绝技',from:['off','air'],to:'free',min:18,cost:18,difficulty:9,target:'enemy',shape:'finale',effect:{power:87,retort:19,guard:42,punish:13},text:'离线陨轮回收时形成反击圈。消耗 60 斗志。',signature:true },
  { id:'f-bai',name:'折光·失重回廊',style:'5A',kind:'绝技',from:['weight','orbit','cross'],to:'weight',min:17,cost:17,difficulty:8,target:'all',shape:'finale',effect:{power:61,delay:27,spinDrain:12},text:'配重折线封住整片赛区。消耗 60 斗志。',signature:true },
  { id:'f-ye',name:'长夜·紫弦极点',style:'1A',kind:'绝技',from:['mount','cross','wrap'],to:'free',min:17,cost:17,difficulty:7,target:'enemy',shape:'finale',effect:{power:82,spinDrain:24,delay:26},text:'绳矩在最窄的瞬间闭合，截断对手的转速。消耗 60 斗志。',signature:true },
]
export const techniques = Object.fromEntries([...commons, ...signatures, relaunch, brace].map(move => [move.id, move]))
