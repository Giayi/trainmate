import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  Activity,
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  CircleAlert,
  Info,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  SwitchCamera,
  Upload,
  Video,
} from 'lucide-react'
import { PageHeading, ProgressRing } from '../components/ui'
import {
  analyzePose,
  drawPose,
  exerciseById,
  POSE_EXERCISES,
  type ExerciseId,
  type FormAnalysis,
  type PoseLandmarks,
} from '../lib/pose'
import { createPoseEngine, type PoseEngine, type PoseResults } from '../lib/poseRuntime'
import { useApp } from '../store'

interface PoseLabProps {
  onNavigate: (path: string) => void
}

type Mode = 'demo' | 'camera' | 'upload' | 'idle'
type EngineStatus = 'idle' | 'loading' | 'ready' | 'error'
type Facing = 'user' | 'environment'

interface DemoPose {
  landmarks: PoseLandmarks
  world: PoseLandmarks
  bend: number
  moving: 'down' | 'up' | 'hold' | 'stand'
}

const CANVAS_WIDTH = 960
const CANVAS_HEIGHT = 720

function emptyLandmarks(): PoseLandmarks {
  return Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }))
}

function ease(value: number): number {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

function buildDemoPose(elapsed: number): DemoPose {
  const cycle = (elapsed % 5200) / 5200
  let bend = 0
  let moving: DemoPose['moving'] = 'stand'
  if (cycle >= 0.1 && cycle < 0.3) {
    bend = ease((cycle - 0.1) / 0.2)
    moving = 'down'
  } else if (cycle >= 0.3 && cycle < 0.48) {
    bend = 1
    moving = 'hold'
  } else if (cycle >= 0.48 && cycle < 0.68) {
    bend = 1 - ease((cycle - 0.48) / 0.2)
    moving = 'up'
  }

  const lm = emptyLandmarks()
  const set = (index: number, x: number, y: number) => {
    lm[index] = { x, y, z: 0, visibility: 0.99 }
  }
  const shoulderY = 0.3 + bend * 0.105
  const hipY = 0.555 + bend * 0.075
  const kneeY = 0.72 + bend * 0.015
  set(0, 0.5, shoulderY - 0.155)
  set(1, 0.475, shoulderY - 0.175)
  set(2, 0.485, shoulderY - 0.17)
  set(3, 0.515, shoulderY - 0.17)
  set(4, 0.525, shoulderY - 0.175)
  set(5, 0.49, shoulderY - 0.17)
  set(6, 0.51, shoulderY - 0.17)
  set(7, 0.44, shoulderY - 0.13)
  set(8, 0.56, shoulderY - 0.13)
  set(9, 0.47, shoulderY - 0.02)
  set(10, 0.53, shoulderY - 0.02)
  set(11, 0.405, shoulderY)
  set(12, 0.595, shoulderY)
  set(13, 0.34 - bend * 0.01, shoulderY + 0.115)
  set(14, 0.66 + bend * 0.01, shoulderY + 0.115)
  set(15, 0.32 + bend * 0.025, shoulderY + 0.235)
  set(16, 0.68 - bend * 0.025, shoulderY + 0.235)
  set(17, 0.3, shoulderY + 0.26)
  set(18, 0.7, shoulderY + 0.26)
  set(19, 0.305, shoulderY + 0.255)
  set(20, 0.695, shoulderY + 0.255)
  set(21, 0.33, shoulderY + 0.245)
  set(22, 0.67, shoulderY + 0.245)
  set(23, 0.43, hipY)
  set(24, 0.57, hipY)
  set(25, 0.43 - 0.16 * bend, kneeY)
  set(26, 0.57 + 0.16 * bend, kneeY)
  set(27, 0.39, 0.885)
  set(28, 0.61, 0.885)
  set(29, 0.38, 0.915)
  set(30, 0.62, 0.915)
  set(31, 0.35, 0.918)
  set(32, 0.65, 0.918)

  const world = emptyLandmarks()
  const setW = (index: number, x: number, y: number) => {
    world[index] = { x, y, z: 0, visibility: 0.99 }
  }
  setW(11, -0.18 + 0.12 * bend, -0.62 + 0.1 * bend)
  setW(12, 0.18 + 0.12 * bend, -0.62 + 0.1 * bend)
  setW(23, -0.12, 0)
  setW(24, 0.12, 0)
  setW(25, -0.12 + 0.4 * bend, -0.42)
  setW(26, 0.12 + 0.4 * bend, -0.42)
  setW(27, -0.12, -0.82)
  setW(28, 0.12, -0.82)

  return { landmarks: lm, world, bend, moving }
}

function drawDemoFrame(
  ctx: CanvasRenderingContext2D,
  pose: DemoPose,
  elapsed: number,
) {
  const W = CANVAS_WIDTH
  const H = CANVAS_HEIGHT
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#1c241c')
  bg.addColorStop(0.55, '#131510')
  bg.addColorStop(1, '#211b14')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = 'rgba(255,255,255,.045)'
  ctx.lineWidth = 1
  for (let x = 60; x < W; x += 60) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 60; y < H; y += 60) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }

  const glow = ctx.createRadialGradient(W / 2, H * 0.48, 40, W / 2, H * 0.48, W * 0.45)
  glow.addColorStop(0, 'rgba(215,247,91,.12)')
  glow.addColorStop(1, 'rgba(215,247,91,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = 'rgba(0,0,0,.28)'
  ctx.beginPath()
  ctx.ellipse(W * 0.5, H * 0.91, W * 0.19, H * 0.035, 0, 0, Math.PI * 2)
  ctx.fill()

  const pt = (index: number) => ({
    x: pose.landmarks[index].x * W,
    y: pose.landmarks[index].y * H,
  })

  const limb = (a: number, b: number, width: number, color: string) => {
    const pa = pt(a)
    const pb = pt(b)
    ctx.strokeStyle = 'rgba(10,12,8,.55)'
    ctx.lineWidth = width + 10
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(pa.x, pa.y)
    ctx.lineTo(pb.x, pb.y)
    ctx.stroke()
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(pa.x, pa.y)
    ctx.lineTo(pb.x, pb.y)
    ctx.stroke()
  }

  // legs
  limb(23, 25, 45, '#334d42')
  limb(25, 27, 35, '#334d42')
  limb(24, 26, 45, '#3a574a')
  limb(26, 28, 35, '#3a574a')
  // shoes
  limb(27, 31, 23, '#F3EBDD')
  limb(28, 32, 23, '#F3EBDD')
  // arms
  limb(11, 13, 25, '#E7AE87')
  limb(13, 15, 21, '#E7AE87')
  limb(12, 14, 25, '#F0BA92')
  limb(14, 16, 21, '#F0BA92')
  // torso
  const sl = pt(11)
  const sr = pt(12)
  const hl = pt(23)
  const hr = pt(24)
  const torso = ctx.createLinearGradient(sl.x, sl.y, hr.x, hr.y)
  torso.addColorStop(0, '#FF8A3C')
  torso.addColorStop(1, '#DE4B1E')
  ctx.fillStyle = torso
  ctx.beginPath()
  ctx.moveTo(sl.x + 22, sl.y - 4)
  ctx.quadraticCurveTo(W / 2, sl.y - 34, sr.x - 22, sr.y - 4)
  ctx.quadraticCurveTo(sr.x + 4, (sr.y + hr.y) / 2, hr.x - 6, hr.y + 8)
  ctx.quadraticCurveTo(W / 2, hr.y + 28, hl.x + 6, hl.y + 8)
  ctx.quadraticCurveTo(sl.x - 4, (sl.y + hl.y) / 2, sl.x + 22, sl.y - 4)
  ctx.fill()
  // shorts
  ctx.fillStyle = '#202c26'
  ctx.beginPath()
  ctx.moveTo(hl.x - 15, hl.y - 5)
  ctx.lineTo(hr.x + 15, hr.y - 5)
  ctx.lineTo(hr.x + 10, hr.y + 45)
  ctx.lineTo(W / 2 + 6, hr.y + 32)
  ctx.lineTo(W / 2 - 6, hr.y + 32)
  ctx.lineTo(hl.x - 10, hl.y + 45)
  ctx.closePath()
  ctx.fill()
  // head
  const nose = pt(0)
  const headR = W * 0.057
  const head = ctx.createRadialGradient(nose.x - 12, nose.y - 16, 4, nose.x, nose.y, headR)
  head.addColorStop(0, '#F6C8A5')
  head.addColorStop(1, '#D9966D')
  ctx.fillStyle = head
  ctx.beginPath()
  ctx.arc(nose.x, nose.y - 6, headR, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2E2019'
  ctx.beginPath()
  ctx.arc(nose.x, nose.y - 17, headR * 0.96, Math.PI, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2A1C12'
  ctx.beginPath()
  ctx.arc(nose.x - 13, nose.y - 3, 3, 0, Math.PI * 2)
  ctx.arc(nose.x + 13, nose.y - 3, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(70,35,25,.5)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(nose.x, nose.y + 4, 6, 0.15, Math.PI - 0.15)
  ctx.stroke()

  // AI skeleton overlay
  ctx.save()
  ctx.globalAlpha = 0.58
  drawPose(ctx, pose.landmarks, W, H, { color: '#D7F75B', lineWidth: 2.5, showPoints: true })
  ctx.restore()

  // HUD
  ctx.fillStyle = 'rgba(255,255,255,.36)'
  ctx.font = '600 13px Archivo, sans-serif'
  ctx.fillText('AI POSE TRACKING · 33 LANDMARKS', 30, 40)
  ctx.fillStyle = 'rgba(215,247,91,.8)'
  ctx.fillText('SQUAT / DEMO', 30, 62)
  ctx.fillStyle = 'rgba(255,255,255,.24)'
  ctx.font = '500 11px Archivo, sans-serif'
  ctx.fillText(`T+${(elapsed / 1000).toFixed(1)}s`, W - 105, 40)

  // scanning line
  const scanY = (elapsed / 22) % H
  const scan = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30)
  scan.addColorStop(0, 'rgba(215,247,91,0)')
  scan.addColorStop(0.5, 'rgba(215,247,91,.08)')
  scan.addColorStop(1, 'rgba(215,247,91,0)')
  ctx.fillStyle = scan
  ctx.fillRect(0, scanY - 30, W, 60)

  // corner brackets
  ctx.strokeStyle = 'rgba(215,247,91,.35)'
  ctx.lineWidth = 2
  const b = 24
  const m = 24
  ctx.beginPath()
  ctx.moveTo(m, m + b)
  ctx.lineTo(m, m)
  ctx.lineTo(m + b, m)
  ctx.moveTo(W - m - b, m)
  ctx.lineTo(W - m, m)
  ctx.lineTo(W - m, m + b)
  ctx.moveTo(m, H - m - b)
  ctx.lineTo(m, H - m)
  ctx.lineTo(m + b, H - m)
  ctx.moveTo(W - m - b, H - m)
  ctx.lineTo(W - m, H - m)
  ctx.lineTo(W - m, H - m - b)
  ctx.stroke()
}

function scoreLabel(score: number): { label: string; tone: string } {
  if (score >= 90) return { label: '动作优秀', tone: 'great' }
  if (score >= 75) return { label: '基本达标', tone: 'good' }
  if (score >= 60) return { label: '需要调整', tone: 'warn' }
  return { label: '动作风险', tone: 'bad' }
}

function ScoreSparkline({ scores }: { scores: number[] }) {
  if (scores.length < 2) return <div className="pose-spark-empty">开始动作后生成评分曲线</div>
  const width = 270
  const height = 48
  const points = scores.map((score, index) => {
    const x = (index / (scores.length - 1)) * width
    const y = height - (score / 100) * (height - 8) - 4
    return `${x},${y}`
  })
  return (
    <svg className="pose-sparkline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id="poseSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF7A3D" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#FF7A3D" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${height} ${points.join(' ')} ${width},${height}`} fill="url(#poseSparkFill)" />
      <polyline points={points.join(' ')} fill="none" stroke="#FF6B35" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export default function PoseLab({ onNavigate }: PoseLabProps) {
  const { showToast } = useApp()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const poseRef = useRef<PoseEngine | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const timerRef = useRef<number | null>(null)
  const runningRef = useRef(false)
  const mountedRef = useRef(true)
  const demoStartRef = useRef(0)
  const lastAnalyzeRef = useRef(0)
  const downRef = useRef(false)
  const repsRef = useRef(0)
  const framesRef = useRef(0)
  const scoreSumRef = useRef(0)
  const scoresRef = useRef<number[]>([])
  const exerciseRef = useRef<ExerciseId>('squat')
  const modeRef = useRef<Mode>('demo')
  const objectUrlRef = useRef<string | null>(null)
  const onResultsRef = useRef<(results: PoseResults) => void>(() => undefined)

  const [exercise, setExercise] = useState<ExerciseId>('squat')
  const [mode, setMode] = useState<Mode>('demo')
  const [engineStatus, setEngineStatus] = useState<EngineStatus>('idle')
  const [running, setRunning] = useState(true)
  const [analysis, setAnalysis] = useState<FormAnalysis | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const [reps, setReps] = useState(0)
  const [frames, setFrames] = useState(0)
  const [avgScore, setAvgScore] = useState(0)
  const [stageMessage, setStageMessage] = useState('')
  const [detectionLost, setDetectionLost] = useState(false)
  const [facing, setFacing] = useState<Facing>('user')
  const facingRef = useRef<Facing>('user')

  const guide = exerciseById(exercise)
  const tone = scoreLabel(analysis?.score ?? 0)
  const scoreColor =
    (analysis?.score ?? 0) >= 90 ? '#4F8B67' : (analysis?.score ?? 0) >= 75 ? '#D6A33D' : '#E15F3A'

  useEffect(() => {
    exerciseRef.current = exercise
  }, [exercise])

  useEffect(() => {
    modeRef.current = mode
  }, [mode])

  useEffect(() => {
    mountedRef.current = true
    startDemo()
    return () => {
      mountedRef.current = false
      stopEverything()
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
      poseRef.current?.close().catch(() => undefined)
      poseRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const stopLoop = () => {
    runningRef.current = false
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    rafRef.current = null
    timerRef.current = null
  }

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    const video = videoRef.current
    if (video) {
      video.onended = null
      video.pause()
      video.srcObject = null
    }
  }

  const stopEverything = () => {
    stopLoop()
    stopCamera()
    setRunning(false)
  }

  const resetSession = () => {
    downRef.current = false
    repsRef.current = 0
    framesRef.current = 0
    scoreSumRef.current = 0
    scoresRef.current = []
    setReps(0)
    setFrames(0)
    setAvgScore(0)
    setScores([])
    setAnalysis(null)
    setDetectionLost(false)
  }

  const applyResults = (landmarks: PoseLandmarks, world: PoseLandmarks | undefined, aspect: number) => {
    if (!mountedRef.current) return
    const now = performance.now()
    if (now - lastAnalyzeRef.current < 90) return
    lastAnalyzeRef.current = now
    const result = analyzePose(exerciseRef.current, landmarks, world, aspect)
    if (!result) {
      setDetectionLost(true)
      return
    }
    setDetectionLost(false)
    setAnalysis(result)
    framesRef.current += 1
    scoreSumRef.current += result.score
    setFrames(framesRef.current)
    setAvgScore(Math.round(scoreSumRef.current / framesRef.current))
    scoresRef.current = [...scoresRef.current, result.score].slice(-42)
    setScores(scoresRef.current)

    if (exerciseRef.current === 'plank') return
    const downPhases =
      exerciseRef.current === 'squat'
        ? ['descending', 'bottom', 'deep']
        : exerciseRef.current === 'deadlift'
          ? ['setup', 'pull']
          : exerciseRef.current === 'pushup'
            ? ['down', 'bottom']
            : ['lunge']
    const upPhases =
      exerciseRef.current === 'deadlift'
        ? ['lockout']
        : exerciseRef.current === 'pushup'
          ? ['up']
          : ['standing']
    if (downPhases.includes(result.phase)) downRef.current = true
    if (upPhases.includes(result.phase) && downRef.current) {
      downRef.current = false
      repsRef.current += 1
      setReps(repsRef.current)
    }
  }

  const drawVideoFrame = (video: HTMLVideoElement, landmarks?: PoseLandmarks) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const W = canvas.width
    const H = canvas.height
    ctx.fillStyle = '#0e0e0b'
    ctx.fillRect(0, 0, W, H)
    const vw = video.videoWidth || 4
    const vh = video.videoHeight || 3
    const scale = Math.min(W / vw, H / vh)
    const dw = vw * scale
    const dh = vh * scale
    const dx = (W - dw) / 2
    const dy = (H - dh) / 2
    ctx.save()
    // 取 ref 而不是 state：翻转后下一帧就生效，不用等这次 render 提交
    if (modeRef.current === 'camera' && facingRef.current === 'user') {
      ctx.translate(W, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, dx, dy, dw, dh)
    if (landmarks) {
      ctx.translate(dx, dy)
      drawPose(ctx, landmarks, dw, dh, { color: '#D7F75B', lineWidth: 3.2, showPoints: true })
      ctx.translate(-dx, -dy)
    }
    ctx.restore()
    // frame corners
    ctx.strokeStyle = 'rgba(215,247,91,.45)'
    ctx.lineWidth = 2
    const b = 20
    const m = 20
    ctx.beginPath()
    ctx.moveTo(m, m + b)
    ctx.lineTo(m, m)
    ctx.lineTo(m + b, m)
    ctx.moveTo(W - m - b, m)
    ctx.lineTo(W - m, m)
    ctx.lineTo(W - m, m + b)
    ctx.moveTo(m, H - m - b)
    ctx.lineTo(m, H - m)
    ctx.lineTo(m + b, H - m)
    ctx.moveTo(W - m - b, H - m)
    ctx.lineTo(W - m, H - m)
    ctx.lineTo(W - m, H - m - b)
    ctx.stroke()
  }

  const handleResults = (results: PoseResults) => {
    if (!mountedRef.current) return
    const video = videoRef.current
    if (!video) return
    const landmarks = results.poseLandmarks as PoseLandmarks | undefined
    drawVideoFrame(video, landmarks)
    if (landmarks && landmarks.length >= 33) {
      applyResults(landmarks, results.poseWorldLandmarks as PoseLandmarks | undefined, video.videoWidth / Math.max(1, video.videoHeight))
    } else {
      setDetectionLost(true)
    }
  }

  useEffect(() => {
    onResultsRef.current = handleResults
  })

  const ensureEngine = async (): Promise<PoseEngine | null> => {
    if (poseRef.current) return poseRef.current
    setEngineStatus('loading')
    try {
      const engine = await createPoseEngine((results) => onResultsRef.current(results))
      poseRef.current = engine
      setEngineStatus('ready')
      return engine
    } catch (error) {
      console.warn(error)
      setEngineStatus('error')
      showToast('姿态模型加载失败', '请检查网络或使用演示动作。', 'warning')
      return null
    }
  }

  const startDemo = () => {
    if (exerciseRef.current !== 'squat') {
      stopLoop()
      setMode('idle')
      modeRef.current = 'idle'
      setRunning(false)
      setStageMessage('演示动作目前仅支持深蹲，请上传视频或开启摄像头分析该动作。')
      showToast('演示片段仅支持深蹲', '其他动作请使用摄像头或上传视频。', 'warning')
      return
    }
    stopLoop()
    stopCamera()
    resetSession()
    setMode('demo')
    modeRef.current = 'demo'
    setStageMessage('')
    setRunning(true)
    runningRef.current = true
    demoStartRef.current = performance.now()
    const canvas = canvasRef.current
    if (canvas) {
      canvas.width = CANVAS_WIDTH
      canvas.height = CANVAS_HEIGHT
    }

    const loop = (now: number) => {
      if (!runningRef.current) return
      const canvasEl = canvasRef.current
      const ctx = canvasEl?.getContext('2d')
      if (!ctx) return
      const elapsed = now - demoStartRef.current
      const demo = buildDemoPose(elapsed)
      drawDemoFrame(ctx, demo, elapsed)
      if (now - lastAnalyzeRef.current > 110) {
        const aspect = 1
        applyResults(demo.landmarks, demo.world, aspect)
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
  }

  const detectLoop = async () => {
    if (!runningRef.current) return
    const video = videoRef.current
    const engine = poseRef.current
    if (video && engine && video.readyState >= 2) {
      try {
        await engine.send({ image: video })
      } catch (error) {
        console.warn(error)
      }
    }
    if (runningRef.current) {
      timerRef.current = window.setTimeout(detectLoop, 100)
    }
  }

  const startCamera = async (nextFacing?: Facing): Promise<Facing | null> => {
    const target: Facing = nextFacing === 'environment' || nextFacing === 'user' ? nextFacing : facing
    stopLoop()
    stopCamera()
    resetSession()
    setStageMessage('')
    const engine = await ensureEngine()
    if (!engine) {
      setMode('demo')
      startDemo()
      return null
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 960 },
          facingMode: { ideal: target },
        },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (!video) return null
      video.srcObject = stream
      video.muted = true
      video.playsInline = true
      await video.play()
      // 只有一个摄像头的设备会忽略 facingMode，以真实拿到的轨道为准，按钮文案才不会骗人
      const actual = stream.getVideoTracks()[0]?.getSettings().facingMode
      const resolved: Facing = actual === 'environment' || actual === 'user' ? actual : target
      facingRef.current = resolved
      setFacing(resolved)
      setMode('camera')
      modeRef.current = 'camera'
      setRunning(true)
      runningRef.current = true
      detectLoop()
      return resolved
    } catch (error) {
      console.warn(error)
      showToast('无法使用摄像头', '请允许摄像头权限，或上传一段本地视频。', 'warning')
      setMode('idle')
      setRunning(false)
      return null
    }
  }

  const flipCamera = async () => {
    const next: Facing = facing === 'user' ? 'environment' : 'user'
    const resolved = await startCamera(next)
    if (!resolved) return
    if (resolved !== next) {
      showToast('这台设备没有该摄像头', '已保持在当前可用的摄像头上。', 'warning')
      return
    }
    showToast(
      resolved === 'environment' ? '已切到后置摄像头' : '已切到前置摄像头',
      resolved === 'environment'
        ? '后置不镜像，记得把手机固定好再开始。'
        : '画面已镜像，和你照镜子时一致。',
      'success',
    )
  }

  const startUpload = async (file: File) => {
    stopLoop()
    stopCamera()
    resetSession()
    setStageMessage('')
    const video = videoRef.current
    if (!video) return
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    const url = URL.createObjectURL(file)
    objectUrlRef.current = url
    video.src = url
    video.loop = false
    video.muted = true
    video.srcObject = null
    const engine = await ensureEngine()
    if (!engine) {
      setMode('idle')
      return
    }
    await video.play().catch(() => undefined)
    setMode('upload')
    modeRef.current = 'upload'
    setRunning(true)
    runningRef.current = true
    video.onended = () => {
      runningRef.current = false
      setRunning(false)
      setStageMessage('视频分析完成')
    }
    detectLoop()
  }

  const toggleRunning = () => {
    if (running) {
      stopEverything()
    } else if (mode === 'demo') {
      startDemo()
    } else if (mode === 'camera') {
      startCamera()
    } else if (mode === 'upload' && videoRef.current) {
      setRunning(true)
      runningRef.current = true
      videoRef.current.play().catch(() => undefined)
      detectLoop()
    }
  }

  const changeExercise = (next: ExerciseId) => {
    setExercise(next)
    exerciseRef.current = next
    resetSession()
    if (mode === 'demo' && next !== 'squat') {
      stopLoop()
      setRunning(false)
      setMode('idle')
      setStageMessage('该动作暂未内置演示片段，请上传视频或开启摄像头。')
    } else if (mode === 'demo' && next === 'squat') {
      startDemo()
    }
  }

  const switchToDemo = () => {
    startDemo()
  }

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) startUpload(file)
    event.target.value = ''
  }

  return (
    <div className="page pose-page">
      <PageHeading
        eyebrow="POSE LAB · 本地 AI 姿态评估"
        title="动作，做对了吗？"
        description="用浏览器本地运行的姿态模型识别关节角度，判断深蹲、硬拉、俯卧撑等动作是否达标。视频不会上传服务器。"
        actions={
          <>
            <span className="pose-privacy-pill">
              <ShieldCheck size={14} />
              本地推理 · 视频不上传
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('plan')}>
              查看训练计划
              <ChevronRight size={14} />
            </button>
          </>
        }
      />

      <div className="pose-exercise-tabs">
        {POSE_EXERCISES.map((item) => (
          <button
            key={item.id}
            className={exercise === item.id ? 'is-active' : ''}
            onClick={() => changeExercise(item.id)}
          >
            <span>{item.name}</span>
            <small>{item.en}</small>
            {exercise === item.id && <i />}
          </button>
        ))}
      </div>

      <div className="pose-layout">
        <section className="pose-stage-card">
          <div className="pose-stage-head">
            <div className="pose-stage-identity">
              <span className="pose-stage-icon">
                <ScanLine size={19} />
              </span>
              <div>
                <b>{guide.name}动作检测</b>
                <span>{guide.focus}</span>
              </div>
            </div>
            <div className="pose-stage-status">
              <span className={`pose-live-pill ${running ? 'is-live' : ''}`}>
                <i />
                {mode === 'demo' ? 'DEMO' : running ? 'LIVE' : 'PAUSED'}
              </span>
              <span className="pose-engine-pill">
                {engineStatus === 'loading' ? (
                  <>
                    <Loader2 size={12} className="spin" />
                    模型加载中
                  </>
                ) : engineStatus === 'ready' ? (
                  <>
                    <Check size={12} />
                    MediaPipe 就绪
                  </>
                ) : mode === 'demo' ? (
                  <>
                    <Sparkles size={12} />
                    示例关键点
                  </>
                ) : (
                  <>
                    <Activity size={12} />
                    本地引擎
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="pose-stage">
            <canvas ref={canvasRef} width={CANVAS_WIDTH} height={CANVAS_HEIGHT} className="pose-canvas" />
            <video ref={videoRef} className="pose-source-video" playsInline muted />
            <div className="pose-stage-overlay">
              <div className="pose-stage-top-left">
                <span className="pose-stage-tag">{mode === 'demo' ? '演示动作 · 模拟关键点' : mode === 'camera' ? `${facing === 'environment' ? '后置' : '前置'}摄像头实时检测` : mode === 'upload' ? '本地视频分析' : '等待画面'}</span>
              </div>
              <div className="pose-stage-bottom">
                <span>{guide.camera}</span>
                <span className="pose-fps">
                  <i />
                  {frames} 帧
                </span>
              </div>
              {detectionLost && mode !== 'demo' && (
                <div className="pose-detection-lost">
                  <CircleAlert size={15} />
                  未识别到完整人体，请让肩、髋、膝、踝进入画面
                </div>
              )}
              {mode === 'idle' && (
                <div className="pose-stage-placeholder">
                  <span><Video size={26} /></span>
                  <h3>选择一种视频来源</h3>
                  <p>{stageMessage || '上传一段训练视频，或开启摄像头进行实时分析。'}</p>
                  <div>
                    <button className="btn btn-accent btn-sm" onClick={() => void startCamera()}>
                      <Camera size={14} />
                      开启摄像头
                    </button>
                    <button className="btn btn-light btn-sm" onClick={() => fileRef.current?.click()}>
                      <Upload size={14} />
                      上传视频
                    </button>
                  </div>
                </div>
              )}
              {engineStatus === 'loading' && mode !== 'demo' && (
                <div className="pose-engine-loading">
                  <Loader2 size={18} className="spin" />
                  正在加载本地姿态模型…
                </div>
              )}
            </div>
          </div>

          <div className="pose-stage-controls">
            <div className={`pose-mode-tabs ${mode === 'demo' ? 'is-demo' : ''}`}>
              <button className={mode === 'demo' ? 'is-active' : ''} onClick={switchToDemo}>
                <Sparkles size={14} />
                演示动作
              </button>
              <button className={mode === 'camera' ? 'is-active' : ''} onClick={() => void startCamera()}>
                <Camera size={14} />
                摄像头
              </button>
              <button className={mode === 'upload' ? 'is-active' : ''} onClick={() => fileRef.current?.click()}>
                <Upload size={14} />
                上传视频
              </button>
            </div>
            <div className="pose-control-actions">
              {mode === 'camera' && (
                <button className="pose-icon-action" onClick={flipCamera} title={facing === 'user' ? '切换到后置摄像头' : '切换到前置摄像头'}>
                  <SwitchCamera size={16} />
                </button>
              )}
              <button className="pose-icon-action" onClick={toggleRunning} title={running ? '暂停' : '继续'}>
                {running ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button className="pose-icon-action" onClick={resetSession} title="重置分析">
                <RotateCcw size={16} />
              </button>
            </div>
            <input ref={fileRef} type="file" accept="video/*" hidden onChange={handleFile} />
          </div>

          <div className="pose-stage-tip">
            <Info size={13} />
            <span>
              建议使用<strong>{guide.camera}</strong>，光线充足并穿贴身运动服。检测结果用于动作参考，不替代教练或医疗评估。
            </span>
          </div>
        </section>

        <aside className="pose-analysis-card">
          <div className="pose-analysis-head">
            <div>
              <span className="card-eyebrow">FORM ANALYSIS</span>
              <h2>动作分析</h2>
            </div>
            <span className={`pose-quality-pill is-${tone.tone}`}>
              <span />
              {analysis ? tone.label : '等待动作'}
            </span>
          </div>

          <div className="pose-score-block">
            <ProgressRing
              value={analysis?.score ?? 0}
              size={132}
              stroke={9}
              color={scoreColor}
              track="#EFE8DB"
            >
              <span className="pose-score-value">
                <b>{analysis?.score ?? '—'}</b>
                <small>姿态分</small>
              </span>
            </ProgressRing>
            <div className="pose-score-copy">
              <span>当前相位</span>
              <b>{analysis?.phaseLabel ?? '等待开始'}</b>
              <p>{analysis?.primaryCue ?? '开始动作后，引擎会实时给出调整建议。'}</p>
              <div className="pose-reliability">
                <ShieldCheck size={12} />
                关键点可信度 {analysis?.reliability ?? 0}%
              </div>
            </div>
          </div>

          <div className="pose-metric-grid">
            {(analysis?.metrics ?? []).map((item) => (
              <div className={`pose-metric is-${item.status}`} key={item.id}>
                <span>{item.label}</span>
                <b>{item.value}</b>
                <i />
              </div>
            ))}
            {!analysis && (
              <>
                <div className="pose-metric is-empty"><span>关节角度</span><b>—</b><i /></div>
                <div className="pose-metric is-empty"><span>身体直线</span><b>—</b><i /></div>
                <div className="pose-metric is-empty"><span>左右对称</span><b>—</b><i /></div>
              </>
            )}
          </div>

          <div className="pose-feedback">
            <div className="pose-feedback-head">
              <span>调整建议</span>
              <b>{analysis?.issues.filter((issue) => issue.severity !== 'good').length ?? 0} 项</b>
            </div>
            {analysis?.issues.length ? (
              analysis.issues.map((issue) => (
                <div className={`pose-issue is-${issue.severity}`} key={issue.id}>
                  <span className="pose-issue-icon">
                    {issue.severity === 'bad' ? <AlertTriangle size={14} /> : <Info size={14} />}
                  </span>
                  <div>
                    <b>{issue.title}</b>
                    <p>{issue.detail}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="pose-issue is-good">
                <span className="pose-issue-icon"><Check size={14} /></span>
                <div>
                  <b>{analysis ? '动作整体达标' : '等待开始'}</b>
                  <p>{analysis ? '继续保持动作质量，注意呼吸与节奏。' : '开始演示或上传视频后查看逐项反馈。'}</p>
                </div>
              </div>
            )}
          </div>

          <div className="pose-session-stats">
            <div><span>完成次数</span><b>{reps}<small> 次</small></b></div>
            <div><span>平均分</span><b>{avgScore || '—'}<small>{avgScore ? ' 分' : ''}</small></b></div>
            <div><span>分析帧</span><b>{frames}<small> 帧</small></b></div>
          </div>

          <div className="pose-trend">
            <div><span>本次评分趋势</span><small>实时</small></div>
            <ScoreSparkline scores={scores} />
          </div>
        </aside>
      </div>

      <div className="pose-lower-grid">
        <section className="pose-standard-card">
          <div className="pose-standard-head">
            <div>
              <span className="card-eyebrow">STANDARD</span>
              <h3>{guide.name}达标标准</h3>
            </div>
            <span className="pose-standard-metric">{guide.keyMetric}</span>
          </div>
          <p>{guide.standard}</p>
          <div className="pose-cue-list">
            {guide.cues.map((cue, index) => (
              <span key={cue}><b>{String(index + 1).padStart(2, '0')}</b>{cue}</span>
            ))}
          </div>
        </section>

        <section className="pose-howto-card">
          <div className="pose-howto-head">
            <span className="pose-howto-icon"><Camera size={17} /></span>
            <div>
              <span className="card-eyebrow">CAMERA SETUP</span>
              <h3>拍摄建议</h3>
            </div>
          </div>
          <ul>
            <li><b>机位</b>手机横放，镜头与髋部同高，距离 2–3 米。</li>
            <li><b>取景</b>确保头顶和脚底都在画面内，不要裁切关节。</li>
            <li><b>光线</b>避免背光与宽松衣物，让关节轮廓更清晰。</li>
          </ul>
          <button className="text-link" onClick={() => onNavigate('equipment')}>
            查看动作对应器械
            <ChevronRight size={13} />
          </button>
        </section>

        <section className="pose-privacy-card">
          <span className="pose-privacy-icon"><ShieldCheck size={20} /></span>
          <div>
            <b>隐私优先的本地 AI</b>
            <p>MediaPipe 模型与 WASM 运行在当前浏览器里，视频帧不会发送到服务器。关闭页面后视频即释放。</p>
          </div>
        </section>
      </div>
    </div>
  )
}
