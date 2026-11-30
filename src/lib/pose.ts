export type ExerciseId = 'squat' | 'deadlift' | 'pushup' | 'plank' | 'lunge'

export interface PosePoint {
  x: number
  y: number
  z?: number
  visibility?: number
}

export type PoseLandmarks = PosePoint[]

export interface PoseExercise {
  id: ExerciseId
  name: string
  en: string
  camera: string
  focus: string
  standard: string
  cues: string[]
  keyMetric: string
}

export interface FormMetric {
  id: string
  label: string
  value: string
  status: 'good' | 'warn' | 'bad'
}

export interface FormIssue {
  id: string
  severity: 'good' | 'warn' | 'bad'
  title: string
  detail: string
}

export interface FormAnalysis {
  exercise: ExerciseId
  score: number
  phase: string
  phaseLabel: string
  metrics: FormMetric[]
  issues: FormIssue[]
  positives: string[]
  primaryCue: string
  reliability: number
  bodyLine?: number
  kneeAngle?: number
  elbowAngle?: number
  trunkLean?: number
  symmetry?: number
  timestamp: number
}

export const POSE_EXERCISES: PoseExercise[] = [
  {
    id: 'squat',
    name: '深蹲',
    en: 'SQUAT',
    camera: '正侧面拍摄 · 全身入镜',
    focus: '膝盖轨迹 / 下蹲深度 / 躯干控制',
    standard: '膝屈约 90–110°，膝盖对齐脚尖，躯干不过度前倾。',
    cues: ['双脚与肩同宽', '膝盖朝脚尖方向', '臀部向后下方坐', '脚掌均匀发力站起'],
    keyMetric: '膝关节角度',
  },
  {
    id: 'deadlift',
    name: '硬拉',
    en: 'DEADLIFT',
    camera: '正侧面拍摄 · 杠铃与全身入镜',
    focus: '髋主导 / 背部中立 / 锁髋',
    standard: '躯干约 30–55°，膝屈约 120–150°，起身时髋膝同步伸展。',
    cues: ['杠铃贴近小腿', '吸气收紧核心', '髋部向后推', '站直时夹臀'],
    keyMetric: '躯干前倾角',
  },
  {
    id: 'pushup',
    name: '俯卧撑',
    en: 'PUSH-UP',
    camera: '正侧面拍摄 · 肩到脚入镜',
    focus: '肘部角度 / 身体直线 / 核心稳定',
    standard: '最低点肘屈约 80–100°，肩髋踝接近一条直线。',
    cues: ['双手略宽于肩', '身体保持一条直线', '胸口接近地面', '推起时肩胛稳定'],
    keyMetric: '肘关节角度',
  },
  {
    id: 'plank',
    name: '平板支撑',
    en: 'PLANK',
    camera: '正侧面拍摄 · 肩到脚入镜',
    focus: '身体直线 / 髋部高度 / 肘肩对齐',
    standard: '肩髋踝约 170–185°，肘部在肩正下方，骨盆中立。',
    cues: ['肘部在肩下方', '收腹夹臀', '身体呈一条直线', '不要憋气'],
    keyMetric: '身体直线角',
  },
  {
    id: 'lunge',
    name: '弓步蹲',
    en: 'LUNGE',
    camera: '正侧面拍摄 · 前后脚入镜',
    focus: '前膝角度 / 膝盖轨迹 / 躯干直立',
    standard: '前膝约 80–100°，前膝对齐脚尖，躯干接近直立。',
    cues: ['向前或向后迈步', '前膝对齐第二脚趾', '身体垂直下沉', '前脚掌发力'],
    keyMetric: '前膝角度',
  },
]

export function exerciseById(id: ExerciseId): PoseExercise {
  return POSE_EXERCISES.find((item) => item.id === id) ?? POSE_EXERCISES[0]
}

function p(lm: PoseLandmarks, index: number): PosePoint | null {
  const point = lm[index]
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null
  return point
}

