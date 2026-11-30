import { useEffect, useMemo, useState } from 'react'
import {
  BellRing,
  Check,
  CheckCheck,
  Clock3,
  MessageSquareText,
  Send,
  Smartphone,
  Sparkles,
  UsersRound,
} from 'lucide-react'
import { dateOffset } from '../../data'
import { useApp } from '../../store'
import type { CoachNotification, CoachNoticeTemplate, CoachStudent } from '../../types'

interface StudioNoticesProps {
  students: CoachStudent[]
  notifications: CoachNotification[]
  presetRecipientIds: string[]
  presetToken: number
}

const TEMPLATES: CoachNoticeTemplate[] = ['训练提醒', '饮食跟进', '课程提醒', '计划更新', '自定义']

const TEMPLATE_COPY: Record<Exclude<CoachNoticeTemplate, '自定义'>, { title: string; content: string }> = {
  训练提醒: {
    title: '今晚训练提醒',
    content:
      '今晚记得完成训练，先做 5 分钟髋踝热身。主训练把 RPE 控制在 7–8，训练后把体重和感受补到打卡里。有疼痛随时告诉我。',
  },
  饮食跟进: {
    title: '这周饮食执行得怎么样？',
    content:
      '本周先把蛋白质吃够，每餐一个掌心大小的优质蛋白来源。外食时优先选蒸煮、少酱汁，主食不用完全戒掉。把晚餐拍照发我看看。',
  },
  课程提醒: {
    title: '课程时间提醒',
    content:
      '提醒一下我们最近一次课程的时间，请提前 5 分钟上线，准备平底训练鞋、水和一条毛巾。如果时间有冲突，请提前 2 小时告诉我。',
  },
  计划更新: {
    title: '你的训练计划已更新',
    content:
      '新一轮训练计划已经更新到学员端，本周先按计划完成 2 次，重点放在动作质量和呼吸节奏。训练后记录 RPE，方便我调整下一周负荷。',
  },
}

