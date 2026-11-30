import { useMemo, useState, type CSSProperties } from 'react'
import {
  Activity,
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Dumbbell,
  HeartPulse,
  MapPin,
  MessageSquare,
  Plus,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingDown,
  WandSparkles,
} from 'lucide-react'
import { estimateBodyFat, getBMIResult, getLastNDays } from '../../lib/fitness'
import type { CoachNotification, CoachSession, CoachStudent, TrainingPlan } from '../../types'
import { Modal } from '../ui'

interface StudentDetailProps {
  student: CoachStudent | null
  plan?: TrainingPlan
  sessions: CoachSession[]
  notifications: CoachNotification[]
  onClose: () => void
  onGeneratePlan: (student: CoachStudent) => void
  onSchedule: (studentId: string) => void
  onNotify: (studentId: string) => void
}

function formatDay(date: string) {
  const d = new Date(`${date}T12:00:00`)
  return `${d.getMonth() + 1}/${d.getDate()} 周${['日', '一', '二', '三', '四', '五', '六'][d.getDay()]}`
}

export default function StudentDetail({
  student,
  plan,
  sessions,
  notifications,
  onClose,
  onGeneratePlan,
  onSchedule,
  onNotify,
}: StudentDetailProps) {
  const [showPlan, setShowPlan] = useState(false)
  const week = useMemo(() => getLastNDays(7), [])
  if (!student) return null

  const bmi = getBMIResult(student.profile.height, student.profile.weight)
  const weightDelta = +(student.profile.weight - student.startWeight).toFixed(1)
  const studentSessions = sessions
    .filter((session) => session.studentId === student.id)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const upcoming = studentSessions.filter((session) => session.status === 'upcoming')
  const studentNotices = notifications.filter((notice) => notice.studentIds.includes(student.id))
  const doneCount = Math.min(
    7,
    Math.max(1, Math.round((student.adherence / 100) * student.profile.daysPerWeek)),
  )

  return (
    <Modal open={Boolean(student)} onClose={onClose} size="xl" panelClassName="student-detail-modal">
      <div className="student-detail">
        <div
          className="student-detail-hero"
          style={{ '--student-accent': student.accent } as CSSProperties}
        >
          <span className="student-hero-glow" />
          <div className="student-hero-avatar">
            <span>{student.initials}</span>
            <i />
          </div>
          <div className="student-hero-copy">
            <div className="student-hero-name">
              <h2>{student.name}</h2>
              <span className={`student-status student-status--${student.status}`}>
                {student.status === 'active' ? '活跃学员' : student.status === 'attention' ? '需要关注' : '已暂停'}
              </span>
            </div>
            <p>
              {student.profile.goal} · {student.profile.level} · {student.profile.daysPerWeek} 练/周
            </p>
            <div className="student-hero-tags">
              {student.focus.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
              <span>
                <MapPin size={11} />
                {student.city}
              </span>
            </div>
          </div>
          <div className="student-hero-actions">
            <button className="btn btn-light btn-sm" onClick={() => onNotify(student.id)}>
              <BellRing size={14} />
              发通知
            </button>
            <button className="btn btn-accent btn-sm" onClick={() => onSchedule(student.id)}>
              <CalendarDays size={14} />
              排课
            </button>
          </div>
        </div>

        <div className="student-detail-body">
          <div className="student-detail-main">
            <div className="student-metric-row">
              <div>
                <span>BMI</span>
                <b>{bmi.value.toFixed(1)}</b>
                <small className={`metric-tone metric-tone--${bmi.tone}`}>{bmi.label}</small>
              </div>
              <div>
                <span>当前体重</span>
                <b>{student.profile.weight}<small>kg</small></b>
                <small className={weightDelta <= 0 ? 'metric-down' : 'metric-up'}>
                  <TrendingDown size={11} />
                  {weightDelta > 0 ? '+' : ''}{weightDelta}kg
                </small>
              </div>
              <div>
                <span>体脂估算</span>
                <b>{estimateBodyFat(student.profile).toFixed(1)}<small>%</small></b>
                <small>估算值</small>
              </div>
              <div>
                <span>依从性</span>
                <b>{student.adherence}<small>%</small></b>
                <small>{student.checkinCount} 次打卡</small>
              </div>
            </div>

            <div className="student-detail-grid">
              <section className="student-section">
                <div className="student-section-head">
                  <span>01</span>
                  <div>
                    <h3>身体档案</h3>
                    <p>用于训练与营养计划</p>
                  </div>
                </div>
                <div className="student-data-grid">
                  <div><span>性别</span><b>{student.profile.gender === 'female' ? '女' : '男'}</b></div>
                  <div><span>年龄</span><b>{student.profile.age} 岁</b></div>
                  <div><span>身高</span><b>{student.profile.height} cm</b></div>
                  <div><span>目标体重</span><b>{student.profile.targetWeight} kg</b></div>
                  <div><span>体型</span><b>{student.profile.bodyType}</b></div>
                  <div><span>器械条件</span><b>{student.profile.equipmentAccess}</b></div>
                </div>
                <div className="student-injury">
                  <ShieldAlert size={15} />
                  <div>
                    <span>伤病 / 限制</span>
                    <b>{student.profile.injury === '无' ? '无明确限制' : student.profile.injury}</b>
                  </div>
                </div>
              </section>

              <section className="student-section">
                <div className="student-section-head">
                  <span>02</span>
                  <div>
                    <h3>教练备注</h3>
                    <p>仅教练端可见</p>
                  </div>
                </div>
                <p className="student-note">{student.note}</p>
                <div className="student-focus-list">
                  {student.focus.map((item) => (
                    <span key={item}>
                      <Target size={12} />
                      {item}
                    </span>
                  ))}
                </div>
                <div className="student-last-active">
                  <Activity size={14} />
                  最近活跃：{student.lastActive} · 加入于 {student.joinedAt.replaceAll('-', '.')}
                </div>
              </section>
            </div>

            <section className="student-section student-week-section">
              <div className="student-section-head">
                <span>03</span>
                <div>
                  <h3>近 7 天打卡</h3>
                  <p>绿色为已完成训练</p>
                </div>
                <span className="student-week-rate">完成 {doneCount} / {student.profile.daysPerWeek} 次</span>
              </div>
              <div className="student-week-row">
                {week.map((day, index) => {
                  const done = index >= Math.max(0, 6 - doneCount) && index < 6
                  return (
                    <div key={day.date} className={done ? 'is-done' : ''}>
                      <span>周{day.weekday}</span>
                      <i>{done ? <CheckCircle2 size={16} /> : null}</i>
                      <b>{day.day}</b>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="student-section">
              <div className="student-section-head">
                <span>04</span>
                <div>
                  <h3>近期通知</h3>
                  <p>教练发送给该学员的消息</p>
                </div>
                <button className="student-section-link" onClick={() => onNotify(student.id)}>
                  新建通知
                  <Plus size={13} />
                </button>
              </div>
              <div className="student-notice-list">
                {studentNotices.length ? (
                  studentNotices.slice(0, 3).map((notice) => (
                    <div key={notice.id}>
                      <span className={`student-notice-dot ${notice.status === 'scheduled' ? 'is-scheduled' : ''}`} />
                      <div>
                        <b>{notice.title}</b>
                        <p>{notice.content}</p>
                      </div>
                      <small>{notice.status === 'scheduled' ? '定时中' : `已读 ${notice.readRate}%`}</small>
                    </div>
                  ))
                ) : (
                  <div className="student-empty-line">
                    <MessageSquare size={15} />
                    还没有发送过通知
                  </div>
                )}
              </div>
            </section>
          </div>

          <aside className="student-detail-side">
            <section className="student-plan-card">
              <div className="student-plan-head">
                <span className="card-eyebrow">CURRENT PLAN</span>
                <span className={`plan-state ${plan ? 'is-active' : ''}`}>
                  {plan ? '进行中' : '未制定'}
                </span>
              </div>
              {plan ? (
                <>
                  <h3>{plan.title}</h3>
                  <p>
                    {plan.daysPerWeek} 练 / 周 · {student.profile.sessionMinutes} 分钟 · {plan.weeks} 周
                  </p>
                  <div className="student-plan-meta">
                    <div><span>已排动作</span><b>{plan.days.reduce((sum, day) => sum + day.exercises.length, 0)}</b></div>
                    <div><span>计划消耗</span><b>{plan.days.reduce((sum, day) => sum + day.kcal, 0)}<small> kcal</small></b></div>
                  </div>
                  <button className="btn btn-ghost btn-block btn-sm" onClick={() => setShowPlan(!showPlan)}>
                    <ClipboardList size={14} />
                    {showPlan ? '收起计划详情' : '查看计划详情'}
                    <ChevronDown size={13} className={showPlan ? 'is-up' : ''} />
                  </button>
                  {showPlan && (
                    <div className="student-plan-days">
                      {plan.days.map((day) => (
                        <div key={day.id}>
                          <span>{String(day.index).padStart(2, '0')}</span>
                          <div>
                            <b>{day.title}</b>
                            <p>{day.exercises.filter((exercise) => exercise.section === '主训练').length} 个动作 · {day.duration}′</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <button className="btn btn-dark btn-block btn-sm student-plan-action" onClick={() => onGeneratePlan(student)}>
                    <WandSparkles size={14} />
                    重新生成计划
                  </button>
                </>
              ) : (
                <div className="student-plan-empty">
                  <span><Dumbbell size={22} /></span>
                  <h4>还没有训练计划</h4>
                  <p>根据身体档案与伤病限制，为学员生成一份 4 周计划。</p>
                  <button className="btn btn-accent btn-block btn-sm" onClick={() => onGeneratePlan(student)}>
                    <Sparkles size={14} />
                    生成训练计划
                  </button>
                </div>
              )}
            </section>

            <section className="student-sessions-card">
              <div className="student-sessions-head">
                <h3>课程安排</h3>
                <button onClick={() => onSchedule(student.id)}>
                  <Plus size={13} />
                  排课
                </button>
              </div>
              {upcoming.length ? (
                <div className="student-session-list">
                  {upcoming.slice(0, 3).map((session) => (
                    <div key={session.id}>
                      <span className="session-date-box">
                        <b>{session.date.slice(8)}</b>
                        <small>{session.date.slice(5, 7)}月</small>
                      </span>
                      <div>
                        <b>{session.type}</b>
                        <p>{formatDay(session.date)} · {session.time} · {session.duration} 分钟</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="student-sessions-empty">暂无待上课程</p>
              )}
              <button className="student-all-sessions" onClick={() => onSchedule(student.id)}>
                安排下一次课程
                <ArrowRight size={13} />
              </button>
            </section>

            <section className="student-side-tip">
              <HeartPulse size={17} />
              <div>
                <b>教练提醒</b>
                <p>训练计划发布后，学员端会立即同步，并收到一条站内通知。</p>
              </div>
            </section>

            <div className="student-detail-foot-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => onNotify(student.id)}>
                <BellRing size={14} />
                通知
              </button>
              <button className="btn btn-dark btn-sm" onClick={() => onSchedule(student.id)}>
                <CalendarDays size={14} />
                排课
              </button>
            </div>
          </aside>
        </div>
      </div>
    </Modal>
  )
}
