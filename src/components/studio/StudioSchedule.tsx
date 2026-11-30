import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  CalendarCheck2,
  CalendarDays,
  Check,
  Clock3,
  Plus,
  Sparkles,
  UsersRound,
  Video,
  X,
} from 'lucide-react'
import { dateOffset, getWeekDates } from '../../data'
import type { CoachSession, CoachStudent } from '../../types'

interface StudioScheduleProps {
  students: CoachStudent[]
  sessions: CoachSession[]
  onNewSession: (studentId?: string) => void
  onUpdateSession: (id: string, status: CoachSession['status']) => void
  onSelectStudent: (student: CoachStudent) => void
}

const TYPE_ICON: Record<CoachSession['type'], ReactNode> = {
  视频私教: <Video size={12} />,
  动作点评: <Sparkles size={12} />,
  图文咨询: <Clock3 size={12} />,
  体测评估: <CalendarCheck2 size={12} />,
}

export default function StudioSchedule({
  students,
  sessions,
  onNewSession,
  onUpdateSession,
  onSelectStudent,
}: StudioScheduleProps) {
  const week = useMemo(getWeekDates, [])
  const [filter, setFilter] = useState<'全部' | CoachSession['type']>('全部')

  const weekSessions = sessions.filter((session) => week.some((day) => day.date === session.date))
  const visible = weekSessions.filter((session) => filter === '全部' || session.type === filter)
  const completed = weekSessions.filter((session) => session.status === 'completed')
  const totalMinutes = weekSessions.filter((session) => session.status !== 'cancelled').reduce((sum, session) => sum + session.duration, 0)

  const unscheduled = students.filter(
    (student) => !sessions.some((session) => session.studentId === student.id && session.status === 'upcoming'),
  )

  return (
    <div className="studio-schedule">
      <div className="studio-section-head">
        <div>
          <p className="eyebrow">WEEKLY SCHEDULE</p>
          <h2>排期与课表</h2>
          <p>安排课程、查看本周容量，并在课程结束后标记完成。</p>
        </div>
        <button className="btn btn-accent" onClick={() => onNewSession()}>
          <Plus size={16} />
          新增排课
        </button>
      </div>

      <div className="schedule-summary-row">
        <div className="schedule-summary-card">
          <span className="schedule-summary-icon"><CalendarDays size={18} /></span>
          <div><span>本周课程</span><b>{weekSessions.length}<small> 节</small></b></div>
        </div>
        <div className="schedule-summary-card">
          <span className="schedule-summary-icon schedule-summary-icon--lime"><Clock3 size={18} /></span>
          <div><span>总时长</span><b>{Math.floor(totalMinutes / 60)}<small>h</small> {totalMinutes % 60}<small>m</small></b></div>
        </div>
        <div className="schedule-summary-card">
          <span className="schedule-summary-icon schedule-summary-icon--lavender"><Check size={18} /></span>
          <div><span>已完成</span><b>{completed.length}<small> / {weekSessions.length}</small></b></div>
        </div>
        <div className="schedule-summary-card">
          <span className="schedule-summary-icon schedule-summary-icon--blue"><UsersRound size={18} /></span>
          <div><span>待排课学员</span><b>{unscheduled.length}<small> 位</small></b></div>
        </div>
      </div>

      <div className="schedule-toolbar">
        <div className="schedule-week-label">
          <CalendarDays size={15} />
          本周 · {week[0].date.slice(5).replace('-', '.')} – {week[6].date.slice(5).replace('-', '.')}
        </div>
        <div className="schedule-filter">
          {(['全部', '视频私教', '动作点评', '图文咨询', '体测评估'] as const).map((item) => (
            <button key={item} className={filter === item ? 'is-active' : ''} onClick={() => setFilter(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="schedule-layout">
        <div className="week-board">
          {week.map((day) => {
            const daySessions = visible
              .filter((session) => session.date === day.date)
              .sort((a, b) => a.time.localeCompare(b.time))
            return (
              <div className={`week-column ${day.isToday ? 'is-today' : ''}`} key={day.date}>
                <div className="week-column-head">
                  <span>周{day.weekday}</span>
                  <b>{day.day}</b>
                  {day.isToday && <i>今天</i>}
                </div>
                <div className="week-column-body">
                  {daySessions.map((session) => {
                    const student = students.find((item) => item.id === session.studentId)
                    if (!student) return null
                    return (
                      <article
                        key={session.id}
                        className={`schedule-event ${session.status === 'completed' ? 'is-completed' : ''}`}
                        style={{ '--event-accent': student.accent } as CSSProperties}
                      >
                        <div className="schedule-event-top">
                          <span className="schedule-event-time">{session.time}</span>
                          <span className={`schedule-event-status is-${session.status}`}>
                            {session.status === 'completed' ? '已完成' : session.status === 'cancelled' ? '已取消' : '待开始'}
                          </span>
                        </div>
                        <button className="schedule-event-student" onClick={() => onSelectStudent(student)}>
                          <span className="schedule-event-avatar" style={{ background: student.accent }}>{student.initials}</span>
                          <div>
                            <b>{student.name}</b>
                            <span>{TYPE_ICON[session.type]}{session.type}</span>
                          </div>
                        </button>
                        <div className="schedule-event-note">
                          <Clock3 size={11} />
                          {session.duration} 分钟
                        </div>
                        {session.status === 'upcoming' && (
                          <div className="schedule-event-actions">
                            <button onClick={() => onUpdateSession(session.id, 'completed')}>
                              <Check size={11} />
                              完成
                            </button>
                            <button onClick={() => onUpdateSession(session.id, 'cancelled')}>
                              <X size={11} />
                              取消
                            </button>
                          </div>
                        )}
                      </article>
                    )
                  })}
                  {daySessions.length === 0 && (
                    <button className="week-empty-slot" onClick={() => onNewSession()}>
                      <Plus size={13} />
                      添加课程
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <aside className="schedule-side">
          <section className="schedule-today-card">
            <span className="card-eyebrow">TODAY</span>
            <h3>今日安排</h3>
            <div className="schedule-today-list">
              {sessions
                .filter((session) => session.date === dateOffset(0) && session.status !== 'cancelled')
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((session) => {
                  const student = students.find((item) => item.id === session.studentId)
                  return (
                    <div key={session.id} className={session.status === 'completed' ? 'is-done' : ''}>
                      <span>{session.time}</span>
                      <div>
                        <b>{student?.name ?? '学员'}</b>
                        <p>{session.type} · {session.duration}′</p>
                      </div>
                      {session.status === 'completed' ? <Check size={13} /> : <i />}
                    </div>
                  )
                })}
            </div>
            <div className="schedule-today-foot">
              <span>今日 {sessions.filter((session) => session.date === dateOffset(0) && session.status === 'upcoming').length} 节待开始</span>
              <button onClick={() => onNewSession()}>
                排课
                <Plus size={12} />
              </button>
            </div>
          </section>

          <section className="schedule-attention-card">
            <div className="schedule-attention-head">
              <span className="schedule-alert-icon"><Sparkles size={16} /></span>
              <div>
                <b>还没排课的学员</b>
                <p>建议本周内至少安排一次跟进</p>
              </div>
            </div>
            <div className="unscheduled-list">
              {unscheduled.length ? unscheduled.map((student) => (
                <button key={student.id} onClick={() => onNewSession(student.id)}>
                  <span style={{ background: student.accent }}>{student.initials}</span>
                  <div>
                    <b>{student.name}</b>
                    <p>{student.profile.goal} · 依从性 {student.adherence}%</p>
                  </div>
                  <Plus size={14} />
                </button>
              )) : (
                <p className="unscheduled-empty">所有学员都已有后续安排。</p>
              )}
            </div>
          </section>

          <section className="schedule-rule-card">
            <CalendarCheck2 size={17} />
            <div>
              <b>排课规则</b>
              <p>同一时段只能安排一位学员；排课后会自动通知学员，并在学员端日历中显示。</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
