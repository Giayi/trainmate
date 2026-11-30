import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, Clock3, Info, MessageSquare, Video } from 'lucide-react'
import { dateOffset, getWeekDates } from '../../data'
import { useApp } from '../../store'
import type { CoachSession, CoachSessionType, CoachStudent } from '../../types'
import { Modal, Segmented } from '../ui'

interface SessionComposerProps {
  open: boolean
  onClose: () => void
  students: CoachStudent[]
  presetStudentId?: string
  sessions: CoachSession[]
}

const SESSION_TYPES: CoachSessionType[] = ['视频私教', '动作点评', '图文咨询', '体测评估']
const TIME_SLOTS = ['09:00', '10:00', '11:00', '14:00', '15:00', '17:00', '19:00', '19:30', '20:00', '20:30', '21:00']

export function SessionComposer({ open, onClose, students, presetStudentId, sessions }: SessionComposerProps) {
  const { addCoachSession, addCoachNotification, showToast } = useApp()
  const [studentId, setStudentId] = useState(presetStudentId ?? students[0]?.id ?? '')
  const [date, setDate] = useState(dateOffset(0))
  const [time, setTime] = useState('19:30')
  const [duration, setDuration] = useState('45')
  const [type, setType] = useState<CoachSessionType>('视频私教')
  const [note, setNote] = useState('')
  const [notify, setNotify] = useState(true)

  useEffect(() => {
    if (!open) return
    setStudentId(presetStudentId ?? students[0]?.id ?? '')
    setDate(dateOffset(0))
    setTime('19:30')
    setDuration('45')
    setType('视频私教')
    setNote('')
    setNotify(true)
  }, [open, presetStudentId, students])

  const dateOptions = useMemo(() => {
    const week = getWeekDates()
    const extra = [7, 8, 9].map((offset) => {
      const value = dateOffset(offset)
      const d = new Date(`${value}T12:00:00`)
      return {
        date: value,
        weekday: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
        day: d.getDate(),
        isToday: false,
      }
    })
    return [...week, ...extra]
  }, [])

  const conflict = sessions.find(
    (session) => session.date === date && session.time === time && session.status === 'upcoming',
  )
  const conflictStudent = students.find((student) => student.id === conflict?.studentId)
  const selectedStudent = students.find((student) => student.id === studentId)

  const save = () => {
    if (!selectedStudent) {
      showToast('请选择学员', '先选择要排课的学员。', 'warning')
      return
    }
    if (conflict) {
      showToast('该时段已有课程', `${conflictStudent?.name ?? '已有学员'} · ${conflict.time}，请换一个时间。`, 'warning')
      return
    }
    const session: CoachSession = {
      id: `cs-${Date.now()}`,
      studentId,
      date,
      time,
      duration: Number(duration),
      type,
      status: 'upcoming',
      note,
      createdAt: new Date().toISOString(),
    }
    addCoachSession(session)
    if (notify) {
      addCoachNotification({
        id: `cn-${Date.now()}`,
        studentIds: [studentId],
        title: '新的课程安排',
        content: `${selectedStudent.name}你好，已为你安排 ${date.replaceAll('-', '.')} ${time} 的${type}，预计 ${duration} 分钟。请提前 5 分钟上线，若有冲突请在这里告诉我。`,
        channel: '站内',
        template: '课程提醒',
        status: 'sent',
        createdAt: new Date().toISOString(),
        readRate: 0,
      })
    }
    showToast('排课成功', `${selectedStudent.name} · ${date.replaceAll('-', '.')} ${time} ${type}`, 'success')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} size="md" panelClassName="session-composer-modal">
      <div className="session-composer">
        <div className="studio-modal-head">
          <span className="studio-modal-icon">
            <CalendarDays size={20} />
          </span>
          <div>
            <p className="eyebrow">SCHEDULE A SESSION</p>
            <h2>为学员排课</h2>
            <p>安排视频课、动作点评或体测，系统会自动检查时间冲突。</p>
          </div>
        </div>

        <div className="session-composer-body">
          <div className="form-block">
            <label className="form-label">选择学员</label>
            <select className="form-select" value={studentId} onChange={(event) => setStudentId(event.target.value)}>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name} · {student.profile.goal}
                </option>
              ))}
            </select>
          </div>

          <div className="form-block">
            <label className="form-label">
              <CalendarDays size={14} />
              选择日期
            </label>
            <div className="composer-date-grid">
              {dateOptions.slice(0, 10).map((option) => (
                <button
                  key={option.date}
                  className={date === option.date ? 'is-active' : ''}
                  onClick={() => setDate(option.date)}
                >
                  <span>{option.date === dateOffset(0) ? '今天' : option.date === dateOffset(1) ? '明天' : `周${option.weekday}`}</span>
                  <b>{option.day}</b>
                </button>
              ))}
            </div>
          </div>

          <div className="form-block">
            <label className="form-label">
              <Clock3 size={14} />
              开始时间
            </label>
            <div className="composer-time-grid">
              {TIME_SLOTS.map((slot) => (
                <button key={slot} className={time === slot ? 'is-active' : ''} onClick={() => setTime(slot)}>
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {conflict && (
            <div className="session-conflict">
              <Info size={15} />
              <p>
                该时段已有课程：<b>{conflictStudent?.name ?? '学员'}</b> · {conflict.time} {conflict.type}。请调整时间。
              </p>
            </div>
          )}

          <div className="form-grid-2 composer-meta-grid">
            <div className="form-block">
              <label className="form-label">课程时长</label>
              <Segmented
                options={[30, 45, 50, 60].map((item) => ({ value: String(item), label: `${item} 分钟` }))}
                value={duration}
                onChange={setDuration}
              />
            </div>
            <div className="form-block">
              <label className="form-label">课程类型</label>
              <div className="composer-type-row">
                {SESSION_TYPES.map((item) => (
                  <button
                    key={item}
                    className={type === item ? 'is-active' : ''}
                    onClick={() => setType(item)}
                  >
                    {item === '视频私教' ? <Video size={12} /> : item === '图文咨询' ? <MessageSquare size={12} /> : null}
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="form-block">
            <label className="form-label">课程备注 <span>选填</span></label>
            <textarea
              className="form-textarea"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：重点检查深蹲膝盖轨迹，准备箱式深蹲替代……"
            />
          </div>

          <label className="composer-notify">
            <input type="checkbox" checked={notify} onChange={(event) => setNotify(event.target.checked)} />
            <span className="custom-check">{notify && <Check size={12} />}</span>
            <div>
              <b>同时发送课程提醒</b>
              <p>通过站内消息通知学员，包含时间、类型与准备事项。</p>
            </div>
          </label>
        </div>

        <div className="studio-modal-foot">
          <span>
            <Info size={13} />
            排课后会同步到「我的预约」与学员端日历
          </span>
          <div>
            <button className="btn btn-ghost" onClick={onClose}>
              取消
            </button>
            <button className="btn btn-dark" onClick={save} disabled={Boolean(conflict)}>
              确认排课
              <CalendarDays size={15} />
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
