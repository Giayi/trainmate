import { useMemo, useState, type CSSProperties } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Info,
  MapPin,
  MessageCircle,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  UsersRound,
  Video,
} from 'lucide-react'
import { COACHES, REVIEW_TAGS } from '../data'
import { useApp } from '../store'
import type { Coach } from '../types'
import { CoachAvatar, PageHeading, Rating } from '../components/ui'

interface CoachesProps {
  onOpenCoach: (coach: Coach) => void
  onEnterConsultation: (coachId: string, bookingId: string) => void
  onNavigate: (path: string) => void
}

export default function Coaches({ onOpenCoach, onEnterConsultation, onNavigate }: CoachesProps) {
  const { bookings } = useApp()
  const [filter, setFilter] = useState('全部')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    return COACHES.filter((coach) => {
      if (filter !== '全部' && !coach.tags.includes(filter) && !coach.specialties.some((item) => item.includes(filter))) {
        return false
      }
      if (!query.trim()) return true
      const keyword = query.trim().toLowerCase()
      return [coach.name, coach.en, coach.title, coach.city, coach.tags.join(' '), coach.specialties.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(keyword)
    })
  }, [filter, query])

  const upcoming = bookings.filter((booking) => booking.status === 'upcoming')

  return (
    <div className="page coaches-page">
      <PageHeading
        eyebrow="1:1 HUMAN COACHING · 真人私教"
        title="动作有人看，坚持有人陪"
        description="演示版真人私教 · 教练资料、价格与保障条款均为示例，可体验预约 / 动作点评 / 图文咨询的完整流程。"
        actions={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('studio')}>
              <BriefcaseBusiness size={15} />
              教练工作台
            </button>
            <div className="coach-count">
              <span className="online-dot" />
              38 位教练在线
            </div>
          </>
        }
      />

      <div className="demo-banner">
        <Info size={15} />
        <span>
          <b>演示版私教：</b>教练资料、评价与价格均为示例内容；预约、支付与聊天记录只保存在本机浏览器，不会联系真实教练，也不会产生真实扣款。
        </span>
      </div>

      <section className="coaches-hero">
        <div className="coaches-hero-copy">
          <span className="coaches-hero-badge">
            <ShieldCheck size={14} />
            平台认证 · 真实资质
          </span>
          <h2>
            动作错一点，<br />
            长期差很多。
          </h2>
          <p>把训练交给真正懂身体的人。首次沟通可先描述目标与伤病史，教练会给出适合你的服务建议。</p>
          <div className="coaches-hero-stats">
            <div>
              <b>4.9</b>
              <span>平均评分</span>
            </div>
            <div>
              <b>20<span>min</span></b>
              <span>平均响应</span>
            </div>
            <div>
              <b>8,200<span>+</span></b>
              <span>累计服务</span>
            </div>
          </div>
        </div>
        <div className="service-type-grid">
          <button className="service-type-card" onClick={() => onOpenCoach(COACHES[0])}>
            <span className="service-type-icon">
              <Video size={21} />
            </span>
            <div>
              <b>实时视频私教</b>
              <p>45–50 分钟，教练实时看动作、调节强度。</p>
            </div>
            <ArrowUpRight size={16} />
          </button>
          <button className="service-type-card" onClick={() => onOpenCoach(COACHES[2])}>
            <span className="service-type-icon service-type-icon--lime">
              <Play size={21} />
            </span>
            <div>
              <b>动作视频点评</b>
              <p>上传训练视频，获得逐帧标注与改进步骤。</p>
            </div>
            <ArrowUpRight size={16} />
          </button>
          <button className="service-type-card" onClick={() => onOpenCoach(COACHES[1])}>
            <span className="service-type-icon service-type-icon--lavender">
              <MessageCircle size={21} />
            </span>
            <div>
              <b>7 天图文咨询</b>
              <p>计划调整、动作疑问，7 天内不限次提问。</p>
            </div>
            <ArrowUpRight size={16} />
          </button>
        </div>
        <span className="coaches-hero-arc" />
      </section>

      {upcoming.length > 0 && (
        <section className="my-bookings">
          <div className="my-bookings-head">
            <div>
              <span className="card-eyebrow">MY SESSIONS</span>
              <h2>我的预约</h2>
            </div>
            <span>{upcoming.length} 个进行中</span>
          </div>
          <div className="booking-list">
            {upcoming.map((booking) => {
              const coach = COACHES.find((item) => item.id === booking.coachId)
              const pkg = coach?.packages.find((item) => item.id === booking.packageId)
              if (!coach) return null
              return (
                <div className="booking-row" key={booking.id}>
                  <CoachAvatar coach={coach} size={52} />
                  <div className="booking-row-main">
                    <div>
                      <b>{coach.name}</b>
                      <span className="verified-mini">
                        <BadgeCheck size={13} />
                        已认证
                      </span>
                    </div>
                    <p>{pkg?.name} · {pkg?.duration}</p>
                  </div>
                  <div className="booking-row-time">
                    <CalendarDays size={15} />
                    <span>{booking.date} {booking.time}</span>
                  </div>
                  <span className="booking-status">
                    <span />
                    待开始
                  </span>
                  <button
                    className="btn btn-dark btn-sm"
                    onClick={() => onEnterConsultation(coach.id, booking.id)}
                  >
                    进入咨询室
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <div className="coach-filter-bar">
        <div className="coach-filter-tabs">
          {REVIEW_TAGS.map((tag) => (
            <button key={tag} className={filter === tag ? 'is-active' : ''} onClick={() => setFilter(tag)}>
              {tag}
            </button>
          ))}
        </div>
        <div className="coach-filter-right">
          <div className="coach-search">
            <UsersRound size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索教练 / 城市"
              aria-label="搜索教练"
            />
          </div>
          <span className="coach-result">{filtered.length} 位教练</span>
        </div>
      </div>

      <div className="coach-grid">
        {filtered.map((coach) => (
          <article
            className="coach-card"
            key={coach.id}
            style={{ '--coach-accent': coach.accent } as CSSProperties}
          >
            <div className="coach-card-portrait">
              <span className="coach-portrait-word">{coach.en.split(' ')[0]}</span>
              <CoachAvatar coach={coach} size={132} className="coach-card-avatar" />
              <div className="coach-portrait-bottom">
                <span className="coach-status">
                  <i />
                  {coach.nextAvailable} 可约
                </span>
                <span className="coach-city">
                  <MapPin size={12} />
                  {coach.city}
                </span>
              </div>
              <span className="coach-portrait-ring" />
            </div>

            <div className="coach-card-body">
              <div className="coach-card-top">
                <div>
                  <div className="coach-name-row">
                    <h3>{coach.name}</h3>
                    <BadgeCheck size={18} className="verified-icon" />
                  </div>
                  <p>{coach.title} · {coach.years} 年经验</p>
                </div>
                <div className="coach-rating">
                  <Rating value={coach.rating} count={coach.reviewCount} />
                  <span>{coach.students} 名学员</span>
                </div>
              </div>

              <div className="coach-tags">
                {coach.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>

              <p className="coach-card-bio">{coach.bio}</p>

              <div className="coach-card-quote">
                <Star size={14} fill="currentColor" />
                <span>{coach.reviews[0].text}</span>
              </div>

              <div className="coach-card-foot">
                <div className="coach-price">
                  <span>起</span>
                  <b>¥{coach.priceFrom}</b>
                  <small>/ 次</small>
                </div>
                <div className="coach-response">
                  <Clock3 size={13} />
                  {coach.responseTime.replace('通常 ', '')}
                </div>
                <button className="btn btn-dark btn-sm" onClick={() => onOpenCoach(coach)}>
                  查看主页
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <section className="coach-guarantee">
        <div className="guarantee-head">
          <span className="guarantee-icon">
            <ShieldCheck size={22} />
          </span>
          <div>
            <b>练伴服务保障</b>
            <p>每次付费咨询都有明确的交付标准，让钱花在真正有效的指导上。</p>
          </div>
        </div>
        <div className="guarantee-grid">
          <div>
            <CheckCircle2 size={16} />
            <span><b>实名认证</b>资质与教学经历人工审核</span>
          </div>
          <div>
            <CheckCircle2 size={16} />
            <span><b>准时开始</b>迟到 10 分钟以上可全额退款</span>
          </div>
          <div>
            <CheckCircle2 size={16} />
            <span><b>售后保障</b>服务未交付可申请平台介入</span>
          </div>
          <div>
            <CheckCircle2 size={16} />
            <span><b>本地留存</b>预约与咨询记录仅保存在本机浏览器</span>
          </div>
        </div>
        <button className="guarantee-cta" onClick={() => onOpenCoach(COACHES[0])}>
          <Sparkles size={15} />
          不确定选谁？查看匹配建议
          <ArrowUpRight size={14} />
        </button>
      </section>
    </div>
  )
}
