export interface PoseResults {
  poseLandmarks?: { x: number; y: number; z?: number; visibility?: number }[]
  poseWorldLandmarks?: { x: number; y: number; z?: number; visibility?: number }[]
  segmentationMask?: unknown
  image?: unknown
}

export interface PoseEngine {
  setOptions(options: Record<string, unknown>): Promise<void>
  onResults(callback: (results: PoseResults) => void): void
  send(input: { image: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement }): Promise<void>
  close(): Promise<void>
}

type PoseConstructor = new (options: { locateFile: (file: string) => string }) => PoseEngine

declare global {
  interface Window {
    Pose?: PoseConstructor
  }
}

let scriptPromise: Promise<void> | null = null

export function loadPoseScript(): Promise<void> {
  if (window.Pose) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  const src = `${base}mediapipe/pose/pose.js`
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('姿态模型脚本加载失败')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('姿态模型脚本加载失败'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export async function createPoseEngine(onResults: (results: PoseResults) => void): Promise<PoseEngine> {
  await loadPoseScript()
  if (!window.Pose) throw new Error('当前浏览器不支持 MediaPipe Pose')
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  const engine = new window.Pose({
    locateFile: (file: string) => `${base}mediapipe/pose/${file}`,
  })
  engine.onResults(onResults)
  await engine.setOptions({
    modelComplexity: 0,
    smoothLandmarks: true,
    enableSegmentation: false,
    smoothSegmentation: false,
    minDetectionConfidence: 0.55,
    minTrackingConfidence: 0.55,
    selfieMode: false,
  })
  if ('initialize' in engine && typeof (engine as unknown as { initialize?: () => Promise<void> }).initialize === 'function') {
    await (engine as unknown as { initialize: () => Promise<void> }).initialize()
  }
  return engine
}