function v(point: PosePoint | null): number {
  return point?.visibility ?? 1
}

function angleBetween(a: PosePoint, b: PosePoint, c: PosePoint, aspect = 1, use3d = false): number {
  const ab = {
    x: (a.x - b.x) * aspect,
    y: a.y - b.y,
    z: use3d ? (a.z ?? 0) - (b.z ?? 0) : 0,
  }
  const cb = {
    x: (c.x - b.x) * aspect,
    y: c.y - b.y,
    z: use3d ? (c.z ?? 0) - (b.z ?? 0) : 0,
  }
  const dot = ab.x * cb.x + ab.y * cb.y + ab.z * cb.z
  const magA = Math.hypot(ab.x, ab.y, ab.z)
  const magB = Math.hypot(cb.x, cb.y, cb.z)
  if (!magA || !magB) return 180
  return (Math.acos(Math.max(-1, Math.min(1, dot / (magA * magB)))) * 180) / Math.PI
}

function trunkLean(shoulder: PosePoint, hip: PosePoint, aspect = 1): number {
  const dx = (shoulder.x - hip.x) * aspect
  const dy = shoulder.y - hip.y
  return (Math.atan2(Math.abs(dx), Math.max(0.001, -dy)) * 180) / Math.PI
}

function midpoint(a: PosePoint, b: PosePoint): PosePoint {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: ((a.z ?? 0) + (b.z ?? 0)) / 2,
    visibility: Math.min(v(a), v(b)),
  }
}

function metricStatus(value: number, min: number, max: number, warn = 10): 'good' | 'warn' | 'bad' {
  if (value >= min && value <= max) return 'good'
  if (value >= min - warn && value <= max + warn) return 'warn'
  return 'bad'
}

