export interface EquipmentItem {
  id: string
  name: string
  en: string
  category: '自由重量' | '固定器械' | '有氧器械' | '小工具'
  difficulty: '入门' | '进阶' | '高阶'
  muscles: string[]
  summary: string
  steps: string[]
  cautions: string[]
  mistakes: string[]
  recommended: string
  alternatives: string
  keywords: string[]
}

export interface ExerciseItem {
  id: string
  name: string
  en: string
  equipmentId: string
  equipmentName: string
  section: '热身' | '主训练' | '放松'
  tempo: string
  targetMuscles: string[]
  cues: string[]
  caution: string
}

export const equipmentCatalog: EquipmentItem[] = [
  {
    id: 'dumbbell', name: '哑铃', en: 'DUMBBELL', category: '自由重量', difficulty: '入门',
    muscles: ['胸', '背', '肩', '手臂', '臀腿'], summary: '适合全身力量训练的入门器械。',
    steps: ['选择能稳定控制的重量', '保持核心收紧和手腕中立', '缓慢完成离心阶段'],
    cautions: ['肩关节不适时减少过顶动作', '不要借助惯性甩铃'],
    mistakes: ['弓背硬拉', '手腕过度后折'], recommended: '每个动作 3–4 组，每组 8–15 次',
    alternatives: '弹力带、壶铃、徒手训练', keywords: ['哑铃', 'dumbbell', '力量'],
  },
  {
    id: 'kettlebell', name: '壶铃', en: 'KETTLEBELL', category: '自由重量', difficulty: '进阶',
    muscles: ['臀腿', '核心', '背部', '心肺'], summary: '适合壶铃摆动、高脚杯深蹲等髋主导训练。',
    steps: ['双手握铃贴胸', '屈髋屈膝保持背部中立', '腿部发力站起'],
    cautions: ['腰椎不适时降低重量', '摆动时保持周围空间空旷'],
    mistakes: ['用手臂甩铃', '顶端塌腰'], recommended: '摆动 4 组 × 15 次',
    alternatives: '哑铃、徒手臀桥', keywords: ['壶铃', 'kettlebell', '摆动'],
  },
  {
    id: 'barbell', name: '杠铃', en: 'BARBELL', category: '自由重量', difficulty: '进阶',
    muscles: ['臀腿', '胸', '背', '肩'], summary: '用于深蹲、硬拉、卧推等复合力量动作。',
    steps: ['确认杠铃片锁紧', '保持杠铃贴近身体', '动作过程中维持核心稳定'],
    cautions: ['大重量必须使用保护架', '腰部有伤史时避免传统硬拉'],
    mistakes: ['两侧杠铃片重量不一致', '弓背借力'], recommended: '复合动作 3–5 组，每组 5–10 次',
    alternatives: '哑铃、史密斯机', keywords: ['杠铃', 'barbell', '深蹲', '硬拉'],
  },
  {
    id: 'bench', name: '训练凳', en: 'BENCH', category: '自由重量', difficulty: '入门',
    muscles: ['胸', '肩', '臀腿'], summary: '用于卧推、分腿蹲、臀推等训练。',
    steps: ['确认凳面卡扣锁定', '双脚踩稳', '控制动作速度'],
    cautions: ['大重量卧推请找人保护', '不要站在不稳的凳面上'],
    mistakes: ['肩胛骨松散', '脚离地'], recommended: '每个动作 3 组，每组 8–12 次',
    alternatives: '地面卧推、哑铃', keywords: ['训练凳', 'bench', '卧推'],
  },
  {
    id: 'treadmill', name: '跑步机', en: 'TREADMILL', category: '有氧器械', difficulty: '入门',
    muscles: ['心肺', '臀腿', '小腿'], summary: '适合坡度快走和低冲击有氧。',
    steps: ['启动前站在跑带两侧', '逐步加速和增加坡度', '结束前缓慢降速'],
    cautions: ['夹好安全绳', '出现头晕立即停止'],
    mistakes: ['启动速度过快', '全程扶扶手'], recommended: '坡度 8–10%，速度 4.5–5.5 km/h',
    alternatives: '椭圆机、户外快走', keywords: ['跑步机', 'treadmill', '有氧'],
  },
  {
    id: 'yoga-mat', name: '瑜伽垫', en: 'YOGA MAT', category: '小工具', difficulty: '入门',
    muscles: ['核心', '全身'], summary: '用于核心训练、拉伸和地面动作。',
    steps: ['将垫子铺平', '保持自然呼吸', '控制动作幅度'],
    cautions: ['选择防滑垫', '手腕或腰部疼痛时减小幅度'],
    mistakes: ['垫子滑动', '平板支撑塌腰'], recommended: '核心训练 3 组，每组 30–45 秒',
    alternatives: '防滑地毯', keywords: ['瑜伽垫', 'yoga mat', '核心'],
  },
  {
    id: 'resistance-band', name: '弹力带', en: 'RESISTANCE BAND', category: '小工具', difficulty: '入门',
    muscles: ['全身', '肩袖', '臀部'], summary: '便携阻力器械，适合居家训练和热身。',
    steps: ['检查弹力带是否老化', '固定点必须牢固', '缓慢控制回程'],
    cautions: ['避免勒住关节', '出现裂纹立即更换'],
    mistakes: ['固定点滑动', '阻力过大'], recommended: '每个动作 2–3 组，每组 12–20 次',
    alternatives: '哑铃、徒手训练', keywords: ['弹力带', 'resistance band', '居家'],
  },
]

