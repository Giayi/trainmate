import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Video,
} from 'lucide-react'
import { useApp } from '../store'
import type { Booking, Coach, ServicePackage } from '../types'
import { CoachAvatar, FeatureCheck, Modal, Rating } from './ui'

interface CoachBookingProps {
  coach: Coach | null
  onClose: () => void
  onEnterConsultation: (coachId: string, bookingId: string) => void
}

function getDateOptions() {
  const options = []
  for (let i = 0; i < 4; i++) {
    const date = new Date()
    date.setDate(date.getDate() + i)
    const label = i === 0 ? '今天' : i === 1 ? '明天' : `周${['日', '一', '二', '三', '四', '五', '六'][date.getDay()]}`
    options.push({
      key: date.toISOString().slice(0, 10),
      label,
      date: `${date.getMonth() + 1}/${date.getDate()}`,
    })
  }
  return options
}

function serviceIcon(type: ServicePackage['type']) {
  if (type === 'video') return <Video size={15} />
  if (type === 'videoReview') return <Sparkles size={15} />
  return <MessageCircle size={15} />
}

export function CoachBooking({ coach, onClose, onEnterConsultation }: CoachBookingProps) {
  const { addBooking, ensureCoachThread, showToast } = useApp()
  const [packageId, setPackageId] = useState('')
  const [dateKey, setDateKey] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const [stage, setStage] = useState<'select' | 'pay' | 'success'>('select')
  const [payment, setPayment] = useState('wechat')
  const [paying, setPaying] = useState(false)
  const [created, setCreated] = useState<Booking | null>(null)
  const dateOptions = useMemo(getDateOptions, [])

  useEffect(() => {
    if (!coach) return
    setPackageId(coach.packages[0]?.id ?? '')
    setDateKey(dateOptions[0].key)
    setTime(coach.id === 'zhou-ye' ? '19:30' : coach.id === 'lin-zhixia' ? '10:00' : '15:00')
    setNote('')
    setStage('select')
    setPaying(false)
    setCreated(null)
  }, [coach, dateOptions])

  if (!coach) return null
  const selectedPackage = coach.packages.find((item) => item.id === packageId) ?? coach.packages[0]
  const date = dateOptions.find((item) => item.key === dateKey) ?? dateOptions[0]
  const times = coach.id === 'zhou-ye' ? ['19:30', '20:30', '21:30'] : coach.id === 'lin-zhixia' ? ['10:00', '14:00', '16:30'] : ['15:00', '18:30', '21:00']

  const goPay = () => {
    if (!selectedPackage) return
    setStage('pay')
  }

  const pay = () => {
    if (!selectedPackage || !coach) return
    setPaying(true)
    window.setTimeout(() => {
      const booking: Booking = {
        id: `bk-${Date.now()}`,
        coachId: coach.id,
        packageId: selectedPackage.id,
        date: date.label === '今天' || date.label === '明天' ? date.label : `${date.label} ${date.date}`,
        time,
        status: 'upcoming',
        amount: selectedPackage.price,
        paid: true,
        note,
        createdAt: new Date().toISOString(),
      }
      addBooking(booking)
      ensureCoachThread(coach.id)
      setCreated(booking)
      setPaying(false)
      setStage('success')
      showToast('（演示）预约已创建', `${coach.name} · ${selectedPackage.name} ${date.label} ${time} · 模拟支付，未发生真实扣款`, 'success')
    }, 900)
  }

  return (
    <Modal open={Boolean(coach)} onClose={onClose} size="xl" panelClassName="coach-booking-modal">
      <div className="coach-booking">
        <div className="coach-booking-hero" style={{ '--coach-accent': coach.accent } as CSSProperties}>
          <span className="booking-hero-glow" />
          <CoachAvatar coach={coach} size={96} />
          <div className="coach-booking-identity">
            <div className="coach-verified">
              <BadgeCheck size={15} />
              平台认证教练
            </div>
            <h2>{coach.name} <span>{coach.en}</span></h2>
            <p>{coach.title}</p>
            <div className="coach-booking-meta">
              <Rating value={coach.rating} count={coach.reviewCount} light />
              <span><MapPin size={13} />{coach.city}</span>
              <span><Clock3 size={13} />{coach.responseTime}</span>
            </div>
          </div>
          <div className="coach-booking-hero-stat">
            <b>{coach.years}</b>
            <span>年教学</span>
            <i />
            <b>{coach.students}</b>
            <span>学员</span>
          </div>
        </div>

        {stage === 'success' && created ? (
          <div className="booking-success">
            <span className="success-icon">
              <CheckCircle2 size={38} />
            </span>
            <p className="eyebrow">BOOKING CONFIRMED · DEMO</p>
            <h3>预约已创建（演示）</h3>
            <p>模拟支付未扣款；教练资料与联系流程均为演示内容，预约记录只保存在本机浏览器。</p>
            <div className="success-ticket">
              <div className="success-ticket-main">
                <span>预约编号</span>
                <b>LB{created.id.slice(-6).toUpperCase()}</b>
                <h4>{coach.name} · {selectedPackage?.name}</h4>
                <p>{created.date} {created.time} · {selectedPackage?.duration}</p>
              </div>
              <div className="success-ticket-price">
                <span>模拟支付</span>
                <b>¥{created.amount}</b>
                <small>微信支付 · 演示</small>
              </div>
              <div className="ticket-dash" />
            </div>
            <div className="success-actions">
              <button className="btn btn-ghost" onClick={onClose}>
                稍后再说
              </button>
              <button
                className="btn btn-accent"
                onClick={() => {
                  onClose()
                  onEnterConsultation(coach.id, created.id)
                }}
              >
                进入咨询室
                <ArrowRight size={16} />
              </button>
            </div>
            <p className="demo-note">演示环境：本次支付为模拟流程，未产生真实扣款。</p>
          </div>
        ) : (
          <div className="coach-booking-layout">
            <div className="coach-booking-content">
              <section className="booking-section">
                <div className="booking-section-head">
                  <span>01</span>
                  <div>
                    <h3>关于教练</h3>
                    <p>真实资质与学员评价</p>
                  </div>
                </div>
                <p className="coach-bio">{coach.bio}</p>
                <div className="coach-specialties">
                  {coach.specialties.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
                <div className="cert-list">
                  {coach.certifications.map((item) => (
                    <span key={item}>
                      <ShieldCheck size={14} />
                      {item}
                    </span>
                  ))}
                </div>
              </section>

              <section className="booking-section">
                <div className="booking-section-head">
                  <span>02</span>
                  <div>
                    <h3>学员评价</h3>
                    <p>{coach.rating} 分 · {coach.reviewCount} 条真实评价</p>
                  </div>
                </div>
                <div className="review-list">
                  {coach.reviews.map((review) => (
                    <div className="review-card" key={review.name}>
                      <div className="review-head">
                        <span className="review-avatar">{review.name.slice(0, 1)}</span>
                        <div>
                          <b>{review.name}</b>
                          <span className="review-stars">
                            {Array.from({ length: 5 }).map((_, index) => (
                              <Star key={index} size={11} fill="currentColor" />
                            ))}
                          </span>
                        </div>
                        <span className="review-tag">{review.tag}</span>
                      </div>
                      <p>{review.text}</p>
                    </div>
                  ))}
                </div>
              </section>

              {stage === 'pay' ? (
                <section className="booking-section payment-section">
                  <div className="booking-section-head">
                    <span>03</span>
                    <div>
                      <h3>选择支付方式</h3>
                      <p>演示环境不会真实扣款</p>
                    </div>
                  </div>
                  <div className="payment-methods">
                    {[
                      { id: 'wechat', label: '微信支付', hint: '推荐', color: '#09B83E' },
                      { id: 'alipay', label: '支付宝', hint: '', color: '#1677FF' },
                      { id: 'balance', label: '练伴余额', hint: '¥1,280.00', color: '#FF5B27' },
                    ].map((method) => (
                      <button
                        key={method.id}
                        className={`payment-method ${payment === method.id ? 'is-active' : ''}`}
                        onClick={() => setPayment(method.id)}
                      >
                        <span className="payment-dot" style={{ background: method.color }} />
                        <b>{method.label}</b>
                        <span>{method.hint}</span>
                        <i className="radio-dot">{payment === method.id && <span />}</i>
                      </button>
                    ))}
                  </div>
                  <div className="payment-secure">
                    <Lock size={14} />
                    支付信息已加密 · 支持随时申请退款
                  </div>
                  <div className="payment-mobile-bar">
                    <div>
                      <span>应付</span>
                      <b>¥{selectedPackage?.price}</b>
                    </div>
                    <button className="btn btn-accent" onClick={pay} disabled={paying}>
                      {paying ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} />}
                      {paying ? '支付中…' : '确认支付'}
                    </button>
                  </div>
                </section>
              ) : (
                <section className="booking-section note-section">
                  <div className="booking-section-head">
                    <span>03</span>
                    <div>
                      <h3>给教练留言</h3>
                      <p>选填，帮助教练提前准备</p>
                    </div>
                  </div>
                  <textarea
                    className="form-textarea"
                    placeholder="例如：右膝偶尔不适，想学习深蹲和硬拉的标准动作……"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </section>
              )}
            </div>

            <aside className="booking-panel">
              <div className="booking-panel-head">
                <span className="card-eyebrow">BOOK A SESSION</span>
                <h3>选择服务</h3>
              </div>

              <div className="package-list">
                {coach.packages.map((item) => (
                  <button
                    key={item.id}
                    className={`package-option ${packageId === item.id ? 'is-active' : ''}`}
                    onClick={() => setPackageId(item.id)}
                  >
                    <span className="package-icon">{serviceIcon(item.type)}</span>
                    <span className="package-copy">
                      <b>{item.name}</b>
                      <small>{item.duration}</small>
                    </span>
                    <span className="package-price">¥{item.price}</span>
                    <i className="radio-dot">{packageId === item.id && <span />}</i>
                  </button>
                ))}
              </div>

              <div className="booking-divider" />
              <div className="booking-label">
                <CalendarDays size={14} />
                选择日期
              </div>
              <div className="date-options">
                {dateOptions.map((item) => (
                  <button
                    key={item.key}
                    className={dateKey === item.key ? 'is-active' : ''}
                    onClick={() => setDateKey(item.key)}
                  >
                    <span>{item.label}</span>
                    <b>{item.date}</b>
                  </button>
                ))}
              </div>

              <div className="booking-label">
                <Clock3 size={14} />
                可约时间
              </div>
              <div className="time-options">
                {times.map((item) => (
                  <button key={item} className={time === item ? 'is-active' : ''} onClick={() => setTime(item)}>
                    {item}
                  </button>
                ))}
              </div>

              <div className="booking-panel-note">
                <div className="booking-label">
                  <MessageCircle size={14} />
                  给教练留言（选填）
                </div>
                <textarea
                  className="form-textarea"
                  placeholder="例如：右膝偶尔不适，想学习深蹲的标准动作……"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>

              <div className="booking-features">
                {selectedPackage?.features.slice(0, 3).map((feature) => (
                  <FeatureCheck key={feature}>{feature}</FeatureCheck>
                ))}
              </div>

              <div className="booking-total">
                <div>
                  <span>合计</span>
                  <b>¥{selectedPackage?.price}</b>
                </div>
                <small>含平台服务保障 · 不满意可申请售后</small>
              </div>

              {stage === 'pay' ? (
                <div className="booking-pay-actions">
                  <button className="btn btn-ghost" onClick={() => setStage('select')}>
                    返回修改
                  </button>
                  <button className="btn btn-accent btn-block" onClick={pay} disabled={paying}>
                    {paying ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} />}
                    {paying ? '支付中…' : `支付 ¥${selectedPackage?.price}`}
                  </button>
                </div>
              ) : (
                <button className="btn btn-accent btn-block" onClick={goPay}>
                  立即预约
                  <ArrowRight size={16} />
                </button>
              )}
              <p className="booking-disclaimer">
                <Lock size={12} />
                演示支付 · 不会产生真实扣款
              </p>
            </aside>
          </div>
        )}
      </div>
    </Modal>
  )
}