function round(value: number): number {
  return Math.round(value)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function getSideVisibility(lm: PoseLandmarks, indices: number[]): number {
  return indices.reduce((sum, index) => sum + v(p(lm, index)), 0) / indices.length
}

function valgusOffset(hip: PosePoint, knee: PosePoint, ankle: PosePoint): number {
  const t = Math.max(0.001, Math.min(1, (knee.y - hip.y) / Math.max(0.001, ankle.y - hip.y)))
  const expectedX = hip.x + (ankle.x - hip.x) * t
  // 正值表示膝盖相对髋-踝连线向身体中线偏移（内扣）
  return Math.abs(expectedX - hip.x) - Math.abs(knee.x - hip.x)
}

export function analyzePose(
  exercise: ExerciseId,
  landmarks: PoseLandmarks,
  worldLandmarks: PoseLandmarks | undefined,
  aspect = 1,
): FormAnalysis | null {
  const leftVisibility = getSideVisibility(landmarks, [11, 23, 25, 27, 13, 15])
  const rightVisibility = getSideVisibility(landmarks, [12, 24, 26, 28, 14, 16])
  const useLeft = leftVisibility >= rightVisibility
  const lm = worldLandmarks && worldLandmarks.length >= 33 ? worldLandmarks : landmarks
  const use3d = Boolean(worldLandmarks && worldLandmarks.length >= 33)
  const hip = p(lm, useLeft ? 23 : 24)
  const knee = p(lm, useLeft ? 25 : 26)
  const ankle = p(lm, useLeft ? 27 : 28)
  const shoulder = p(lm, useLeft ? 11 : 12)
  const shoulderL = p(lm, 11)
  const shoulderR = p(lm, 12)
  const hipL = p(lm, 23)
  const hipR = p(lm, 24)
  const kneeL = p(lm, 25)
  const kneeR = p(lm, 26)
  const ankleL = p(lm, 27)
  const ankleR = p(lm, 28)
  const elbowL = p(lm, 13)
  const elbowR = p(lm, 14)

  if (!hip || !knee || !ankle || !shoulder || !shoulderL || !shoulderR || !hipL || !hipR) return null

  const leftKnee = kneeL && ankleL ? angleBetween(hipL, kneeL, ankleL, aspect, use3d) : 180
  const rightKnee = kneeR && ankleR ? angleBetween(hipR, kneeR, ankleR, aspect, use3d) : 180
  const kneeAngle = (leftKnee + rightKnee) / 2
  const symmetry = Math.abs(leftKnee - rightKnee)
  const shoulderMid = midpoint(shoulderL, shoulderR)
  const hipMid = midpoint(hipL, hipR)
  const trunk = trunkLean(shoulderMid, hipMid, aspect)
  const bodyLine = angleBetween(shoulderMid, hipMid, midpoint(ankleL ?? ankle, ankleR ?? ankle), aspect, use3d)
  const leftElbow = elbowL && shoulderL && p(lm, 15) ? angleBetween(shoulderL, elbowL, p(lm, 15)!, aspect, use3d) : 180
  const rightElbow = elbowR && shoulderR && p(lm, 16) ? angleBetween(shoulderR, elbowR, p(lm, 16)!, aspect, use3d) : 180
  const elbowAngle = (leftElbow + rightElbow) / 2
  const visibility = Math.min(1, Math.max(leftVisibility, rightVisibility))
  const issues: FormIssue[] = []
  const positives: string[] = []
  const metrics: FormMetric[] = []
  let score = 100
  let phase = 'ready'
  let phaseLabel = '准备'
  let primaryCue = exerciseById(exercise).cues[0]

  const addIssue = (severity: FormIssue['severity'], title: string, detail: string, deduction: number) => {
    issues.push({ id: `${exercise}-${issues.length}`, severity, title, detail })
    score -= deduction
    if (!primaryCue || severity !== 'good') primaryCue = title
  }

  if (exercise === 'squat') {
    if (kneeAngle > 155) {
      phase = 'standing'
      phaseLabel = '站立 / 准备'
    } else if (kneeAngle > 130) {
      phase = 'descending'
      phaseLabel = '下蹲中'
    } else if (kneeAngle >= 90) {
      phase = 'bottom'
      phaseLabel = '底部位置'
    } else {
      phase = 'deep'
      phaseLabel = '深蹲底部'
    }

    metrics.push(
      {
        id: 'knee',
        label: '膝关节角度',
        value: `${round(kneeAngle)}°`,
        status: phase === 'standing' ? 'good' : metricStatus(kneeAngle, 80, 115, 20),
      },
      { id: 'trunk', label: '躯干前倾', value: `${round(trunk)}°`, status: metricStatus(trunk, 0, 40, 15) },
      { id: 'symmetry', label: '左右膝差', value: `${round(symmetry)}°`, status: metricStatus(symmetry, 0, 12, 8) },
    )

    if (phase === 'bottom' || phase === 'deep' || phase === 'descending') {
      if (kneeAngle > 120) {
        addIssue('warn', '下蹲深度不足', '再向下坐一点，让髋部接近膝盖高度；如果膝踝受限，先缩小幅度。', 10)
      } else if (kneeAngle < 75) {
        addIssue('warn', '下蹲过深', '底部略深，注意骨盆不要后卷，保持核心收紧。', 6)
      } else {
        positives.push('下蹲深度在标准区间')
      }
    }
    if (trunk > 45) {
      addIssue('warn', '躯干前倾偏多', '想象胸口向上、臀部向后，必要时降低重量并提高踝关节活动度。', 12)
    } else if (phase !== 'standing') {
      positives.push('躯干控制稳定')
    }
    if (symmetry > 18) {
      addIssue('warn', '左右腿发力不对称', '弱侧先做 1–2 组单腿激活，训练时把重心均匀放在双脚。', 8)
    }
    if (kneeL && kneeR && hipL && hipR && ankleL && ankleR) {
      const leftValgus = valgusOffset(hipL, kneeL, ankleL)
      const rightValgus = valgusOffset(hipR, kneeR, ankleR)
      if (Math.max(leftValgus, rightValgus) > 0.035) {
        addIssue('bad', '膝盖有内扣趋势', '主动把膝盖推向脚尖方向，可在膝盖上方套弹力带做提示。', 14)
      } else {
        positives.push('膝盖轨迹基本对齐脚尖')
      }
    }
  }

  if (exercise === 'deadlift') {
    phase = trunk < 22 ? 'lockout' : kneeAngle < 125 ? 'setup' : 'pull'
    phaseLabel = phase === 'lockout' ? '锁髋站立' : phase === 'setup' ? '起始位' : '拉起过程'
    metrics.push(
      {
        id: 'knee',
        label: '膝关节角度',
        value: `${round(kneeAngle)}°`,
        status: phase === 'lockout' ? 'good' : metricStatus(kneeAngle, 120, 155, 18),
      },
      { id: 'trunk', label: '躯干前倾', value: `${round(trunk)}°`, status: metricStatus(trunk, 25, 60, 15) },
      { id: 'body', label: '肩髋踝直线', value: `${round(bodyLine)}°`, status: metricStatus(bodyLine, 145, 190, 20) },
    )
    if (trunk > 68) {
      addIssue('bad', '背部前倾过多', '先降低重量，重新找髋部向后推的起始位，避免用腰代偿。', 15)
    } else {
      positives.push('髋主导发力角度合理')
    }
    if (kneeAngle < 110) {
      addIssue('warn', '起始位屈膝过多', '把小腿尽量保持垂直，让髋部承担更多启动力量。', 9)
    }
    if (symmetry > 15) {
      addIssue('warn', '两侧膝关节不对称', '检查站距与脚尖角度，必要时降低重量。', 8)
    }
  }

  if (exercise === 'pushup' || exercise === 'plank') {
    const isPushup = exercise === 'pushup'
    phase = isPushup
      ? elbowAngle > 150
        ? 'up'
        : elbowAngle > 100
          ? 'down'
          : 'bottom'
      : 'hold'
    phaseLabel = isPushup ? (phase === 'up' ? '撑起' : phase === 'down' ? '下放中' : '最低点') : '保持'
    metrics.push(
      { id: 'body', label: '肩髋踝直线', value: `${round(bodyLine)}°`, status: metricStatus(bodyLine, 165, 190, 15) },
      {
        id: 'elbow',
        label: '肘关节角度',
        value: `${round(elbowAngle)}°`,
        status: isPushup && phase === 'up' ? 'good' : metricStatus(elbowAngle, 80, 105, 15),
      },
    )
    if (isPushup) {
      if (bodyLine < 155) {
        addIssue('bad', '髋部下沉 / 身体不直', '收紧腹肌和臀部，把髋部抬到与肩踝同一平面。', 14)
      } else if (bodyLine > 195) {
        addIssue('warn', '臀部抬得偏高', '降低髋部，让核心真正参与发力。', 8)
      } else {
        positives.push('身体直线保持良好')
      }
      if (phase !== 'up' && (elbowAngle < 65 || elbowAngle > 115)) {
        addIssue('warn', '肘部角度偏离标准', '肘部约 45° 后收，最低点前臂接近垂直地面。', 8)
      }
    } else {
      if (bodyLine < 160) {
        addIssue('bad', '髋部下沉', '收腹夹臀，把骨盆调整到中立位，必要时先做屈膝平板。', 15)
      } else if (bodyLine > 195) {
        addIssue('warn', '髋部过高', '髋部略微下降，让腹部持续受力。', 8)
      } else {
        positives.push('身体呈稳定直线')
      }
      if (elbowAngle < 65 || elbowAngle > 110) {
        addIssue('warn', '肘部未在肩正下方', '把肘部移到肩膀正下方，前臂垂直地面。', 8)
      }
    }
  }

  if (exercise === 'lunge') {
    const frontKnee = useLeft ? leftKnee : rightKnee
    phase = frontKnee > 150 ? 'standing' : 'lunge'
    phaseLabel = phase === 'standing' ? '站立' : '弓步底部'
    metrics.push(
      {
        id: 'knee',
        label: '前膝角度',
        value: `${round(frontKnee)}°`,
        status: phase === 'standing' ? 'good' : metricStatus(frontKnee, 80, 105, 15),
      },
      { id: 'trunk', label: '躯干前倾', value: `${round(trunk)}°`, status: metricStatus(trunk, 0, 18, 12) },
      { id: 'symmetry', label: '左右膝差', value: `${round(symmetry)}°`, status: metricStatus(symmetry, 0, 15, 10) },
    )
    if (phase === 'lunge' && (frontKnee < 70 || frontKnee > 115)) {
      addIssue('warn', '前膝角度偏离标准', '前膝约 90°，小腿尽量垂直地面，步幅过大或过小都会影响发力。', 10)
    } else if (phase === 'lunge') {
      positives.push('前膝角度在标准范围')
    }
    if (trunk > 30) {
      addIssue('warn', '躯干前倾偏多', '收紧核心，保持胸口朝前，重心落在前脚全脚掌。', 9)
    }
    if (symmetry > 22) {
      addIssue('warn', '左右腿差异明显', '先检查前后脚站距与髋部朝向，弱侧减少负重。', 7)
    }
  }

  if (visibility < 0.55) {
    score -= 8
    issues.push({
      id: `${exercise}-visibility`,
      severity: 'warn',
      title: '关键关节不够清晰',
      detail: '调整镜头角度或光线，让肩、髋、膝、踝完整进入画面。',
    })
  } else {
    positives.push('关键关节识别清晰')
  }

  if (issues.length === 0) {
    positives.push('动作整体达标')
    primaryCue = '保持这个动作质量，下一次继续'
  }

  return {
    exercise,
    score: clamp(Math.round(score), 0, 100),
    phase,
    phaseLabel,
    metrics,
    issues,
    positives,
    primaryCue,
    reliability: Math.round(visibility * 100),
    bodyLine,
    kneeAngle,
    elbowAngle,
    trunkLean: trunk,
    symmetry,
    timestamp: Date.now(),
  }
}

export function drawPose(
  ctx: CanvasRenderingContext2D,
  landmarks: PoseLandmarks,
  width: number,
  height: number,
  options: { color?: string; lineWidth?: number; showPoints?: boolean; mirror?: boolean } = {},
) {
  const connections = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
    [11, 23], [12, 24], [23, 24], [23, 25], [25, 27],
    [24, 26], [26, 28], [27, 29], [28, 30], [29, 31], [30, 32],
    [27, 31], [28, 32],
  ]
  const color = options.color ?? '#D7F75B'
  const lineWidth = options.lineWidth ?? 4
  ctx.save()
  if (options.mirror) {
    ctx.translate(width, 0)
    ctx.scale(-1, 1)
  }
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = 'rgba(215,247,91,.55)'
  ctx.shadowBlur = 8

  for (const [a, b] of connections) {
    const pa = landmarks[a]
    const pb = landmarks[b]
    if (!pa || !pb) continue
    if ((pa.visibility ?? 1) < 0.25 || (pb.visibility ?? 1) < 0.25) continue
    ctx.beginPath()
    ctx.moveTo(pa.x * width, pa.y * height)
    ctx.lineTo(pb.x * width, pb.y * height)
    ctx.stroke()
  }

  if (options.showPoints !== false) {
    for (const index of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      const point = landmarks[index]
      if (!point || (point.visibility ?? 1) < 0.25) continue
      ctx.beginPath()
      ctx.arc(point.x * width, point.y * height, index === 0 ? 5 : 4, 0, Math.PI * 2)
      ctx.fillStyle = index === 0 ? '#FF8B38' : color
      ctx.fill()
    }
  }
  ctx.restore()
}