export const exerciseCatalog: ExerciseItem[] = [
  { id: 'joint-warmup', name: '动态关节热身', en: 'DYNAMIC WARM-UP', equipmentId: 'yoga-mat', equipmentName: '瑜伽垫', section: '热身', tempo: '流畅', targetMuscles: ['全身', '髋', '肩'], cues: ['肩绕环 10 次', '髋绕环 10 次/侧', '原地高抬腿 30 秒'], caution: '幅度由小到大，出现刺痛立即停止。' },
  { id: 'goblet-squat', name: '高脚杯深蹲', en: 'GOBLET SQUAT', equipmentId: 'kettlebell', equipmentName: '壶铃', section: '主训练', tempo: '3-1-1', targetMuscles: ['股四头肌', '臀大肌', '核心'], cues: ['双手托铃贴胸', '膝盖对齐脚尖', '臀部向后下方坐'], caution: '膝盖不适时减小下蹲深度。' },
  { id: 'romanian-deadlift', name: '罗马尼亚硬拉', en: 'ROMANIAN DEADLIFT', equipmentId: 'barbell', equipmentName: '杠铃', section: '主训练', tempo: '3-1-1', targetMuscles: ['腘绳肌', '臀大肌'], cues: ['微屈膝', '髋部向后推', '杠铃贴腿下放'], caution: '不要弓背或过度下放。' },
  { id: 'bulgarian-split-squat', name: '保加利亚分腿蹲', en: 'BULGARIAN SPLIT SQUAT', equipmentId: 'bench', equipmentName: '训练凳', section: '主训练', tempo: '3-1-1', targetMuscles: ['臀大肌', '股四头肌'], cues: ['后脚搭在凳上', '前膝朝脚尖方向', '前腿发力站起'], caution: '先扶墙找平衡，膝盖不适时减小幅度。' },
  { id: 'hip-thrust', name: '杠铃臀推', en: 'BARBELL HIP THRUST', equipmentId: 'barbell', equipmentName: '杠铃', section: '主训练', tempo: '2-1-2', targetMuscles: ['臀大肌', '腘绳肌'], cues: ['上背靠稳', '肋骨下沉', '顶端夹臀'], caution: '不要用腰部顶起。' },
  { id: 'plank', name: '平板支撑', en: 'PLANK', equipmentId: 'yoga-mat', equipmentName: '瑜伽垫', section: '主训练', tempo: '静态', targetMuscles: ['腹横肌', '核心', '肩'], cues: ['肘部在肩下方', '收腹夹臀', '身体保持直线'], caution: '腰痛时立即停止。' },
  { id: 'dumbbell-bench', name: '哑铃卧推', en: 'DUMBBELL BENCH PRESS', equipmentId: 'bench', equipmentName: '训练凳', section: '主训练', tempo: '3-1-1', targetMuscles: ['胸大肌', '肩前束', '肱三头肌'], cues: ['肩胛骨后沉', '双脚踩稳', '哑铃下放至胸部两侧'], caution: '大重量请使用保护者。' },
  { id: 'lat-pulldown', name: '高位下拉', en: 'LAT PULLDOWN', equipmentId: 'dumbbell', equipmentName: '高位下拉器械', section: '主训练', tempo: '3-1-1', targetMuscles: ['背阔肌', '肱二头肌'], cues: ['先沉肩', '手肘向下拉', '拉至锁骨附近'], caution: '不要拉至颈后。' },
  { id: 'seated-row', name: '坐姿划船', en: 'SEATED ROW', equipmentId: 'resistance-band', equipmentName: '弹力带', section: '主训练', tempo: '2-1-3', targetMuscles: ['背阔肌', '菱形肌'], cues: ['胸口挺起', '手肘贴近身体', '肩胛骨向后夹'], caution: '不要大幅前后摆动。' },
  { id: 'db-shoulder-press', name: '哑铃肩推', en: 'DUMBBELL SHOULDER PRESS', equipmentId: 'dumbbell', equipmentName: '哑铃', section: '主训练', tempo: '3-1-1', targetMuscles: ['三角肌', '肱三头肌'], cues: ['背部贴靠', '哑铃位于耳侧', '缓慢推起'], caution: '肩部疼痛时停止。' },
  { id: 'face-pull', name: '弹力带面拉', en: 'FACE PULL', equipmentId: 'resistance-band', equipmentName: '弹力带', section: '主训练', tempo: '2-1-3', targetMuscles: ['三角肌后束', '肩袖'], cues: ['弹力带固定牢靠', '拉向眉毛高度', '肩胛骨向后收'], caution: '不要耸肩或使用过大阻力。' },
  { id: 'treadmill-walk', name: '坡度快走', en: 'INCLINE WALK', equipmentId: 'treadmill', equipmentName: '跑步机', section: '主训练', tempo: '稳定', targetMuscles: ['心肺', '臀腿'], cues: ['夹好安全绳', '身体直立', '保持均匀呼吸'], caution: '出现头晕立即停止。' },
  { id: 'dead-bug', name: '死虫式', en: 'DEAD BUG', equipmentId: 'yoga-mat', equipmentName: '瑜伽垫', section: '主训练', tempo: '3-2-3', targetMuscles: ['腹横肌', '髋屈肌'], cues: ['腰部贴垫', '对侧手脚缓慢伸展', '保持自然呼吸'], caution: '腰部离开垫面时减小幅度。' },
  { id: 'side-plank', name: '侧平板支撑', en: 'SIDE PLANK', equipmentId: 'yoga-mat', equipmentName: '瑜伽垫', section: '主训练', tempo: '静态', targetMuscles: ['腹斜肌', '臀中肌'], cues: ['肘部在肩下方', '髋部向上抬', '头肩髋踝成直线'], caution: '肩部不稳时改为屈膝版本。' },
  { id: 'push-up', name: '俯卧撑', en: 'PUSH-UP', equipmentId: 'yoga-mat', equipmentName: '瑜伽垫', section: '主训练', tempo: '3-1-1', targetMuscles: ['胸大肌', '肱三头肌', '核心'], cues: ['双手略宽于肩', '身体保持直线', '手肘约 45 度'], caution: '力量不足时改为跪姿或上斜俯卧撑。' },
  { id: 'glute-bridge', name: '臀桥', en: 'GLUTE BRIDGE', equipmentId: 'yoga-mat', equipmentName: '瑜伽垫', section: '主训练', tempo: '2-1-2', targetMuscles: ['臀大肌'], cues: ['脚跟离臀一拳', '肋骨下沉', '顶端夹臀'], caution: '不要用腰部顶起。' },
  { id: 'bodyweight-squat', name: '徒手深蹲', en: 'BODYWEIGHT SQUAT', equipmentId: 'yoga-mat', equipmentName: '徒手', section: '主训练', tempo: '3-1-1', targetMuscles: ['股四头肌', '臀大肌'], cues: ['双脚与髋同宽', '膝盖对齐脚尖', '臀部向后坐'], caution: '膝盖不适时缩小幅度。' },
  { id: 'stretch', name: '全身静态拉伸', en: 'FULL BODY STRETCH', equipmentId: 'yoga-mat', equipmentName: '瑜伽垫', section: '放松', tempo: '静态', targetMuscles: ['全身'], cues: ['每个部位保持 30 秒', '自然呼吸', '不弹震'], caution: '避免拉伸到疼痛。' },
]

export const exerciseById = new Map(exerciseCatalog.map((exercise) => [exercise.id, exercise]))