function formatTime(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function defaultScheduleValue() {
  return `${dateOffset(1)}T09:00`
}

export function StudioNotices({
  students,
  notifications,
  presetRecipientIds,
  presetToken,
}: StudioNoticesProps) {
  const { addCoachNotification, showToast } = useApp()
  const [selected, setSelected] = useState<string[]>(students.slice(0, 2).map((student) => student.id))
  const [template, setTemplate] = useState<CoachNoticeTemplate>('训练提醒')
  const [title, setTitle] = useState(TEMPLATE_COPY['训练提醒'].title)
  const [content, setContent] = useState(TEMPLATE_COPY['训练提醒'].content)
  const [channel, setChannel] = useState<CoachNotification['channel']>('站内')
  const [mode, setMode] = useState<'now' | 'scheduled'>('now')
  const [scheduledAt, setScheduledAt] = useState(defaultScheduleValue)

  useEffect(() => {
    if (!presetToken || !presetRecipientIds.length) return
    setSelected(presetRecipientIds)
  }, [presetToken, presetRecipientIds])

  const selectedStudents = useMemo(
    () => students.filter((student) => selected.includes(student.id)),
    [students, selected],
  )
  const allSelected = selected.length === students.length
  const sentCount = notifications.filter((notice) => notice.status === 'sent').length
  const scheduledCount = notifications.filter((notice) => notice.status === 'scheduled').length
  const averageRead = notifications.filter((notice) => notice.status === 'sent').length
    ? Math.round(
        notifications
          .filter((notice) => notice.status === 'sent')
          .reduce((sum, notice) => sum + notice.readRate, 0) /
          notifications.filter((notice) => notice.status === 'sent').length,
      )
    : 0

  const chooseTemplate = (next: CoachNoticeTemplate) => {
    setTemplate(next)
    if (next !== '自定义') {
      setTitle(TEMPLATE_COPY[next].title)
      setContent(TEMPLATE_COPY[next].content)
    } else {
      setTitle('')
      setContent('')
    }
  }

  const toggleStudent = (id: string) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  const send = () => {
    if (!selectedStudents.length) {
      showToast('请选择学员', '至少选择一位接收通知的学员。', 'warning')
      return
    }
    if (!title.trim() || !content.trim()) {
      showToast('通知内容为空', '请填写标题和正文后再发送。', 'warning')
      return
    }
    if (mode === 'scheduled' && !scheduledAt) {
      showToast('请选择发送时间', '定时通知需要设置具体的日期和时间。', 'warning')
      return
    }
    const notice: CoachNotification = {
      id: `cn-${Date.now()}`,
      studentIds: selected,
      title: title.trim(),
      content: content.trim(),
      channel,
      template,
      status: mode === 'now' ? 'sent' : 'scheduled',
      createdAt: new Date().toISOString(),
      ...(mode === 'scheduled' ? { scheduledAt: scheduledAt.replace('T', ' ') } : {}),
      readRate: 0,
    }
    addCoachNotification(notice)
    showToast(
      mode === 'now' ? '通知已发送' : '通知已安排',
      `${selectedStudents.length} 位学员 · ${mode === 'now' ? '站内消息已送达' : scheduledAt.replace('T', ' ')}`,
      'success',
    )
  }

  return (
    <div className="studio-notices">
      <div className="studio-section-head">
        <div>
          <p className="eyebrow">STUDENT NOTIFICATIONS</p>
          <h2>通知学员</h2>
          <p>用模板快速发送训练提醒、饮食跟进与课程变更，也可以定时发送。</p>
        </div>
        <div className="notice-stats">
          <div>
            <span>已发送</span>
            <b>{sentCount}</b>
          </div>
          <div>
            <span>定时中</span>
            <b>{scheduledCount}</b>
          </div>
          <div>
            <span>平均已读</span>
            <b>{averageRead}%</b>
          </div>
        </div>
      </div>

      <div className="notice-layout">
        <section className="notice-composer-card">
          <div className="notice-composer-head">
            <span className="notice-composer-icon">
              <BellRing size={18} />
            </span>
            <div>
              <h3>新建通知</h3>
              <p>选择学员和模板，内容会自动填入，可继续修改。</p>
            </div>
          </div>

          <div className="notice-block">
            <div className="notice-label-row">
              <label>
                <UsersRound size={14} />
                接收学员
              </label>
              <button
                onClick={() =>
                  setSelected(allSelected ? [] : students.map((student) => student.id))
                }
              >
                {allSelected ? '取消全选' : '全选'}
              </button>
            </div>
            <div className="recipient-grid">
              {students.map((student) => {
                const active = selected.includes(student.id)
                return (
                  <button
                    key={student.id}
                    className={`recipient-chip ${active ? 'is-active' : ''}`}
                    onClick={() => toggleStudent(student.id)}
                  >
                    <span className="recipient-avatar" style={{ background: student.accent }}>
                      {student.initials}
                    </span>
                    <span>{student.name}</span>
                    <i>{active && <Check size={10} />}</i>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="notice-block">
            <label className="notice-label">
              <Sparkles size={14} />
              快捷模板
            </label>
            <div className="template-tabs">
              {TEMPLATES.map((item) => (
                <button
                  key={item}
                  className={template === item ? 'is-active' : ''}
                  onClick={() => chooseTemplate(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="notice-block">
            <label className="notice-label" htmlFor="notice-title">
              通知标题
            </label>
            <input
              id="notice-title"
              className="form-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="例如：今晚训练提醒"
              maxLength={36}
            />
          </div>

          <div className="notice-block">
            <div className="notice-label-row">
              <label htmlFor="notice-content">
                <MessageSquareText size={14} />
                通知内容
              </label>
              <span>{content.length} / 300</span>
            </div>
            <textarea
              id="notice-content"
              className="form-textarea notice-textarea"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={300}
              placeholder="写清楚时间、动作或需要学员回复的内容…"
            />
          </div>

          <div className="notice-options-grid">
            <div className="notice-block">
              <label className="notice-label">
                <Smartphone size={14} />
                发送渠道
              </label>
              <div className="channel-options">
                <button className={channel === '站内' ? 'is-active' : ''} onClick={() => setChannel('站内')}>
                  <span className="channel-dot" />
                  站内消息
                </button>
                <button
                  className={channel === '站内 + 短信' ? 'is-active' : ''}
                  onClick={() => setChannel('站内 + 短信')}
                >
                  <span className="channel-dot channel-dot--sms" />
                  站内 + 短信
                </button>
              </div>
            </div>
            <div className="notice-block">
              <label className="notice-label">
                <Clock3 size={14} />
                发送时间
              </label>
              <div className="send-mode">
                <button className={mode === 'now' ? 'is-active' : ''} onClick={() => setMode('now')}>
                  立即发送
                </button>
                <button className={mode === 'scheduled' ? 'is-active' : ''} onClick={() => setMode('scheduled')}>
                  定时发送
                </button>
              </div>
            </div>
          </div>

          {mode === 'scheduled' && (
            <div className="scheduled-row">
              <Clock3 size={15} />
              <input
                className="form-input"
                type="datetime-local"
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
              />
              <span>发送前仍可修改</span>
            </div>
          )}

          <div className="notice-composer-foot">
            <span>
              <BellRing size={13} />将发送给 <b>{selectedStudents.length}</b> 位学员
            </span>
            <button className="btn btn-accent" onClick={send}>
              <Send size={15} />
              {mode === 'now' ? '立即发送' : '安排发送'}
            </button>
          </div>
        </section>

        <aside className="notice-history">
          <div className="notice-history-head">
            <div>
              <span className="card-eyebrow">SENT & SCHEDULED</span>
              <h3>通知记录</h3>
            </div>
            <span className="soft-tag">{notifications.length} 条</span>
          </div>

          <div className="notice-history-list">
            {notifications.map((notice) => {
              const recipients = students.filter((student) => notice.studentIds.includes(student.id))
              return (
                <article className="notice-history-card" key={notice.id}>
                  <div className="notice-history-top">
                    <span className={`notice-status ${notice.status === 'scheduled' ? 'is-scheduled' : ''}`}>
                      {notice.status === 'scheduled' ? <Clock3 size={10} /> : <CheckCheck size={10} />}
                      {notice.status === 'scheduled' ? '定时中' : '已发送'}
                    </span>
                    <span className="notice-template">{notice.template}</span>
                    <span className="notice-channel">{notice.channel}</span>
                  </div>
                  <h4>{notice.title}</h4>
                  <p>{notice.content}</p>
                  <div className="notice-recipients">
                    <div className="recipient-stack">
                      {recipients.slice(0, 4).map((student) => (
                        <span key={student.id} style={{ background: student.accent }}>
                          {student.initials}
                        </span>
                      ))}
                    </div>
                    <span>
                      {recipients.length} 位 · {recipients.map((student) => student.name).slice(0, 3).join('、')}
                      {recipients.length > 3 ? ' 等' : ''}
                    </span>
                  </div>
                  <div className="notice-history-foot">
                    <span>
                      {notice.status === 'scheduled' && notice.scheduledAt
                        ? `计划 ${notice.scheduledAt} 发送`
                        : formatTime(notice.createdAt)}
                    </span>
                    {notice.status === 'sent' && (
                      <span className="read-rate">
                        已读 {notice.readRate}%
                        <i>
                          <b style={{ width: `${notice.readRate}%` }} />
                        </i>
                      </span>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </aside>
      </div>
    </div>
  )
}
