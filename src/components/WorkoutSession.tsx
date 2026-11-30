import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Dumbbell,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
  Timer,
  X,
} from 'lucide-react'
import { EQUIPMENT } from '../data'
import { useApp } from '../store'
import type { PlanDay } from '../types'
import { EquipmentGlyph } from './EquipmentGlyph'

interface WorkoutSessionProps {
  day: PlanDay | null
  onClose: () => void
  onDone: (destination: 'checkin' | 'home') => void
}

function formatClock(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function WorkoutSession({ day, onClose, onDone }: WorkoutSessionProps) {
  const { completeWorkout, showToast } = useApp()
  const [index, setIndex] = useState(0)
  const [completedSets, setCompletedSets] = useState<Record<string, boolean>>({})
  const [rest, setRest] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [finished, setFinished] = useState(false)
  const finishedRef = useRef(false)
  const startRef = useRef(Date.now())
  const exercise = day?.exercises[index]
  const totalSets = useMemo(
    () => day?.exercises.reduce((sum, item) => sum + item.sets, 0) ?? 0,
    [day],
  )
  const doneSets = Object.values(completedSets).filter(Boolean).length
  const progress = totalSets ? Math.round((doneSets / totalSets) * 100) : 0
  const equipment = EQUIPMENT.find((item) => item.id === exercise?.equipmentId)

  useEffect(() => {
    if (!day) return
    setIndex(0)
    setCompletedSets({})
    setRest(0)
    setElapsed(0)
    setPaused(false)
    setFinished(false)
    finishedRef.current = false
    startRef.current = Date.now()
  }, [day])

  useEffect(() => {
    if (!day || paused || finished) return
    const timer = window.setInterval(() => {
      setElapsed((value) => value + 1)
      setRest((value) => (value > 0 ? value - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [day, paused, finished])

  useEffect(() => {
    if (!day) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [day])

  if (!day || !exercise) return null

  const toggleSet = (setNumber: number) => {
    const key = `${exercise.id}-${setNumber}`
    const isDone = completedSets[key]
    setCompletedSets((current) => ({ ...current, [key]: !isDone }))
    if (!isDone && exercise.restSec > 0) {
      setRest(exercise.restSec)
    }
  }

  const changeIndex = (next: number) => {
    setIndex(Math.max(0, Math.min(day.exercises.length - 1, next)))
    setRest(0)
  }

  const finish = () => {
    if (finishedRef.current) return
    finishedRef.current = true
    const minutes = Math.max(1, Math.round((Date.now() - startRef.current) / 60000))
    completeWorkout(day.id, minutes, day.kcal)
    setFinished(true)
    setPaused(true)
    showToast('训练已记录', `${doneSets} / ${totalSets} 组 · ${minutes} 分钟，已同步到今日打卡。`, 'success')
  }

  const finishMinutes = Math.max(1, Math.round((Date.now() - startRef.current) / 60000))

  return createPortal(
    <div className="workout-overlay">
      <header className="workout-header">
        <div className="workout-header-left">
          <span className="workout-brand">
            <span className="brand-mark brand-mark--small">练</span>
            训练模式
          </span>
          <span className="workout-header-divider" />
          <span className="workout-session-title">{day.title}</span>
        </div>
        <div className="workout-header-right">
          <span className="workout-clock">
            <Clock3 size={15} />
            {formatClock(elapsed)}
          </span>
          <button className="workout-pause" onClick={() => setPaused(!paused)}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
            {paused ? '继续' : '暂停'}
          </button>
          <button className="workout-close" onClick={onClose} aria-label="退出训练">
            <X size={19} />
          </button>
        </div>
      </header>

      <div className="workout-progress">
        <span style={{ width: `${finished ? 100 : progress}%` }} />
      </div>

      {finished ? (
        <div className="workout-complete">
          <span className="complete-burst complete-burst--one" />
          <span className="complete-burst complete-burst--two" />
          <div className="complete-check">
            <Check size={44} />
          </div>
          <p className="eyebrow">SESSION COMPLETE</p>
          <h1>今天也没有放过自己。</h1>
          <p className="complete-subtitle">
            {day.title} 已完成，训练数据已经写入你的打卡记录。小燃会根据这次 RPE 调整下一次负荷。
          </p>
          <div className="complete-stats">
            <div>
              <span>训练时长</span>
              <b>{finishMinutes}<small> 分钟</small></b>
            </div>
            <div>
              <span>完成组数</span>
              <b>{doneSets}<small> / {totalSets}</small></b>
            </div>
            <div>
              <span>预计消耗</span>
              <b>{day.kcal}<small> kcal</small></b>
            </div>
          </div>
          <div className="complete-note">
            <Sparkles size={17} />
            <p>
              <b>小燃的记录</b>
              今天的主训练质量不错。接下来 30 分钟内补充 20–30g 蛋白质和 300–500ml 水，效果更好。
            </p>
          </div>
          <div className="complete-actions">
            <button className="btn btn-light" onClick={() => onDone('home')}>
              返回首页
            </button>
            <button className="btn btn-accent" onClick={() => onDone('checkin')}>
              去完成今日打卡
              <ArrowRight size={16} />
            </button>
          </div>
          <p className="complete-disclaimer">训练数据仅作健康管理参考，如有不适请停止训练并咨询专业人士。</p>
        </div>
      ) : (
        <>
          <main className="workout-layout">
            <section className="workout-main">
              <div className="workout-main-top">
                <div className="workout-step-tag">
                  <span>{exercise.section}</span>
                  <b>{String(index + 1).padStart(2, '0')} / {String(day.exercises.length).padStart(2, '0')}</b>
                </div>
                <span className="workout-target">
                  <Dumbbell size={14} />
                  {exercise.targetMuscles.join(' · ')}
                </span>
              </div>

              <h1>{exercise.name}</h1>
              <p className="workout-en">{exercise.en}</p>

              <div className="workout-visual">
                <span className="workout-visual-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="workout-visual-orbit" />
                <span className="workout-visual-orbit workout-visual-orbit--two" />
                <div className="workout-visual-glyph">
                  <EquipmentGlyph name={equipment?.glyph ?? 'dumbbell'} size={170} strokeWidth={1.2} />
                </div>
                <div className="workout-visual-equipment">
                  <span>{equipment?.category ?? '器械'}</span>
                  <b>{exercise.equipmentName}</b>
                </div>
                <span className="workout-visual-tempo">
                  <Timer size={14} />
                  节奏 {exercise.tempo}
                </span>
              </div>

              <div className="workout-cues">
                {exercise.cues.map((cue, cueIndex) => (
                  <div key={cue}>
                    <span>{String(cueIndex + 1).padStart(2, '0')}</span>
                    <p>{cue}</p>
                  </div>
                ))}
              </div>

              <div className="workout-sequence">
                <div className="workout-sequence-head">
                  <span>本次流程</span>
                  <b>{doneSets} / {totalSets} 组已完成</b>
                </div>
                <div className="workout-sequence-grid">
                  {day.exercises.map((item, itemIndex) => {
                    const exerciseDone = Object.keys(completedSets).some(
                      (key) => key.startsWith(`${item.id}-`) && completedSets[key],
                    )
                    return (
                      <button
                        key={item.id}
                        className={`${itemIndex === index ? 'is-current' : ''} ${exerciseDone ? 'is-done' : ''}`}
                        onClick={() => changeIndex(itemIndex)}
                      >
                        <span>{String(itemIndex + 1).padStart(2, '0')}</span>
                        <div>
                          <b>{item.name}</b>
                          <small>{item.section} · {item.sets} 组</small>
                        </div>
                        {exerciseDone && <Check size={13} />}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="workout-coach-tip">
                <Sparkles size={17} />
                <p>
                  <b>小燃的节奏提示</b>
                  今天的目标不是每组力竭，而是在动作标准的前提下完成全部组数。最后两组保留 1–2 次余力，组间呼吸恢复后再开始。
                </p>
              </div>
            </section>

            <aside className="workout-panel">
              <div className="workout-panel-head">
                <span className="card-eyebrow">SET TRACKER</span>
                <div>
                  <h2>{exercise.sets} 组 × {exercise.reps}</h2>
                  <span>组间休息 {exercise.restSec || 0} 秒</span>
                </div>
              </div>

              <p className="set-hint">点击圆点记录完成组数</p>
              <div className="set-dots">
                {Array.from({ length: exercise.sets }).map((_, setIndex) => {
                  const done = completedSets[`${exercise.id}-${setIndex + 1}`]
                  return (
                    <button
                      key={setIndex}
                      className={done ? 'is-done' : ''}
                      onClick={() => toggleSet(setIndex + 1)}
                      aria-label={`第 ${setIndex + 1} 组`}
                    >
                      <span>{done ? <Check size={23} /> : setIndex + 1}</span>
                      <small>{done ? '完成' : '第 ' + (setIndex + 1) + ' 组'}</small>
                    </button>
                  )
                })}
              </div>

              {rest > 0 ? (
                <div className="rest-timer">
                  <div className="rest-timer-head">
                    <span>
                      <Timer size={15} />
                      组间休息
                    </span>
                    <button onClick={() => setRest(0)}>跳过</button>
                  </div>
                  <b>{formatClock(rest)}</b>
                  <div className="rest-timer-track">
                    <span style={{ width: `${(rest / Math.max(1, exercise.restSec)) * 100}%` }} />
                  </div>
                  <p>调整呼吸，下一组保持动作质量。</p>
                </div>
              ) : (
                <div className="rest-placeholder">
                  <Timer size={17} />
                  <span>完成一组后自动开始休息计时</span>
                </div>
              )}

              <div className="workout-caution">
                <ShieldAlert size={18} />
                <div>
                  <b>动作提醒</b>
                  <p>{exercise.caution}</p>
                </div>
              </div>

              <div className="workout-set-summary">
                <div>
                  <span>本次已完成</span>
                  <b>{doneSets} / {totalSets} 组</b>
                </div>
                <div>
                  <span>动作进度</span>
                  <b>{progress}%</b>
                </div>
              </div>

              <button className="btn btn-accent btn-block workout-done-button" onClick={finish}>
                <Check size={17} />
                完成训练并保存
              </button>
            </aside>
          </main>

          <footer className="workout-footer">
            <button className="workout-nav" onClick={() => changeIndex(index - 1)} disabled={index === 0}>
              <ArrowLeft size={17} />
              上一个
            </button>
            <div className="workout-footer-progress">
              {day.exercises.map((item, itemIndex) => (
                <button
                  key={item.id}
                  className={`${itemIndex === index ? 'is-active' : ''} ${item.section === '主训练' ? 'is-main' : ''}`}
                  onClick={() => changeIndex(itemIndex)}
                  aria-label={item.name}
                />
              ))}
            </div>
            {index < day.exercises.length - 1 ? (
              <button className="workout-nav workout-nav--next" onClick={() => changeIndex(index + 1)}>
                下一个动作
                <ArrowRight size={17} />
              </button>
            ) : (
              <button className="workout-nav workout-nav--next" onClick={finish}>
                完成训练
                <Check size={17} />
              </button>
            )}
          </footer>
        </>
      )}
    </div>,
    document.body,
  )
}
