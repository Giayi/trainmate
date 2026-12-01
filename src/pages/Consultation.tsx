import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock3,
  FileUp,
  Info,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Paperclip,
  Phone,
  PhoneOff,
  Send,
  ShieldCheck,
  Sparkles,
  Video,
  Volume2,
} from 'lucide-react'
import { COACHES } from '../data'
import { useApp } from '../store'
import type { CoachMessage } from '../types'
import { CoachAvatar, FeatureCheck } from '../components/ui'

interface ConsultationProps {
  coachId?: string
  bookingId?: string
  onBack: () => void
  onNavigate: (path: string) => void
}

const QUICK_REPLIES = ['好的，明天见！', '膝盖目前还好，谢谢教练', '需要我提前准备什么吗？']

function msgTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export default function Consultation({ coachId, bookingId, onBack, onNavigate }: ConsultationProps) {
  const { bookings, coachMessages, addCoachMessage, ensureCoachThread, showToast } = useApp()
  const booking = bookings.find((item) => item.id === bookingId) ?? bookings.find((item) => item.coachId === coachId && item.status === 'upcoming')
  const coach = COACHES.find((item) => item.id === (booking?.coachId ?? coachId))
  const pkg = coach?.packages.find((item) => item.id === booking?.packageId)
  const [tab, setTab] = useState<'chat' | 'video' | 'detail'>('chat')
  const [input, setInput] = useState('')
  const [coachTyping, setCoachTyping] = useState(false)
  const [inCall, setInCall] = useState(false)
  const [muted, setMuted] = useState(false)
  const [cameraOn, setCameraOn] = useState(true)
  const [seconds, setSeconds] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)
  const replyTimer = useRef<number | null>(null)

  const messages = coach ? coachMessages[coach.id] ?? [] : []

  useEffect(() => {
    if (coach) ensureCoachThread(coach.id)
  }, [coach, ensureCoachThread])

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }, [messages, coachTyping, tab])

  useEffect(() => {
    if (!inCall) return
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [inCall])

  useEffect(() => {
    return () => {
      if (replyTimer.current) window.clearTimeout(replyTimer.current)
    }
  }, [])

  if (!coach || !booking) {
    return (
      <div className="page consultation-page">
        <button className="back-button" onClick={onBack}>
          <ArrowLeft size={17} />
          返回私教
        </button>
        <div className="empty-state consultation-empty">
          <span>
            <MessageCircle size={28} />
          </span>
          <h3>还没有进行中的咨询</h3>
          <p>预约一位真人教练后，就可以在这里进行图文或视频沟通。</p>
          <button className="btn btn-dark btn-sm" onClick={() => onNavigate('coaches')}>
            去预约私教
            <ArrowUpRight size={15} />
          </button>
        </div>
      </div>
    )
  }

  const sendMessage = (text?: string) => {
    const content = (text ?? input).trim()
    if (!content) return
    setInput('')
    const message: CoachMessage = {
      id: `coach-user-${Date.now()}`,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    }
    addCoachMessage(coach.id, message)
    setCoachTyping(true)
    if (replyTimer.current) window.clearTimeout(replyTimer.current)
    replyTimer.current = window.setTimeout(() => {
      let reply = '收到，我看一下你的训练记录。建议今晚先把训练强度控制在 RPE 7，动作标准优先，有不适随时告诉我。'
      if (/准备|带什么|穿什么/.test(content)) {
        reply = '穿稳定的平底训练鞋，带水和毛巾就好。提前 5 分钟上线，我们会先做髋踝活动度评估和单腿测试，不会一上来就加重量。'
      } else if (/膝|疼|痛|伤/.test(content)) {
        reply = '明白。明天会先做台阶测试和单腿蹲，判断是髋控制还是膝主导的问题。训练中如果疼痛超过 3/10，我们就改箱式深蹲，不硬撑。'
      } else if (/时间|改约|迟到/.test(content)) {
        reply = '没问题。服务开始前 2 小时可以在订单里免费改约一次；如果临时有事，直接在这里告诉我，我帮你协调。'
      } else if (/饮食|吃|蛋白/.test(content)) {
        reply = '训练日先把蛋白质补到每公斤体重 1.6g 左右，晚餐不用刻意减碳水。你最近体重下降速度合适，别急着继续压热量。'
      }
      addCoachMessage(coach.id, {
        id: `coach-reply-${Date.now()}`,
        role: 'coach',
        content: reply,
        createdAt: new Date().toISOString(),
      })
      setCoachTyping(false)
    }, 1400)
  }

  const formatCallTime = () => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  return (
    <div className="page consultation-page">
      <div className="consultation-topbar">
        <button className="back-button" onClick={onBack}>
          <ArrowLeft size={17} />
          返回私教
        </button>
        <span className="consultation-safe">
          <ShieldCheck size={14} />
          服务过程受平台保障
        </span>
      </div>

      <div className="demo-banner">
        <Info size={15} />
        <span>
          <b>演示会话：</b>消息与通话均为本机模拟，不会发送给真实教练；聊天记录只保存在本机浏览器。
        </span>
      </div>

      <section className="consultation-head">
        <div className="consultation-coach">
          <CoachAvatar coach={coach} size={62} />
          <div>
            <div className="consultation-name">
              <h1>{coach.name}</h1>
              <BadgeCheck size={18} />
              <span className="consultation-online">
                <i />
                在线
              </span>
            </div>
            <p>{coach.title} · {coach.city}</p>
          </div>
        </div>
        <div className="consultation-service">
          <span>当前服务</span>
          <b>{pkg?.name ?? '1v1 咨询'}</b>
          <small>{booking.date} {booking.time} · {pkg?.duration}</small>
        </div>
        <div className="consultation-head-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => setTab('detail')}>
            <FileUp size={15} />
            服务详情
          </button>
          <button className="btn btn-dark btn-sm" onClick={() => setTab('video')}>
            <Video size={15} />
            视频通话
          </button>
        </div>
      </section>

      <div className="consultation-tabs">
        <button className={tab === 'chat' ? 'is-active' : ''} onClick={() => setTab('chat')}>
          <MessageCircle size={16} />
          图文咨询
          <span className="tab-unread">2</span>
        </button>
        <button className={tab === 'video' ? 'is-active' : ''} onClick={() => setTab('video')}>
          <Video size={16} />
          视频通话
        </button>
        <button className={tab === 'detail' ? 'is-active' : ''} onClick={() => setTab('detail')}>
          <Info size={16} />
          服务详情
        </button>
      </div>

      {tab === 'chat' && (
        <div className="consultation-layout">
          <section className="coach-chat-card">
            <div className="coach-chat-notice">
              <ShieldCheck size={14} />
              <span>所有对话受隐私保护。教练不会索要银行卡、验证码或站外转账。</span>
            </div>
            <div className="coach-chat-scroll" ref={scrollRef}>
              <div className="chat-date">服务对话 · 开始于昨天</div>
              {messages.map((message) => (
                <div key={message.id} className={`coach-message-row coach-message-row--${message.role}`}>
                  {message.role === 'coach' && <CoachAvatar coach={coach} size={32} />}
                  <div className={`coach-message-bubble coach-message-bubble--${message.role}`}>
                    <p>{message.content}</p>
                    <span>{msgTime(message.createdAt)}</span>
                  </div>
                </div>
              ))}
              {coachTyping && (
                <div className="coach-message-row coach-message-row--coach">
                  <CoachAvatar coach={coach} size={32} />
                  <div className="coach-message-bubble coach-message-bubble--coach coach-typing">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}
            </div>
            <div className="consultation-quick-replies">
              {QUICK_REPLIES.map((reply) => (
                <button key={reply} onClick={() => sendMessage(reply)}>
                  {reply}
                </button>
              ))}
            </div>
            <div className="consultation-composer">
              <button
                className="attach-button"
                onClick={() => showToast('演示环境', '正式版支持上传动作视频与体态照片，教练会在 24h 内点评。')}
                aria-label="上传附件"
              >
                <Paperclip size={18} />
              </button>
              <textarea
                rows={1}
                placeholder={`给${coach.name}教练发消息…`}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    sendMessage()
                  }
                }}
              />
              <button className="send-button" onClick={() => sendMessage()} disabled={!input.trim()} aria-label="发送消息">
                <Send size={18} />
              </button>
            </div>
          </section>

          <aside className="consultation-side">
            <section className="card session-card">
              <span className="card-eyebrow">SESSION</span>
              <h3>本次服务</h3>
              <div className="session-service-icon">
                {pkg?.type === 'video' ? <Video size={22} /> : pkg?.type === 'chat' ? <MessageCircle size={22} /> : <Sparkles size={22} />}
              </div>
              <b>{pkg?.name}</b>
              <p>{pkg?.desc}</p>
              <div className="session-info">
                <span>
                  <CalendarDays size={14} />
                  {booking.date}
                </span>
                <span>
                  <Clock3 size={14} />
                  {booking.time}
                </span>
              </div>
              <div className="session-features">
                {pkg?.features.slice(0, 3).map((feature) => (
                  <FeatureCheck key={feature}>{feature}</FeatureCheck>
                ))}
              </div>
              <button className="btn btn-ghost btn-block btn-sm" onClick={() => setTab('detail')}>
                查看订单与服务条款
              </button>
            </section>

            <section className="coach-note-card">
              <Sparkles size={18} />
              <div>
                <b>教练已看过你的档案</b>
                <p>周野教练已标记「右膝稳定性」为本次课程重点，并准备了箱式深蹲替代方案。</p>
              </div>
            </section>

            <section className="card prepare-card">
              <h3>上课前准备</h3>
              <ul>
                <li>
                  <span>01</span>
                  2×2 米训练空间与稳定网络
                </li>
                <li>
                  <span>02</span>
                  平底训练鞋、毛巾与水
                </li>
                <li>
                  <span>03</span>
                  提前 5 分钟测试摄像头
                </li>
              </ul>
            </section>
          </aside>
        </div>
      )}

      {tab === 'video' && (
        <div className="video-consultation">
          <div className={`video-stage ${inCall ? 'is-live' : ''}`}>
            <div className="video-stage-grid" />
            <div className="video-main-tile">
              <CoachAvatar coach={coach} size={150} />
              <div className="video-coach-name">
                <b>{coach.name}</b>
                <span>{inCall ? '正在视频通话' : '等待接通'}</span>
              </div>
              {!inCall && (
                <div className="video-waiting">
                  <span className="video-waiting-icon">
                    <Video size={28} />
                  </span>
                  <h3>{booking.date} {booking.time} 开始</h3>
                  <p>这是预约视频课。开始后教练会收到接通请求，本演示不会调用摄像头。</p>
                  <button className="btn btn-accent" onClick={() => setInCall(true)}>
                    <Phone size={16} />
                    模拟接通视频
                  </button>
                </div>
              )}
              {inCall && (
                <div className="video-timer">
                  <span className="rec-dot" />
                  LIVE {formatCallTime()}
                </div>
              )}
              <div className="video-quality">
                <i />
                高清 · 网络良好
              </div>
            </div>
            <div className={`video-self-tile ${cameraOn ? '' : 'is-off'}`}>
              <div className="self-placeholder">
                <span>{cameraOn ? '你' : <CameraOff size={24} />}</span>
                <small>{cameraOn ? '本地画面预览' : '摄像头已关闭'}</small>
              </div>
            </div>
            <div className="video-topbar">
              <span className="video-live-badge">
                <ShieldCheck size={13} />
                加密通话
              </span>
              <button className="video-icon-btn" onClick={() => showToast('画中画', '正式版支持小窗继续上课。')}>
                <Maximize2 size={17} />
              </button>
            </div>
            <div className="video-controls">
              <button className={muted ? 'is-off' : ''} onClick={() => setMuted(!muted)} aria-label="静音">
                {muted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>
              <button className={!cameraOn ? 'is-off' : ''} onClick={() => setCameraOn(!cameraOn)} aria-label="摄像头">
                {cameraOn ? <Camera size={20} /> : <CameraOff size={20} />}
              </button>
              <button className="control-decor" aria-label="音量">
                <Volume2 size={20} />
              </button>
              <button
                className="hangup"
                onClick={() => {
                  setInCall(false)
                  setSeconds(0)
                  showToast('通话已结束', '演示通话已结束，课程时长会记录在服务详情中。', 'default')
                }}
                aria-label="挂断"
              >
                {inCall ? <PhoneOff size={21} /> : <Phone size={21} />}
              </button>
            </div>
          </div>
          <aside className="video-side">
            <section className="card video-session-card">
              <span className="card-eyebrow">LIVE SESSION</span>
              <h3>{pkg?.name}</h3>
              <div className="video-session-coach">
                <CoachAvatar coach={coach} size={44} />
                <div>
                  <b>{coach.name}</b>
                  <span>{coach.title}</span>
                </div>
              </div>
              <div className="video-session-info">
                <div>
                  <span>预约时间</span>
                  <b>{booking.date} {booking.time}</b>
                </div>
                <div>
                  <span>本次重点</span>
                  <b>髋膝控制 · 深蹲模式</b>
                </div>
                <div>
                  <span>课程时长</span>
                  <b>{pkg?.duration}</b>
                </div>
              </div>
              <div className="video-demo-note">
                <Info size={14} />
                演示模式：视频画面为模拟占位，不会访问你的摄像头或麦克风。
              </div>
              <button className="btn btn-ghost btn-block btn-sm" onClick={() => setTab('chat')}>
                <MessageCircle size={15} />
                通话中也可以发文字
              </button>
            </section>
          </aside>
        </div>
      )}

      {tab === 'detail' && (
        <div className="service-detail-layout">
          <section className="card service-detail-main">
            <div className="service-detail-head">
              <span className="service-detail-icon">
                <ShieldCheck size={24} />
              </span>
              <div>
                <span className="card-eyebrow">SERVICE RECEIPT</span>
                <h2>订单与服务详情</h2>
                <p>预约编号 LB{booking.id.slice(-6).toUpperCase()}</p>
              </div>
              <span className="paid-badge">
                <CheckCircle2 size={14} />
                已支付
              </span>
            </div>

            <div className="service-receipt">
              <div className="receipt-coach">
                <CoachAvatar coach={coach} size={52} />
                <div>
                  <b>{coach.name}</b>
                  <span>{coach.title}</span>
                </div>
                <div className="receipt-price">
                  <span>实付</span>
                  <b>¥{booking.amount}</b>
                </div>
              </div>
              <div className="receipt-grid">
                <div>
                  <span>服务项目</span>
                  <b>{pkg?.name}</b>
                </div>
                <div>
                  <span>服务时间</span>
                  <b>{booking.date} {booking.time}</b>
                </div>
                <div>
                  <span>服务时长</span>
                  <b>{pkg?.duration}</b>
                </div>
                <div>
                  <span>支付方式</span>
                  <b>微信支付（演示）</b>
                </div>
              </div>
              {booking.note && (
                <div className="receipt-note">
                  <span>给教练的留言</span>
                  <p>{booking.note}</p>
                </div>
              )}
            </div>

            <div className="service-terms">
              <h3>服务条款</h3>
              <div>
                <span>01</span>
                <p>服务开始前 2 小时可免费改约一次，逾期改约需与教练协商。</p>
              </div>
              <div>
                <span>02</span>
                <p>教练迟到超过 10 分钟且未提前沟通，可申请全额退款。</p>
              </div>
              <div>
                <span>03</span>
                <p>训练建议不替代医疗诊断；如有急性疼痛，请先就医。</p>
              </div>
            </div>
          </section>

          <aside className="service-detail-side">
            <section className="card service-includes">
              <h3>服务包含</h3>
              {pkg?.features.map((feature) => (
                <div key={feature}>
                  <Check size={14} />
                  {feature}
                </div>
              ))}
            </section>
            <section className="card service-help">
              <h3>需要帮助？</h3>
              <p>订单、退款或服务问题，平台客服会在 10 分钟内响应。</p>
              <button className="btn btn-ghost btn-block btn-sm" onClick={() => showToast('客服已收到请求', '演示环境：正式版将接入在线客服。')}>
                联系平台客服
              </button>
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}
