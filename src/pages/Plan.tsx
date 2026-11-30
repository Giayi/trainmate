import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock3,
  Dumbbell,
  Flame,
  Info,
  Loader2,
  PersonStanding,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Timer,
  WandSparkles,
} from 'lucide-react'
import { EQUIPMENT } from '../data'
import { useApp } from '../store'
import {
  calcBMI,
  calcMacros,
  calcTargetCalories,
  planForProfile,
  weekCompletion,
} from '../lib/fitness'
import { requestPlanGeneration, getLLMStatus } from '../services/llm'
import type { Equipment, Goal, Level, PlanDay } from '../types'
import { Modal, PageHeading, ProgressRing, Segmented } from '../components/ui'
import { EquipmentGlyph } from '../components/EquipmentGlyph'

interface PlanProps {
  onStartWorkout: (day: PlanDay) => void
  onOpenEquipment: (equipment: Equipment) => void
}

const GOALS: Goal[] = ['减脂', '增肌', '塑形', '体能']
const LEVELS: Level[] = ['新手', '进阶', '高阶']

export default function Plan({ onStartWorkout, onOpenEquipment }: PlanProps) {
  const { profile, plan, checkins, applyPlan, showToast } = useApp()
  const [week, setWeek] = useState(plan.currentWeek)
  const [expandedDay, setExpandedDay] = useState<string>(plan.days[0]?.id ?? '')
  const [generatorOpen, setGeneratorOpen] = useState(false)
  const weekInfo = weekCompletion(checkins, plan.daysPerWeek)
  const macros = calcMacros(profile)
  const targetKcal = calcTargetCalories(profile)
  const totalSets = plan.days.reduce(
    (total, day) => total + day.exercises.reduce((sum, exercise) => sum + exercise.sets, 0),
    0,
  )

  const weekOptions = Array.from({ length: plan.weeks }).map((_, index) => ({
    value: String(index + 1),
    label: `第 ${index + 1} 周`,
  }))

  return (
    <div className="page plan-page">
      <PageHeading
        eyebrow="TRAINING PROGRAM · AI 周期化计划"
        title="我的训练计划"
        description={`${plan.title} · 根据你的体测、训练经验和恢复情况生成`}
        actions={
          <>
            <button className="btn btn-ghost" onClick={() => setGeneratorOpen(true)}>
              <RefreshCw size={16} />
              调整计划
            </button>
            <button className="btn btn-accent" onClick={() => setGeneratorOpen(true)}>
              <WandSparkles size={17} />
              让 AI 重新生成
            </button>
          </>
        }
      />

      <section className="plan-hero">
        <span className="plan-hero-orbit plan-hero-orbit--one" />
        <span className="plan-hero-orbit plan-hero-orbit--two" />
        <div className="plan-hero-main">
          <div className="plan-hero-top">
            <span className="plan-badge">
              <Sparkles size={13} />
              AI 已生成 · {plan.source === 'llm' ? '大模型' : '策略引擎'}
            </span>
            <span className="plan-week">第 {week} / {plan.weeks} 周</span>
          </div>
          <h2>{plan.title}</h2>
          <p>{plan.subtitle}</p>
          <div className="plan-tags">
            <span>{profile.goal}</span>
            <span>{plan.level}</span>
            <span>{plan.equipmentAccess}</span>
            <span>每次 {profile.sessionMinutes} 分钟</span>
          </div>
          <div className="plan-progress">
            <div className="plan-progress-copy">
              <span>周期进度</span>
              <b>{Math.round((week / plan.weeks) * 100)}%</b>
            </div>
            <div className="plan-progress-track">
              <span style={{ width: `${(week / plan.weeks) * 100}%` }} />
            </div>
          </div>
        </div>
        <div className="plan-hero-stats">
          <ProgressRing value={(week / plan.weeks) * 100} size={112} stroke={8} color="var(--lime)" track="rgba(255,255,255,.14)">
            <span className="plan-ring-label">
              <b>{week}</b>
              <small>WEEK</small>
            </span>
          </ProgressRing>
          <div className="plan-stat-grid">
            <div>
              <span>每周训练</span>
              <b>{plan.daysPerWeek}<small>次</small></b>
            </div>
            <div>
              <span>本周完成</span>
              <b>{weekInfo.done}<small>次</small></b>
            </div>
            <div>
              <span>计划总组数</span>
              <b>{totalSets}<small>组</small></b>
            </div>
            <div>
              <span>每日蛋白</span>
              <b>{macros.protein}<small>g</small></b>
            </div>
          </div>
        </div>
      </section>

      <div className="plan-toolbar">
        <div className="week-switcher">
          {weekOptions.map((option) => (
            <button
              key={option.value}
              className={Number(option.value) === week ? 'is-active' : ''}
              onClick={() => setWeek(Number(option.value))}
            >
              {option.label}
              {Number(option.value) === plan.currentWeek && <span className="week-switcher-dot" />}
            </button>
          ))}
        </div>
        <div className="plan-toolbar-note">
          <Info size={14} />
          第 {week} 周 · 建议训练间隔至少 24 小时
        </div>
      </div>

      <div className="plan-layout">
        <div className="plan-days">
          {plan.days.map((day, index) => {
            const expanded = expandedDay === day.id
            const mainExercises = day.exercises.filter((exercise) => exercise.section === '主训练')
            const isToday = index === 0
            const equipmentIds = Array.from(
              new Set(
                mainExercises
                  .filter((exercise) => exercise.equipmentName !== '徒手')
                  .map((exercise) => exercise.equipmentId),
              ),
            ).slice(0, 3)
            const dayEquipment = equipmentIds
              .map((id) => EQUIPMENT.find((item) => item.id === id))
              .filter((item): item is Equipment => Boolean(item))
            return (
              <section className={`day-card ${expanded ? 'is-expanded' : ''}`} key={day.id}>
                <button className="day-card-head" onClick={() => setExpandedDay(expanded ? '' : day.id)}>
                  <div className="day-index">
                    <span>DAY</span>
                    <b>{String(day.index).padStart(2, '0')}</b>
                  </div>
                  <div className="day-title">
                    <div className="day-meta">
                      <span>{day.weekday}</span>
                      {isToday && <span className="today-label">推荐今天</span>}
                      {day.completed && (
                        <span className="completed-label">
                          <Check size={11} />
                          已完成
                        </span>
                      )}
                    </div>
                    <h3>{day.title}</h3>
                    <p>{day.subtitle}</p>
                  </div>
                  <div className="day-quick-stats">
                    <span>
                      <Clock3 size={14} />
                      {day.duration}′
                    </span>
                    <span>
                      <Flame size={14} />
                      {day.kcal}
                    </span>
                    <span className={`intensity intensity--${day.intensity.replace('中高', 'midhigh')}`}>{day.intensity}强度</span>
                  </div>
                  <ChevronDown size={20} className={`day-chevron ${expanded ? 'is-up' : ''}`} />
                </button>

                {expanded && (
                  <div className="day-card-body">
                    <div className="day-body-head">
                      <span>{mainExercises.length} 个主训练动作</span>
                      <span>建议 RPE 7–8</span>
                      <button className="btn btn-dark btn-sm" onClick={() => onStartWorkout(day)}>
                        <Play size={14} fill="currentColor" />
                        开始这次训练
                      </button>
                    </div>

                    {(['热身', '主训练', '放松'] as const).map((section) => {
                      const items = day.exercises.filter((exercise) => exercise.section === section)
                      if (!items.length) return null
                      return (
                        <div className="exercise-section" key={section}>
                          <div className="exercise-section-label">
                            <span>{section}</span>
                            <i />
                          </div>
                          <div className="exercise-table">
                            {items.map((exercise, itemIndex) => {
                              const equipment = EQUIPMENT.find((item) => item.id === exercise.equipmentId)
                              return (
                                <div className="exercise-row" key={`${day.id}-${exercise.id}`}>
                                  <span className="exercise-row-index">
                                    {section === '主训练' ? String(itemIndex + 1).padStart(2, '0') : '·'}
                                  </span>
                                  <div className="exercise-row-name">
                                    <b>{exercise.name}</b>
                                    <small>{exercise.en}</small>
                                    <div className="exercise-cues">
                                      {exercise.cues.slice(0, 2).map((cue) => (
                                        <span key={cue}>{cue}</span>
                                      ))}
                                    </div>
                                  </div>
                                  <div className="exercise-row-sets">
                                    <b>{exercise.sets}</b>
                                    <span>组</span>
                                    <i>×</i>
                                    <b>{exercise.reps}</b>
                                  </div>
                                  <div className="exercise-row-rest">
                                    <Timer size={14} />
                                    {exercise.restSec ? `${exercise.restSec}s` : '—'}
                                  </div>
                                  {exercise.equipmentName === '徒手' ? (
                                    <span className="equipment-chip equipment-chip--static">
                                      <PersonStanding size={13} />
                                      徒手
                                    </span>
                                  ) : (
                                    <button
                                      className="equipment-chip"
                                      onClick={() => equipment && onOpenEquipment(equipment)}
                                      title="查看器械使用方法"
                                    >
                                      <Dumbbell size={13} />
                                      {exercise.equipmentName}
                                      <ArrowUpRight size={12} />
                                    </button>
                                  )}
                                  <div className="exercise-caution" title={exercise.caution}>
                                    <ShieldAlert size={15} />
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}

                    {dayEquipment.length > 0 && (
                      <div className="day-equipment">
                        <div className="day-equipment-head">
                          <span>
                            <Dumbbell size={15} />
                            今日器械准备
                          </span>
                          <b>点击查看完整使用方法和注意事项</b>
                        </div>
                        <div className="day-equipment-list">
                          {dayEquipment.map((item) => (
                            <button key={item.id} onClick={() => onOpenEquipment(item)}>
                              <span
                                className="day-equipment-icon"
                                style={{
                                  background: `color-mix(in srgb, ${item.accent} 38%, #fff)`,
                                  color: `color-mix(in srgb, ${item.accent} 62%, #1c1a14)`,
                                }}
                              >
                                <EquipmentGlyph name={item.glyph} size={19} strokeWidth={2.2} />
                              </span>
                              <span className="day-equipment-copy">
                                <b>{item.name}</b>
                                <small>
                                  <ShieldAlert size={11} />
                                  {item.cautions[0]}
                                </small>
                              </span>
                              <ArrowUpRight size={14} />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="day-tip">
                      <span className="day-tip-icon">
                        <Sparkles size={16} />
                      </span>
                      <p>
                        <b>动作要点</b>
                        {day.exercises.find((exercise) => exercise.section === '主训练')?.caution}
                      </p>
                      <button className="text-link" onClick={() => setGeneratorOpen(true)}>
                        调整强度
                        <ArrowUpRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )
          })}
        </div>

        <aside className="plan-side">
          <section className="card ai-plan-note">
            <div className="ai-plan-note-head">
              <span className="ai-orb ai-orb--small">
                <Sparkles size={18} />
              </span>
              <div>
                <span className="card-eyebrow">COACH NOTES</span>
                <h3>小燃的训练建议</h3>
              </div>
            </div>
            <p>{plan.aiNote}</p>
            <div className="ai-plan-read">
              <span>
                <Check size={13} />
                已结合 BMI {calcBMI(profile.height, profile.weight).toFixed(1)}
              </span>
              <span>
                <Check size={13} />
                已读取最近 {checkins.length} 次打卡
              </span>
              <span>
                <Check size={13} />
                已避开「{profile.injury || '无'}」相关风险动作
              </span>
            </div>
            <button className="btn btn-ghost btn-block" onClick={() => setGeneratorOpen(true)}>
              <RefreshCw size={15} />
              调整目标与频率
            </button>
          </section>

          <section className="card nutrition-target-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">DAILY TARGET</span>
                <h3>营养目标</h3>
              </div>
              <span className="soft-tag">{profile.goal}</span>
            </div>
            <div className="nutrition-kcal">
              <b>{targetKcal.toLocaleString()}</b>
              <span>kcal / day</span>
            </div>
            <div className="nutrition-target-row">
              <span>蛋白质</span>
              <b>{macros.protein} g</b>
            </div>
            <div className="nutrition-target-row">
              <span>碳水</span>
              <b>{macros.carbs} g</b>
            </div>
            <div className="nutrition-target-row">
              <span>脂肪</span>
              <b>{macros.fat} g</b>
            </div>
            <div className="nutrition-target-row">
              <span>饮水</span>
              <b>{(macros.water / 1000).toFixed(1)} L</b>
            </div>
          </section>

          <section className="card plan-principles">
            <span className="card-eyebrow">HOW IT WORKS</span>
            <h3>这份计划如何生成</h3>
            <ol>
              <li>
                <span>01</span>
                <p>读取你的身高、体重、性别、年龄与 BMI，估算基础代谢。</p>
              </li>
              <li>
                <span>02</span>
                <p>结合目标、训练经验与每周可训练天数，匹配周期化模板。</p>
              </li>
              <li>
                <span>03</span>
                <p>根据伤病与器械条件替换风险动作，并标注器械使用注意事项。</p>
              </li>
            </ol>
            <p className="plan-disclaimer">计划为健康管理建议，不替代医疗诊断。</p>
          </section>
        </aside>
      </div>

      <PlanGenerator
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onApply={(newPlan) => {
          applyPlan(newPlan)
          setGeneratorOpen(false)
          setWeek(1)
          setExpandedDay(newPlan.days[0]?.id ?? '')
          showToast('新计划已生成', `${newPlan.daysPerWeek} 练/周 · ${newPlan.title}，已同步到你的训练日历。`, 'success')
        }}
      />
    </div>
  )
}

function PlanGenerator({
  open,
  onClose,
  onApply,
}: {
  open: boolean
  onClose: () => void
  onApply: (plan: ReturnType<typeof planForProfile>) => void
}) {
  const { profile, showToast } = useApp()
  const [goal, setGoal] = useState<Goal>(profile.goal)
  const [daysPerWeek, setDaysPerWeek] = useState(profile.daysPerWeek)
  const [equipmentAccess, setEquipmentAccess] = useState(profile.equipmentAccess)
  const [level, setLevel] = useState<Level>(profile.level)
  const [sessionMinutes, setSessionMinutes] = useState(profile.sessionMinutes)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const llm = getLLMStatus()

  useEffect(() => {
    if (open) {
      setGoal(profile.goal)
      setDaysPerWeek(profile.daysPerWeek)
      setEquipmentAccess(profile.equipmentAccess)
      setLevel(profile.level)
      setSessionMinutes(profile.sessionMinutes)
      setLoading(false)
      setStep(0)
    }
  }, [open, profile])

  useEffect(() => {
    if (!loading) return
    const timer = window.setInterval(() => setStep((current) => Math.min(3, current + 1)), 420)
    return () => window.clearInterval(timer)
  }, [loading])

  const preview = useMemo(
    () => planForProfile(profile, { goal, daysPerWeek, equipmentAccess, level, sessionMinutes }),
    [profile, goal, daysPerWeek, equipmentAccess, level, sessionMinutes],
  )

  const generate = async () => {
    setLoading(true)
    setStep(0)
    try {
      const result = await requestPlanGeneration(preview)
      onApply(result.plan)
    } catch {
      showToast('生成失败', '请稍后再试，或恢复演示数据。', 'warning')
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={loading ? () => undefined : onClose} size="lg" hideClose={loading}>
      <div className="generator">
        <div className="generator-head">
          <span className="generator-icon">
            <WandSparkles size={22} />
          </span>
          <div>
            <p className="eyebrow">AI PLAN BUILDER</p>
            <h2>重新生成训练计划</h2>
            <p>调整你的目标与训练条件，小燃会重新编排 4 周训练周期。</p>
          </div>
        </div>

        {loading ? (
          <div className="generator-loading">
            <div className="generator-loader">
              <Loader2 size={34} className="spin" />
              <span />
              <span />
            </div>
            <h3>正在为{profile.name}编排计划</h3>
            <div className="generator-steps">
              {['分析体测数据与 BMI', '匹配训练目标与器械条件', '替换风险动作并安排负荷', '生成器械使用提示与饮食目标'].map(
                (item, index) => (
                  <div key={item} className={index <= step ? 'is-done' : ''}>
                    <span>{index < step ? <Check size={13} /> : index === step ? <Loader2 size={13} className="spin" /> : index + 1}</span>
                    {item}
                  </div>
                ),
              )}
            </div>
            <p className="generator-engine">
              {llm.connected ? `正在调用 ${llm.model}` : '本地策略引擎 · 离线演示模式'}
            </p>
          </div>
        ) : (
          <>
            <div className="generator-body">
              <div className="form-block">
                <label className="form-label">主要目标</label>
                <div className="option-chips">
                  {GOALS.map((item) => (
                    <button key={item} className={goal === item ? 'is-active' : ''} onClick={() => setGoal(item)}>
                      {item}
                      {goal === item && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-block">
                  <label className="form-label">每周训练</label>
                  <Segmented
                    options={[3, 4, 5].map((n) => ({ value: String(n), label: `${n} 次` }))}
                    value={String(daysPerWeek)}
                    onChange={(value) => setDaysPerWeek(Number(value))}
                  />
                </div>
                <div className="form-block">
                  <label className="form-label">单次时长</label>
                  <Segmented
                    options={[30, 45, 60].map((n) => ({ value: String(n), label: `${n} 分钟` }))}
                    value={String(sessionMinutes)}
                    onChange={(value) => setSessionMinutes(Number(value))}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-block">
                  <label className="form-label">训练经验</label>
                  <Segmented
                    options={LEVELS.map((item) => ({ value: item, label: item }))}
                    value={level}
                    onChange={setLevel}
                  />
                </div>
                <div className="form-block">
                  <label className="form-label">器械条件</label>
                  <Segmented
                    options={['健身房', '居家器械', '徒手'].map((item) => ({ value: item, label: item }))}
                    value={equipmentAccess}
                    onChange={(value) => setEquipmentAccess(value as typeof equipmentAccess)}
                  />
                </div>
              </div>

              <div className="form-block">
                <label className="form-label">
                  补充需求 <span>选填</span>
                </label>
                <textarea
                  className="form-textarea"
                  placeholder="例如：右膝偶尔不适，希望避免跳跃；下个月有婚礼……"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>

              <div className="generator-preview">
                <div>
                  <span>生成预览</span>
                  <b>{preview.title}</b>
                  <p>
                    {preview.daysPerWeek} 练/周 · {sessionMinutes} 分钟 · {preview.days.map((day) => day.focus.split(' · ')[0]).join(' / ')}
                  </p>
                </div>
                <div className="preview-metric">
                  <span>预计周消耗</span>
                  <b>{preview.days.reduce((sum, day) => sum + day.kcal, 0)}<small> kcal</small></b>
                </div>
              </div>

              <div className="generator-notice">
                <ShieldAlert size={16} />
                <p>
                  当前{llm.connected ? '已接入大模型接口' : '为本地策略引擎演示'}。接入模型后，补充需求会作为提示词参与计划生成；所有计划仍需经过动作风险校验。
                </p>
              </div>
            </div>

            <div className="generator-foot">
              <span>
                <Info size={14} />
                重新生成会覆盖当前训练计划，打卡记录不会丢失
              </span>
              <div>
                <button className="btn btn-ghost" onClick={onClose}>
                  取消
                </button>
                <button className="btn btn-accent" onClick={generate}>
                  <Sparkles size={16} />
                  生成我的计划
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
