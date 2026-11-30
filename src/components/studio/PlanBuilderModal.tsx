import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  ClipboardList,
  Dumbbell,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import { getLLMStatus, requestPlanGeneration } from '../../services/llm'
import { planForProfile } from '../../lib/fitness'
import { useApp } from '../../store'
import type { CoachStudent, EquipmentAccess, Goal, Level, TrainingPlan } from '../../types'
import { Modal, Segmented } from '../ui'

interface PlanBuilderModalProps {
  student: CoachStudent | null
  onClose: () => void
  currentPlan?: TrainingPlan
}

const GOALS: Goal[] = ['减脂', '增肌', '塑形', '体能']
const LEVELS: Level[] = ['新手', '进阶', '高阶']
const EQUIPMENT_OPTIONS: EquipmentAccess[] = ['健身房', '居家器械', '徒手']

export function PlanBuilderModal({ student, onClose, currentPlan }: PlanBuilderModalProps) {
  const { setStudentPlan, addCoachNotification, showToast } = useApp()
  const [goal, setGoal] = useState<Goal>('减脂')
  const [daysPerWeek, setDaysPerWeek] = useState(4)
  const [sessionMinutes, setSessionMinutes] = useState(45)
  const [level, setLevel] = useState<Level>('进阶')
  const [equipmentAccess, setEquipmentAccess] = useState<EquipmentAccess>('健身房')
  const [focus, setFocus] = useState('')
  const [step, setStep] = useState<'form' | 'generating' | 'preview'>('form')
  const [plan, setPlan] = useState<TrainingPlan | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [notify, setNotify] = useState(true)
  const [tick, setTick] = useState(0)
  const llm = getLLMStatus()

  useEffect(() => {
    if (!student) return
    setGoal(student.profile.goal)
    setDaysPerWeek(student.profile.daysPerWeek)
    setSessionMinutes(student.profile.sessionMinutes)
    setLevel(student.profile.level)
    setEquipmentAccess(student.profile.equipmentAccess)
    setFocus('')
    setStep('form')
    setPlan(null)
    setPublishing(false)
    setNotify(true)
    setTick(0)
  }, [student])

  useEffect(() => {
    if (step !== 'generating') return
    const timer = window.setInterval(() => setTick((value) => Math.min(3, value + 1)), 380)
    return () => window.clearInterval(timer)
  }, [step])

  if (!student) return null

  const generate = async () => {
    setStep('generating')
    setTick(0)
    const draft = planForProfile(student.profile, {
      goal,
      daysPerWeek,
      sessionMinutes,
      level,
      equipmentAccess,
    })
    const result = await requestPlanGeneration(draft)
    setPlan(result.plan)
    setStep('preview')
  }

  const publish = () => {
    if (!plan) return
    setPublishing(true)
    const publishedPlan = focus.trim()
      ? { ...plan, aiNote: `教练重点：${focus.trim()}。${plan.aiNote}` }
      : plan
    window.setTimeout(() => {
      setStudentPlan(student.id, publishedPlan)
      if (notify) {
        addCoachNotification({
          id: `cn-${Date.now()}`,
          studentIds: [student.id],
          title: '你的新训练计划已发布',
          content: `已为你更新「${plan.title}」，每周 ${plan.daysPerWeek} 练，单次约 ${sessionMinutes} 分钟。${focus ? `本周期重点：${focus}。` : ''}请先查看计划，训练后记录 RPE 和体重。`,
          channel: '站内',
          template: '计划更新',
          status: 'sent',
          createdAt: new Date().toISOString(),
          readRate: 0,
        })
      }
      setPublishing(false)
      showToast(
        '计划已发布',
        `${student.name} · ${plan.title}${notify ? '，已同步发送站内通知。' : '。'}`,
        'success',
      )
      onClose()
    }, 650)
  }

  return (
    <Modal open={Boolean(student)} onClose={step === 'generating' ? () => undefined : onClose} size="lg" hideClose={step === 'generating'}>
      <div className="plan-builder">
        <div className="studio-modal-head">
          <span className="studio-modal-icon">
            <WandSparkles size={20} />
          </span>
          <div>
            <p className="eyebrow">STUDENT PLAN BUILDER</p>
            <h2>为 {student.name} 生成训练计划</h2>
            <p>结合身体档案、伤病史与教练重点，生成 4 周周期化计划。</p>
          </div>
          <span className="builder-student-chip">
            <span style={{ background: student.accent }}>{student.initials}</span>
            {student.profile.goal} · {student.profile.level}
          </span>
        </div>

        {step === 'form' && (
          <>
            <div className="plan-builder-body">
              {currentPlan && (
                <div className="current-plan-strip">
                  <span>
                    <ClipboardList size={15} />
                    当前计划
                  </span>
                  <b>{currentPlan.title}</b>
                  <small>{currentPlan.daysPerWeek} 练 / 周 · 每次 {student.profile.sessionMinutes} 分钟</small>
                </div>
              )}

              <div className="form-block">
                <label className="form-label">训练目标</label>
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
                    options={EQUIPMENT_OPTIONS.map((item) => ({ value: item, label: item }))}
                    value={equipmentAccess}
                    onChange={setEquipmentAccess}
                  />
                </div>
              </div>

              <div className="builder-focus-row">
                <div className="form-block">
                  <label className="form-label">本周期教练重点 <span>选填</span></label>
                  <textarea
                    className="form-textarea"
                    value={focus}
                    onChange={(event) => setFocus(event.target.value)}
                    placeholder="例如：优先改善右膝单腿稳定性，暂缓跳跃；每周增加一次坡度走……"
                  />
                </div>
                <div className="builder-injury-card">
                  <ShieldAlert size={16} />
                  <div>
                    <b>需要规避</b>
                    <p>{student.profile.injury === '无' ? '暂无明确伤病限制' : student.profile.injury}</p>
                    <small>发布前请再次确认动作风险</small>
                  </div>
                </div>
              </div>

              <div className="builder-engine-note">
                <Sparkles size={15} />
                <span>
                  {llm.connected ? `将调用 ${llm.model}` : '当前使用本地策略引擎生成'}。发布后学员端计划会立即更新。
                </span>
              </div>
            </div>

            <div className="studio-modal-foot">
              <span>
                <Dumbbell size={13} />
                {student.profile.height}cm · {student.profile.weight}kg · 目标 {student.profile.goal}
              </span>
              <div>
                <button className="btn btn-ghost" onClick={onClose}>
                  取消
                </button>
                <button className="btn btn-dark" onClick={generate}>
                  <Sparkles size={15} />
                  生成训练计划
                </button>
              </div>
            </div>
          </>
        )}

        {step === 'generating' && (
          <div className="builder-loading">
            <div className="generator-loader">
              <Loader2 size={30} className="spin" />
              <span />
            </div>
            <h3>正在为 {student.name} 编排 4 周计划</h3>
            <p>读取身体档案 · 匹配伤病限制 · 安排训练与器械</p>
            <div className="builder-loading-steps">
              {['分析 BMI 与训练经验', '安排每周训练结构', '校验伤病与器械条件', '生成营养与恢复建议'].map(
                (item, index) => (
                  <div key={item} className={index <= tick ? 'is-done' : ''}>
                    <span>{index < tick ? <Check size={12} /> : index + 1}</span>
                    {item}
                  </div>
                ),
              )}
            </div>
          </div>
        )}

        {step === 'preview' && plan && (
          <>
            <div className="builder-preview-head">
              <div>
                <span className="card-eyebrow">PLAN PREVIEW</span>
                <h3>{plan.title}</h3>
                <p>
                  {plan.daysPerWeek} 练 / 周 · {sessionMinutes} 分钟 · 共 {plan.weeks} 周
                </p>
              </div>
              <span className="builder-ready-badge">
                <Check size={13} />
                可发布
              </span>
            </div>

            <div className="builder-preview-days">
              {plan.days.map((day) => (
                <div key={day.id} className="builder-day-row">
                  <span className="builder-day-index">{String(day.index).padStart(2, '0')}</span>
                  <div>
                    <b>{day.title}</b>
                    <p>
                      {day.focus} · {day.exercises.filter((exercise) => exercise.section === '主训练').length} 个主训练动作
                    </p>
                  </div>
                  <span className="builder-day-meta">{day.duration}′ · {day.kcal} kcal</span>
                </div>
              ))}
            </div>

            <div className="builder-preview-note">
              <Sparkles size={16} />
              <p>
                <b>计划逻辑</b>
                {plan.aiNote}
              </p>
            </div>

            <label className="builder-notify">
              <input type="checkbox" checked={notify} onChange={(event) => setNotify(event.target.checked)} />
              <span className="custom-check">{notify && <Check size={12} />}</span>
              <div>
                <b>发布后通知学员</b>
                <p>发送站内消息，包含计划名称、训练频率与教练重点。</p>
              </div>
            </label>

            <div className="studio-modal-foot">
              <button className="btn btn-ghost" onClick={() => setStep('form')}>
                重新调整
              </button>
              <button className="btn btn-accent" onClick={publish} disabled={publishing}>
                {publishing ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
                {publishing ? '发布中…' : '发布给学员'}
                <ArrowRight size={15} />
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
