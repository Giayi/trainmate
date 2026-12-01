import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronRight,
  ClipboardList,
  Clock3,
  Info,
  LayoutDashboard,
  Plus,
  Search,
  Send,
  Sparkles,
  UsersRound,
  Video,
  WandSparkles,
} from 'lucide-react'
import { COACHES, COACH_STUDENTS, dateOffset, getWeekDates } from '../data'
import { getBMIResult } from '../lib/fitness'
import { useApp } from '../store'
import type { CoachSession, CoachStudent } from '../types'
import { CoachAvatar } from '../components/ui'
import StudentDetail from '../components/studio/StudentDetail'
import StudioSchedule from '../components/studio/StudioSchedule'
import { StudioNotices } from '../components/studio/StudioNotices'
import { SessionComposer } from '../components/studio/SessionComposer'
import { PlanBuilderModal } from '../components/studio/PlanBuilderModal'

type StudioTab = 'overview' | 'students' | 'schedule' | 'notices'

interface CoachStudioProps {
  onNavigate: (path: string) => void
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

function formatDate(date: string) {
  const d = new Date(`${date}T12:00:00`)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

function planStatus(plan: boolean) {
  return plan ? '计划进行中' : '待制定计划'
}

export default function CoachStudio({ onNavigate }: CoachStudioProps) {
  const {
    profile,
    plan,
    coachPlans,
    coachSessions,
    coachNotifications,
    updateCoachSession,
    addCoachNotification,
    showToast,
  } = useApp()
  const coach = COACHES[0]
  const [tab, setTab] = useState<StudioTab>('overview')
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [sessionOpen, setSessionOpen] = useState(false)
  const [sessionPresetId, setSessionPresetId] = useState<string | undefined>()
  const [planStudent, setPlanStudent] = useState<CoachStudent | null>(null)
  const [noticePreset, setNoticePreset] = useState<{ ids: string[]; token: number }>({ ids: [], token: 0 })
  const [studentQuery, setStudentQuery] = useState('')
  const [studentFilter, setStudentFilter] = useState<'all' | 'active' | 'attention'>('all')

  const students = useMemo(
    () =>
      COACH_STUDENTS.map((student) => {
        const upcoming = coachSessions
          .filter((session) => session.studentId === student.id && session.status === 'upcoming')
          .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0]
        return {
          ...student,
          ...(student.id === 'lin-xiaoman' ? { name: profile.name, profile } : {}),
          nextSession: upcoming ? `${formatDate(upcoming.date)} ${upcoming.time}` : undefined,
        }
      }),
    [profile, coachSessions],
  )

  const selectedStudent = students.find((student) => student.id === selectedStudentId) ?? null
  const today = dateOffset(0)
  const todaySessions = coachSessions
    .filter((session) => session.date === today && session.status !== 'cancelled')
    .sort((a, b) => a.time.localeCompare(b.time))
  const week = getWeekDates()
  const weekSessions = coachSessions.filter((session) => week.some((day) => day.date === session.date))
  const attentionStudents = students.filter(
    (student) => student.status === 'attention' || student.adherence < 65 || !coachPlans[student.id],
  )
  const activeCount = students.filter((student) => student.status === 'active').length
  const weekMinutes = weekSessions
    .filter((session) => session.status !== 'cancelled')
    .reduce((sum, session) => sum + session.duration, 0)

  const openStudent = (student: CoachStudent) => setSelectedStudentId(student.id)

  const openSchedule = (studentId?: string) => {
    setSessionPresetId(studentId)
    setSessionOpen(true)
  }

  const openNotice = (studentIds: string[]) => {
    setNoticePreset({ ids: studentIds, token: Date.now() })
    setTab('notices')
  }

  const openPlanBuilder = (student: CoachStudent) => {
    setSelectedStudentId(null)
    setPlanStudent(student)
  }

  const markSession = (id: string, status: CoachSession['status']) => {
    updateCoachSession(id, { status })
    const session = coachSessions.find((item) => item.id === id)
    const student = students.find((item) => item.id === session?.studentId)
    if (status === 'completed') {
      addCoachNotification({
        id: `cn-${Date.now()}`,
        studentIds: session ? [session.studentId] : [],
        title: '课程已完成，记得补充训练记录',
        content: `今天的${session?.type ?? '课程'}已完成。请在学员端记录训练 RPE 和身体感受，我明天会根据记录调整下一次课。`,
        channel: '站内',
        template: '训练提醒',
        status: 'sent',
        createdAt: new Date().toISOString(),
        readRate: 0,
      })
      showToast('课程已完成', `${student?.name ?? '学员'} 的课程已标记完成，并已发送训练记录提醒。`, 'success')
    } else {
      showToast('课程已取消', '该时段已释放，可以重新安排学员。', 'default')
    }
  }

  const filteredStudents = students.filter((student) => {
    if (studentFilter === 'active' && student.status !== 'active') return false
    if (studentFilter === 'attention' && student.status !== 'attention') return false
    if (!studentQuery.trim()) return true
    return [student.name, student.profile.goal, student.focus.join(' '), student.city]
      .join(' ')
      .toLowerCase()
      .includes(studentQuery.trim().toLowerCase())
  })

  const quickActions = [
    {
      id: 'schedule',
      icon: <CalendarPlus size={19} />,
      title: '安排课程',
      desc: '为学员排课并自动通知',
      action: () => openSchedule(),
      className: 'is-accent',
    },
    {
      id: 'notice',
      icon: <BellRing size={19} />,
      title: '发送通知',
      desc: '训练提醒 / 饮食跟进',
      action: () => openNotice([]),
      className: 'is-lime',
    },
    {
      id: 'plan',
      icon: <WandSparkles size={19} />,
      title: '生成计划',
      desc: '按学员档案定制新周期',
      action: () => {
        const target = students.find((student) => !coachPlans[student.id]) ?? students[0]
        openPlanBuilder(target)
      },
      className: 'is-lavender',
    },
  ]

  return (
    <div className="page studio-page">
      <section className="studio-hero">
        <span className="studio-hero-orbit studio-hero-orbit--one" />
        <span className="studio-hero-orbit studio-hero-orbit--two" />
        <div className="studio-hero-top">
          <span className="studio-kicker">
            <span className="live-dot" />
            COACH STUDIO · 教练工作台
          </span>
          <button className="studio-exit" onClick={() => onNavigate('home')}>
            <ArrowLeft size={14} />
            返回学员端
          </button>
        </div>

        <div className="studio-hero-main">
          <div className="studio-coach">
            <CoachAvatar coach={coach} size={70} />
            <div>
              <p className="studio-greeting">{greeting()}，周野</p>
              <h1>
                今天有 <em>{todaySessions.length}</em> 节课，<br />
                {attentionStudents.length} 位学员需要跟进。
              </h1>
              <div className="studio-coach-meta">
                <span><Check size={12} />平台认证教练</span>
                <span>力量与体能 · 第 8 年</span>
                <span><span className="online-dot" />在线</span>
              </div>
            </div>
          </div>
          <div className="studio-hero-actions">
            <button className="btn btn-light" onClick={() => openSchedule()}>
              <CalendarPlus size={16} />
              快速排课
            </button>
            <button className="btn btn-accent" onClick={() => openNotice([])}>
              <Send size={16} />
              通知学员
            </button>
          </div>
        </div>

        <div className="studio-hero-stats">
          <div><span>今日课程</span><b>{todaySessions.length}<small> 节</small></b></div>
          <div><span>在读学员</span><b>{activeCount}<small> 位</small></b></div>
          <div><span>本周课消</span><b>{Math.floor(weekMinutes / 60)}<small>h</small> {weekMinutes % 60}<small>m</small></b></div>
          <div><span>需要跟进</span><b className="is-warn">{attentionStudents.length}<small> 位</small></b></div>
        </div>
      </section>

      <div className="demo-banner">
        <Info size={15} />
        <span>
          <b>演示工作台：</b>学员、排期、通知与课消数据均为示例，这里的操作只保存在本机浏览器，不影响任何真实教练账号。
        </span>
      </div>

      <nav className="studio-tabs">
        {[
          { id: 'overview' as const, label: '工作台', icon: LayoutDashboard },
          { id: 'students' as const, label: '我的学员', icon: UsersRound, count: students.length },
          {
            id: 'schedule' as const,
            label: '排期课表',
            icon: CalendarDays,
            count: todaySessions.filter((session) => session.status === 'upcoming').length,
          },
          { id: 'notices' as const, label: '通知中心', icon: Send, count: coachNotifications.filter((n) => n.status === 'scheduled').length },
        ].map((item) => {
          const Icon = item.icon
          return (
            <button key={item.id} className={tab === item.id ? 'is-active' : ''} onClick={() => setTab(item.id)}>
              <Icon size={17} />
              {item.label}
              {item.count ? <span>{item.count}</span> : null}
            </button>
          )
        })}
      </nav>

      {tab === 'overview' && (
        <div className="studio-overview">
          <div className="studio-quick-actions">
            {quickActions.map((action) => (
              <button className={`studio-quick-card ${action.className}`} key={action.id} onClick={action.action}>
                <span className="studio-quick-icon">{action.icon}</span>
                <span>
                  <b>{action.title}</b>
                  <small>{action.desc}</small>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>

          <div className="studio-overview-grid">
            <div className="studio-overview-main">
              <section className="studio-panel today-panel">
                <div className="studio-panel-head">
                  <div>
                    <span className="card-eyebrow">TODAY'S SESSIONS</span>
                    <h2>今日课程</h2>
                  </div>
                  <button className="studio-panel-link" onClick={() => setTab('schedule')}>
                    查看本周
                    <ArrowRight size={14} />
                  </button>
                </div>
                <div className="studio-timeline">
                  {todaySessions.length ? (
                    todaySessions.map((session) => {
                      const student = students.find((item) => item.id === session.studentId)
                      if (!student) return null
                      return (
                        <div className={`studio-timeline-row ${session.status === 'completed' ? 'is-completed' : ''}`} key={session.id}>
                          <span className="studio-timeline-time">{session.time}</span>
                          <span className="studio-timeline-line">
                            <i />
                          </span>
                          <button className="studio-timeline-person" onClick={() => openStudent(student)}>
                            <span className="timeline-avatar" style={{ background: student.accent }}>{student.initials}</span>
                            <span>
                              <b>{student.name}</b>
                              <small>{session.type} · {session.duration} 分钟</small>
                            </span>
                          </button>
                          <span className={`timeline-status ${session.status === 'completed' ? 'is-done' : ''}`}>
                            {session.status === 'completed' ? <Check size={11} /> : <Clock3 size={11} />}
                            {session.status === 'completed' ? '已完成' : '待开始'}
                          </span>
                          {session.status === 'upcoming' ? (
                            <button className="timeline-action" onClick={() => markSession(session.id, 'completed')}>
                              标记完成
                            </button>
                          ) : (
                            <button className="timeline-action timeline-action--muted" onClick={() => openNotice([student.id])}>
                              发通知
                            </button>
                          )}
                        </div>
                      )
                    })
                  ) : (
                    <div className="studio-empty-inline">
                      <CalendarCheck2 size={21} />
                      今天没有课程，可以安排一次学员跟进。
                      <button onClick={() => openSchedule()}>去排课</button>
                    </div>
                  )}
                </div>
                <div className="studio-panel-foot">
                  <span><Video size={13} />视频课与点评均支持课后自动提醒</span>
                  <button onClick={() => setTab('schedule')}>管理排期 <ChevronRight size={13} /></button>
                </div>
              </section>

              <section className="studio-panel adherence-panel">
                <div className="studio-panel-head">
                  <div>
                    <span className="card-eyebrow">WEEKLY ADHERENCE</span>
                    <h2>本周执行概览</h2>
                  </div>
                  <span className="soft-tag">按学员训练完成度</span>
                </div>
                <div className="adherence-list">
                  {students.map((student) => {
                    const plan = coachPlans[student.id]
                    return (
                      <button className="adherence-row" key={student.id} onClick={() => openStudent(student)}>
                        <span className="adherence-avatar" style={{ background: student.accent }}>{student.initials}</span>
                        <div className="adherence-name">
                          <b>{student.name}</b>
                          <small>{plan ? plan.title : '未制定计划'}</small>
                        </div>
                        <div className="adherence-bar">
                          <i style={{ width: `${student.adherence}%` }} className={student.adherence < 65 ? 'is-low' : ''} />
                        </div>
                        <b className={`adherence-value ${student.adherence < 65 ? 'is-low' : ''}`}>{student.adherence}%</b>
                        <ChevronRight size={14} />
                      </button>
                    )
                  })}
                </div>
              </section>
            </div>

            <aside className="studio-overview-side">
              <section className="studio-attention-panel">
                <div className="studio-attention-head">
                  <span className="attention-icon"><Activity size={17} /></span>
                  <div>
                    <span className="card-eyebrow">NEEDS ATTENTION</span>
                    <h3>需要关注</h3>
                  </div>
                  <b>{attentionStudents.length}</b>
                </div>
                <div className="attention-list">
                  {attentionStudents.slice(0, 4).map((student) => (
                    <div key={student.id}>
                      <button onClick={() => openStudent(student)}>
                        <span style={{ background: student.accent }}>{student.initials}</span>
                        <div>
                          <b>{student.name}</b>
                          <p>
                            {!coachPlans[student.id]
                              ? '还没有训练计划'
                              : student.adherence < 65
                                ? `依从性 ${student.adherence}% · 需跟进`
                                : '状态需要关注'}
                          </p>
                        </div>
                        <ChevronRight size={14} />
                      </button>
                      <button className="attention-notice" onClick={() => openNotice([student.id])}>
                        <BellRing size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <button className="studio-attention-foot" onClick={() => setTab('students')}>
                  查看全部学员
                  <ArrowRight size={13} />
                </button>
              </section>

              <section className="studio-panel recent-notices">
                <div className="studio-panel-head">
                  <div>
                    <span className="card-eyebrow">RECENT NOTICES</span>
                    <h3>最近通知</h3>
                  </div>
                  <button className="studio-panel-link" onClick={() => openNotice([])}>
                    新建
                    <Plus size={13} />
                  </button>
                </div>
                <div className="recent-notice-list">
                  {coachNotifications.slice(0, 3).map((notice) => (
                    <button key={notice.id} onClick={() => setTab('notices')}>
                      <span className={`recent-notice-icon ${notice.status === 'scheduled' ? 'is-scheduled' : ''}`}>
                        {notice.status === 'scheduled' ? <Clock3 size={13} /> : <Send size={13} />}
                      </span>
                      <div>
                        <b>{notice.title}</b>
                        <span>
                          {notice.studentIds.length} 位学员 · {notice.status === 'scheduled' ? '定时中' : '已发送'}
                        </span>
                      </div>
                      <ChevronRight size={13} />
                    </button>
                  ))}
                </div>
                <button className="studio-panel-foot-btn" onClick={() => setTab('notices')}>
                  打开通知中心
                  <ArrowRight size={13} />
                </button>
              </section>
            </aside>
          </div>
        </div>
      )}

      {tab === 'students' && (
        <div className="studio-students">
          <div className="studio-section-head">
            <div>
              <p className="eyebrow">STUDENT ROSTER</p>
              <h2>我的学员</h2>
              <p>查看学员档案、计划执行情况，并快速排课或发送跟进通知。</p>
            </div>
            <button className="btn btn-accent" onClick={() => openSchedule()}>
              <CalendarPlus size={16} />
              新增排课
            </button>
          </div>

          <div className="student-toolbar">
            <div className="student-filter-tabs">
              {[
                { id: 'all' as const, label: `全部 ${students.length}` },
                { id: 'active' as const, label: `活跃 ${activeCount}` },
                { id: 'attention' as const, label: `需关注 ${students.filter((s) => s.status === 'attention').length}` },
              ].map((item) => (
                <button
                  key={item.id}
                  className={studentFilter === item.id ? 'is-active' : ''}
                  onClick={() => setStudentFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="student-search">
              <Search size={15} />
              <input
                value={studentQuery}
                onChange={(event) => setStudentQuery(event.target.value)}
                placeholder="搜索学员 / 目标 / 城市"
                aria-label="搜索学员"
              />
            </div>
          </div>

          <div className="studio-student-grid">
            {filteredStudents.map((student) => {
              const bmi = getBMIResult(student.profile.height, student.profile.weight)
              const plan = coachPlans[student.id]
              return (
                <article className="studio-student-card" key={student.id}>
                  <div className="studio-student-head">
                    <button className="studio-student-identity" onClick={() => openStudent(student)}>
                      <span className="studio-student-avatar" style={{ background: student.accent }}>
                        {student.initials}
                      </span>
                      <span>
                        <b>{student.name}</b>
                        <small>{student.profile.goal} · {student.profile.level}</small>
                      </span>
                    </button>
                    <span className={`student-status student-status--${student.status}`}>
                      {student.status === 'active' ? '活跃' : student.status === 'attention' ? '需关注' : '暂停'}
                    </span>
                  </div>

                  <div className="studio-student-tags">
                    {student.focus.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>

                  <div className="studio-student-metrics">
                    <div><span>BMI</span><b>{bmi.value.toFixed(1)}</b></div>
                    <div><span>体重</span><b>{student.profile.weight}<small>kg</small></b></div>
                    <div><span>依从性</span><b className={student.adherence < 65 ? 'is-low' : ''}>{student.adherence}%</b></div>
                  </div>

                  <div className="studio-student-plan">
                    <span className={`plan-dot ${plan ? 'is-active' : ''}`} />
                    <div>
                      <b>{planStatus(Boolean(plan))}</b>
                      <small>{plan ? `${plan.daysPerWeek} 练/周 · ${plan.days.length} 个训练日` : '点击生成 4 周计划'}</small>
                    </div>
                    {!plan && <Sparkles size={15} />}
                  </div>

                  <div className="studio-student-next">
                    <CalendarDays size={13} />
                    <span>{student.nextSession ? `下次课程 ${student.nextSession}` : '暂无待上课程'}</span>
                  </div>

                  <div className="studio-student-actions">
                    <button onClick={() => openStudent(student)}>
                      <ClipboardList size={13} />
                      打开档案
                    </button>
                    <button onClick={() => openSchedule(student.id)}>
                      <CalendarPlus size={13} />
                      排课
                    </button>
                    <button onClick={() => openNotice([student.id])}>
                      <BellRing size={13} />
                      通知
                    </button>
                    <button className="is-primary" onClick={() => openPlanBuilder(student)}>
                      <WandSparkles size={13} />
                      {plan ? '更新计划' : '生成计划'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>

          {!filteredStudents.length && (
            <div className="studio-empty-state">
              <Search size={24} />
              <h3>没有找到匹配的学员</h3>
              <p>试试调整筛选条件或搜索关键词。</p>
            </div>
          )}
        </div>
      )}

      {tab === 'schedule' && (
        <StudioSchedule
          students={students}
          sessions={coachSessions}
          onNewSession={openSchedule}
          onUpdateSession={markSession}
          onSelectStudent={openStudent}
        />
      )}

      {tab === 'notices' && (
        <StudioNotices
          students={students}
          notifications={coachNotifications}
          presetRecipientIds={noticePreset.ids}
          presetToken={noticePreset.token}
        />
      )}

      <StudentDetail
        student={selectedStudent}
        plan={selectedStudent ? coachPlans[selectedStudent.id] ?? (selectedStudent.id === 'lin-xiaoman' ? plan : undefined) : undefined}
        sessions={coachSessions}
        notifications={coachNotifications}
        onClose={() => setSelectedStudentId(null)}
        onGeneratePlan={openPlanBuilder}
        onSchedule={openSchedule}
        onNotify={(studentId) => {
          setSelectedStudentId(null)
          openNotice([studentId])
        }}
      />

      <SessionComposer
        open={sessionOpen}
        onClose={() => setSessionOpen(false)}
        students={students}
        presetStudentId={sessionPresetId}
        sessions={coachSessions}
      />

      <PlanBuilderModal
        student={planStudent}
        currentPlan={planStudent ? coachPlans[planStudent.id] : undefined}
        onClose={() => setPlanStudent(null)}
      />
    </div>
  )
}
