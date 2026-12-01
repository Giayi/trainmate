import { useState } from 'react'
import {
  ArrowUpRight,
  Bell,
  BellRing,
  BrainCircuit,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleHelp,
  Copy,
  Dumbbell,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Video,
} from 'lucide-react'
import { COACHES } from '../data'
import { useApp } from '../store'
import {
  calcBMR,
  calcMacros,
  calcStreak,
  calcTargetCalories,
  estimateBodyFat,
  getBMIResult,
  idealWeightRange,
} from '../lib/fitness'
import { getLLMStatus } from '../services/llm'
import { useAuth } from '../auth'
import { maskPhone } from '../services/auth'
import { CoachAvatar, Modal, PageHeading } from '../components/ui'

interface ProfileProps {
  onEditProfile: () => void
  onNavigate: (path: string) => void
  onEnterConsultation: (coachId: string, bookingId: string) => void
}

export default function Profile({ onEditProfile, onNavigate, onEnterConsultation }: ProfileProps) {
  const { profile, plan, checkins, bookings, coachNotifications, resetDemo, showToast } = useApp()
  const { user, mode: authMode, busy: authBusy, logout } = useAuth()
  const [llmModal, setLlmModal] = useState(false)
  const [reminders, setReminders] = useState(true)
  const [weeklyReport, setWeeklyReport] = useState(true)
  const [coachMessagesNotify, setCoachMessagesNotify] = useState(true)
  const bmi = getBMIResult(profile.height, profile.weight)
  const bodyFat = estimateBodyFat(profile)
  const macros = calcMacros(profile)
  const targetKcal = calcTargetCalories(profile)
  const streak = calcStreak(checkins)
  const ideal = idealWeightRange(profile.height)
  const llm = getLLMStatus()
  const myCoachNotices = coachNotifications
    .filter((notice) => notice.studentIds.includes('lin-xiaoman'))
    .slice(0, 3)
  const noticeTime = (iso: string) => {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return new Intl.DateTimeFormat('zh-CN', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)
  }
  const envSnippet = `VITE_LLM_BASE_URL=https://api.openai.com/v1
VITE_LLM_API_KEY=sk-your-key
VITE_LLM_MODEL=gpt-4o-mini`

  const copyEnv = async () => {
    try {
      await navigator.clipboard.writeText(envSnippet)
      showToast('配置已复制', '粘贴到项目根目录的 .env.local 文件中即可。', 'success')
    } catch {
      showToast('复制失败', '请手动选择配置文本。', 'warning')
    }
  }

  const handleLogout = async () => {
    await logout()
    showToast('已退出登录', '本机的演示数据仍会保留，随时可以重新登录。', 'success')
  }

  return (
    <div className="page profile-page">
      <PageHeading
        eyebrow="ACCOUNT & SETTINGS"
        title="我的练伴"
        description="身体数据、付费服务与大模型接入，都集中在这里。"
        actions={
          <button className="btn btn-dark" onClick={onEditProfile}>
            <Pencil size={16} />
            编辑身体档案
          </button>
        }
      />

      <section className="profile-hero">
        <span className="profile-hero-arc" />
        <div className="profile-identity">
          <div className="profile-avatar">
            <span>{profile.name.slice(-1)}</span>
            <i />
          </div>
          <div className="profile-identity-copy">
            <div className="profile-name-row">
              <h2>{profile.name}</h2>
              <span className="plus-badge">
                <Sparkles size={12} />
                PLUS
              </span>
            </div>
            <p>第 37 天 · 减脂塑形周期</p>
            <div className="profile-tags">
              <span>{profile.goal}</span>
              <span>{profile.level}</span>
              <span>{profile.bodyType}</span>
            </div>
          </div>
        </div>
        <div className="profile-hero-stats">
          <div>
            <span>BMI</span>
            <b>{bmi.value.toFixed(1)}</b>
            <small>{bmi.label}</small>
          </div>
          <div>
            <span>当前体重</span>
            <b>{profile.weight}<small>kg</small></b>
            <small>目标 {profile.targetWeight}kg</small>
          </div>
          <div>
            <span>连续训练</span>
            <b>{streak}<small>天</small></b>
            <small>本周 {plan.daysPerWeek} 练</small>
          </div>
          <div>
            <span>服务订单</span>
            <b>{bookings.length}<small>笔</small></b>
            <small>{bookings.filter((item) => item.status === 'upcoming').length} 个待开始</small>
          </div>
        </div>
      </section>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="card body-profile-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">BODY PROFILE</span>
                <h3>身体档案</h3>
              </div>
              <button className="text-link" onClick={onEditProfile}>
                编辑
                <ArrowUpRight size={14} />
              </button>
            </div>
            <div className="profile-data-grid">
              <div>
                <span>性别</span>
                <b>{profile.gender === 'female' ? '女' : '男'}</b>
              </div>
              <div>
                <span>年龄</span>
                <b>{profile.age} <small>岁</small></b>
              </div>
              <div>
                <span>身高</span>
                <b>{profile.height} <small>cm</small></b>
              </div>
              <div>
                <span>体重</span>
                <b>{profile.weight} <small>kg</small></b>
              </div>
              <div>
                <span>体脂估算</span>
                <b>{bodyFat.toFixed(1)} <small>%</small></b>
              </div>
              <div>
                <span>基础代谢</span>
                <b>{calcBMR(profile)} <small>kcal</small></b>
              </div>
              <div>
                <span>健康体重</span>
                <b>{ideal.min}–{ideal.max} <small>kg</small></b>
              </div>
              <div>
                <span>伤病 / 限制</span>
                <b className={profile.injury !== '无' ? 'text-warn' : ''}>{profile.injury || '无'}</b>
              </div>
            </div>
            <div className="body-profile-foot">
              <Target size={16} />
              <p>每日目标 {targetKcal} kcal · 蛋白质 {macros.protein}g · 饮水 {(macros.water / 1000).toFixed(1)}L</p>
              <button onClick={() => onNavigate('plan')}>
                查看计划
                <ChevronRight size={14} />
              </button>
            </div>
          </section>

          <section className="card orders-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">SERVICE ORDERS</span>
                <h3>我的付费服务</h3>
              </div>
              <button className="text-link" onClick={() => onNavigate('coaches')}>
                去预约
                <ArrowUpRight size={14} />
              </button>
            </div>
            {bookings.length ? (
              <div className="order-list">
                {bookings.map((booking) => {
                  const coach = COACHES.find((item) => item.id === booking.coachId)
                  const pkg = coach?.packages.find((item) => item.id === booking.packageId)
                  if (!coach) return null
                  return (
                    <div className="order-row" key={booking.id}>
                      <CoachAvatar coach={coach} size={44} />
                      <div className="order-main">
                        <b>{coach.name} · {pkg?.name}</b>
                        <span>{booking.date} {booking.time} · {pkg?.duration}</span>
                      </div>
                      <b className="order-amount">¥{booking.amount}</b>
                      <span className={`order-status ${booking.status === 'upcoming' ? 'is-upcoming' : ''}`}>
                        {booking.status === 'upcoming' ? '待开始' : '已完成'}
                      </span>
                      {booking.status === 'upcoming' && (
                        <button className="btn btn-ghost btn-sm" onClick={() => onEnterConsultation(coach.id, booking.id)}>
                          进入
                          <Video size={14} />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="order-empty">
                <Video size={20} />
                <p>还没有付费咨询记录，去挑一位适合你的真人教练。</p>
                <button className="btn btn-dark btn-sm" onClick={() => onNavigate('coaches')}>
                  浏览教练
                </button>
              </div>
            )}
          </section>

          <section className={`llm-config-card ${llm.connected ? 'is-connected' : ''}`}>
            <div className="llm-config-head">
              <span className="llm-config-icon">
                <BrainCircuit size={22} />
              </span>
              <div>
                <span className="card-eyebrow">AI ENGINE</span>
                <h3>大模型接入</h3>
              </div>
              <span className={`llm-status ${llm.connected ? 'is-on' : ''}`}>
                <i />
                {llm.connected ? '已连接' : '演示模式'}
              </span>
            </div>
            <p>
              {llm.connected
                ? `当前已通过 ${llm.model} 提供 AI 教练回复，并保留本地风险规则进行二次过滤。`
                : '当前使用本地策略引擎模拟 AI 回复。接口与数据结构已经预留，填入环境变量即可切换为真实大模型。'}
            </p>
            <div className="llm-config-meta">
              <div>
                <span>接口类型</span>
                <b>OpenAI Compatible</b>
              </div>
              <div>
                <span>接入文件</span>
                <b>src/services/llm.ts</b>
              </div>
              <div>
                <span>当前模型</span>
                <b>{llm.model}</b>
              </div>
            </div>
            <div className="llm-config-actions">
              <button className="btn btn-dark btn-sm" onClick={() => setLlmModal(true)}>
                <KeyRound size={15} />
                查看接入说明
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => showToast('本地演示引擎运行正常', '对话、计划生成和饮食建议均可正常体验。', 'success')}>
                <RefreshCcw size={14} />
                测试引擎
              </button>
            </div>
          </section>
        </div>

        <aside className="profile-side">
          <section className="card account-auth-card">
            <div className="account-auth-head">
              <span className="card-eyebrow">ACCOUNT</span>
              <h3>{user ? '账号已登录' : '登录你的账号'}</h3>
            </div>
            {user ? (
              <>
                <div className="account-auth-user">
                  <span className="account-auth-avatar">{user.name.slice(0, 1)}</span>
                  <div>
                    <b>{user.name}</b>
                    <span>{maskPhone(user.phone)}</span>
                  </div>
                  <span className={`auth-mode-chip is-${authMode}`}>
                    <i />
                    {authMode === 'api' ? '服务端' : '演示'}
                  </span>
                </div>
                <div className="account-auth-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('auth')}>
                    账号中心
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={handleLogout} disabled={authBusy}>
                    <LogOut size={14} />
                    退出登录
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="account-auth-copy">登录后账号信息会保存在当前设备；未登录也可以继续体验全部演示功能。</p>
                <div className="account-auth-actions">
                  <button className="btn btn-dark btn-sm" onClick={() => onNavigate('auth')}>
                    <LogIn size={15} />
                    登录 / 注册
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="member-card">
            <div className="member-card-head">
              <span className="member-logo">
                <Dumbbell size={17} />
              </span>
              <span>练伴 PLUS</span>
              <Sparkles size={16} />
            </div>
            <h3>AI 教练不限次<br />真人私教专属价</h3>
            <p>当前会员有效期至 2027.05.18</p>
            <div className="member-card-foot">
              <span>剩余 2 次视频咨询</span>
              <button onClick={() => onNavigate('coaches')}>
                去使用
                <ArrowUpRight size={14} />
              </button>
            </div>
            <span className="member-ring member-ring--one" />
            <span className="member-ring member-ring--two" />
          </section>

          <button className="coach-console-entry" onClick={() => onNavigate('studio')}>
            <span className="coach-console-icon">
              <BriefcaseBusiness size={20} />
            </span>
            <span className="coach-console-copy">
              <span className="card-eyebrow">COACH MODE</span>
              <b>进入教练工作台</b>
              <small>排期 · 通知学员 · 生成训练计划</small>
            </span>
            <ArrowUpRight size={18} />
          </button>

          {myCoachNotices.length > 0 && (
            <section className="card coach-notice-card">
              <div className="card-head">
                <div>
                  <span className="card-eyebrow">FROM YOUR COACH</span>
                  <h3>教练消息</h3>
                </div>
                <BellRing size={17} />
              </div>
              <div className="coach-notice-list">
                {myCoachNotices.map((notice) => (
                  <div key={notice.id}>
                    <span className={`coach-notice-icon ${notice.status === 'scheduled' ? 'is-scheduled' : ''}`}>
                      <BellRing size={12} />
                    </span>
                    <div>
                      <b>{notice.title}</b>
                      <p>{notice.content}</p>
                      <small>
                        {noticeTime(notice.createdAt)} · {notice.status === 'scheduled' ? '定时发送' : notice.readRate > 0 ? '已读' : '新消息'}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="card preferences-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">PREFERENCES</span>
                <h3>提醒与通知</h3>
              </div>
              <Bell size={18} />
            </div>
            <div className="preference-list">
              <button className="preference-row" onClick={() => setReminders(!reminders)}>
                <div>
                  <b>训练提醒</b>
                  <span>训练日 18:30 提醒</span>
                </div>
                <i className={`switch ${reminders ? 'is-on' : ''}`}>
                  <span />
                </i>
              </button>
              <button className="preference-row" onClick={() => setWeeklyReport(!weeklyReport)}>
                <div>
                  <b>每周报告</b>
                  <span>周日生成训练与饮食总结</span>
                </div>
                <i className={`switch ${weeklyReport ? 'is-on' : ''}`}>
                  <span />
                </i>
              </button>
              <button className="preference-row" onClick={() => setCoachMessagesNotify(!coachMessagesNotify)}>
                <div>
                  <b>教练消息</b>
                  <span>真人教练回复时通知我</span>
                </div>
                <i className={`switch ${coachMessagesNotify ? 'is-on' : ''}`}>
                  <span />
                </i>
              </button>
            </div>
          </section>

          <section className="card account-card">
            <h3>账号与支持</h3>
            <button onClick={() => showToast('客服', '演示环境：正式版将接入在线客服与工单系统。')}>
              <CircleHelp size={17} />
              帮助与客服
              <ChevronRight size={15} />
            </button>
            <button onClick={() => showToast('隐私设置', '你的体测数据仅用于生成训练与饮食建议。')}>
              <Lock size={17} />
              隐私与数据
              <ChevronRight size={15} />
            </button>
            <button onClick={() => onNavigate('auth')}>
              <LogIn size={17} />
              账号与登录
              <ChevronRight size={15} />
            </button>
            <div className="account-version">
              <span>练伴 TRAINMATE</span>
              <b>v0.1.0 · Demo</b>
            </div>
          </section>

          <button className="reset-demo" onClick={resetDemo}>
            <RefreshCcw size={15} />
            清空本机数据并重新引导
          </button>
          <p className="profile-disclaimer">
            练伴提供的训练与营养建议用于健康管理，不替代专业医疗诊断。如有慢性疾病、孕期或术后恢复需求，请先咨询医生。
          </p>
        </aside>
      </div>

      <Modal open={llmModal} onClose={() => setLlmModal(false)} size="lg" panelClassName="llm-modal">
        <div className="llm-modal-content">
          <div className="llm-modal-head">
            <span className="llm-config-icon">
              <BrainCircuit size={24} />
            </span>
            <div>
              <p className="eyebrow">DEVELOPER GUIDE</p>
              <h2>接入你自己的大模型</h2>
              <p>已预留 OpenAI 兼容接口，支持任意兼容 Chat Completions 的模型服务。</p>
            </div>
          </div>

          <div className="llm-steps">
            <div>
              <span>01</span>
              <div>
                <b>创建环境变量文件</b>
                <p>在项目根目录新建 <code>.env.local</code>，填入接口地址、Key 与模型名。</p>
              </div>
            </div>
            <div>
              <span>02</span>
              <div>
                <b>重启开发服务器</b>
                <p>Vite 会重新注入 <code>VITE_LLM_*</code> 变量，AI 教练自动切换到真实模型。</p>
              </div>
            </div>
            <div>
              <span>03</span>
              <div>
                <b>生产环境加代理</b>
                <p>不要在前端暴露 API Key。上线时请通过服务端 <code>/api/chat</code> 代理请求，并加入鉴权、限流与内容审核。</p>
              </div>
            </div>
          </div>

          <div className="code-block">
            <div className="code-block-head">
              <span>.env.local</span>
              <button onClick={copyEnv}>
                <Copy size={13} />
                复制
              </button>
            </div>
            <pre>{envSnippet}</pre>
          </div>

          <div className="llm-interface">
            <span className="card-eyebrow">INTERFACE</span>
            <h3>核心调用位置</h3>
            <div>
              <code>askCoach(messages, context)</code>
              <span>AI 教练对话，自动读取档案、计划与最近打卡</span>
            </div>
            <div>
              <code>requestPlanGeneration(localPlan)</code>
              <span>计划生成入口，可替换为服务端结构化输出</span>
            </div>
            <div>
              <code>planForProfile(profile, prefs)</code>
              <span>当前本地策略引擎，离线时自动兜底</span>
            </div>
          </div>

          <div className="llm-security">
            <ShieldCheck size={17} />
            <p>
              <b>安全提示：</b>API Key 仅用于本地演示，请勿提交到 Git 仓库。生产环境建议在服务端注入密钥，并对模型输出做动作风险与医疗建议过滤。
            </p>
          </div>

          <div className="llm-modal-foot">
            <span>
              <Check size={14} />
              接口文件：src/services/llm.ts
            </span>
            <button className="btn btn-dark" onClick={() => setLlmModal(false)}>
              知道了
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
