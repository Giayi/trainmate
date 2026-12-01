import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Phone,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { useApp } from '../store'
import { useAuth } from '../auth'
import { DEMO_ACCOUNT, maskPhone, probeAuthServer, type CodePurpose } from '../services/auth'
import { PageHeading } from '../components/ui'

interface AuthPageProps {
  initialMode?: string
  onNavigate: (path: string) => void
}

type Tab = 'login' | 'register'
type Method = 'password' | 'code'
type View = 'auth' | 'reset'
type FormKind = 'login-password' | 'login-code' | 'register' | 'reset'

interface FormValues {
  phone: string
  password: string
  confirm: string
  name: string
  code: string
}

const PHONE_PATTERN = /^1[3-9]\d{9}$/
const CODE_PATTERN = /^\d{6}$/
const RESEND_SECONDS = 60

function validateForm(kind: FormKind, values: FormValues): string {
  if (!PHONE_PATTERN.test(values.phone)) return '请输入 11 位手机号（1 开头的中国大陆号码）'
  if (kind === 'login-code') return CODE_PATTERN.test(values.code) ? '' : '请输入 6 位短信验证码'
  if (values.password.length < 8) return '密码至少需要 8 位字符'
  if (values.password.length > 72) return '密码不能超过 72 位字符'
  if (kind === 'reset') return values.password === values.confirm ? '' : '两次输入的密码不一致'
  if (kind === 'register') {
    if (!values.name.trim()) return '给自己取一个昵称吧'
    if (values.name.trim().length > 30) return '昵称不能超过 30 个字符'
    if (values.password !== values.confirm) return '两次输入的密码不一致'
  }
  return ''
}

export default function Auth({ initialMode, onNavigate }: AuthPageProps) {
  const { showToast } = useApp()
  const { user, mode: authMode, busy, ready, login, register, sendCode, loginByCode, resetPassword, logout } = useAuth()
  const [tab, setTab] = useState<Tab>(initialMode === 'register' ? 'register' : 'login')
  const [method, setMethod] = useState<Method>('password')
  const [view, setView] = useState<View>('auth')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState<Record<CodePurpose, number>>({ LOGIN: 0, RESET: 0 })
  const [sending, setSending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [health, setHealth] = useState<{ state: 'checking' | 'configured' | 'unconfigured' | 'unreachable'; devCode: boolean }>(
    authMode === 'api' ? { state: 'checking', devCode: false } : { state: 'configured', devCode: false },
  )

  useEffect(() => {
    if (authMode !== 'api') return
    let cancelled = false
    probeAuthServer().then((result) => {
      if (cancelled) return
      if (!result) setHealth({ state: 'unreachable', devCode: false })
      else if (!result.configured) setHealth({ state: 'unconfigured', devCode: false })
      else setHealth({ state: 'configured', devCode: result.devCode })
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (initialMode === 'register' || initialMode === 'login') {
      setTab(initialMode)
      setView('auth')
    }
  }, [initialMode])

  useEffect(() => {
    if (cooldown.LOGIN <= 0 && cooldown.RESET <= 0) return
    const timer = window.setTimeout(() => {
      setCooldown((current) => ({
        LOGIN: Math.max(0, current.LOGIN - 1),
        RESET: Math.max(0, current.RESET - 1),
      }))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const formKind: FormKind =
    view === 'reset' ? 'reset' : tab === 'register' ? 'register' : method === 'code' ? 'login-code' : 'login-password'
  const codePurpose: CodePurpose = view === 'reset' ? 'RESET' : 'LOGIN'

  const resetTransient = () => {
    setCode('')
    setError('')
    setConfirm('')
  }

  const switchTab = (next: Tab) => {
    setTab(next)
    setView('auth')
    resetTransient()
  }

  const switchMethod = (next: Method) => {
    setMethod(next)
    resetTransient()
  }

  const openReset = () => {
    setView('reset')
    setTab('login')
    resetTransient()
  }

  const fillDemo = () => {
    setTab('login')
    setView('auth')
    setMethod('password')
    setPhone(DEMO_ACCOUNT.phone)
    setPassword(DEMO_ACCOUNT.password)
    resetTransient()
  }

  const handleSendCode = async () => {
    const value = phone.trim()
    if (!PHONE_PATTERN.test(value)) {
      setError('请先填写正确的 11 位手机号')
      return
    }
    const purpose = codePurpose
    if (sending || cooldown[purpose] > 0) return
    setError('')
    setSending(true)
    try {
      const result = await sendCode(value, purpose)
      setCooldown((current) => ({ ...current, [purpose]: RESEND_SECONDS }))
      if (result.devCode) {
        setCode(result.devCode)
        showToast('验证码已发送', `演示环境直接返回 ${result.devCode}，已自动填入。`, 'success')
      } else {
        showToast('验证码已发送', `${maskPhone(value)} 收信后填写，${Math.max(1, Math.round(result.expiresIn / 60))} 分钟内有效。`, 'success')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '验证码发送失败，请稍后再试')
    } finally {
      setSending(false)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const values: FormValues = { phone: phone.trim(), password, name, confirm, code: code.trim() }
    const message = validateForm(formKind, values)
    if (message) {
      setError(message)
      return
    }
    setError('')
    try {
      if (formKind === 'reset') {
        await resetPassword({ phone: values.phone, code: values.code, password })
        setPassword('')
        setConfirm('')
        setCode('')
        setView('auth')
        setMethod('password')
        showToast('密码已重置', '用新密码登录即可，旧的登录状态已全部失效。', 'success')
        return
      }
      if (formKind === 'login-code') {
        const next = await loginByCode({ phone: values.phone, code: values.code })
        showToast('登录成功', `验证码已通过，欢迎回来，${next.name}。`, 'success')
      } else if (tab === 'login') {
        const next = await login({ phone: values.phone, password })
        showToast('登录成功', `欢迎回来，${next.name}。你的训练档案已就绪。`, 'success')
      } else {
        const next = await register({ phone: values.phone, password, name: name.trim() })
        showToast('注册成功', `${next.name}，账号已创建，开始记录你的第一周训练吧。`, 'success')
      }
      onNavigate('profile')
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请稍后再试')
    }
  }

  const handleLogout = async () => {
    await logout()
    setPassword('')
    setConfirm('')
    setError('')
    showToast('已退出登录', '本机的演示数据仍会保留，随时可以重新登录。', 'success')
  }

  return (
    <div className="page auth-page">
      <PageHeading
        eyebrow="ACCOUNT · 登录与注册"
        title="登录练伴，训练数据跟着账号走"
        description="注册后使用服务端账号登录；训练计划与打卡数据暂存本机，云端同步仍在开发中。未登录也可以先体验全部功能。"
        actions={
          <span className={`auth-mode-chip is-${authMode}`}>
            <i />
            {authMode === 'api' ? '服务端账号' : '本地演示'}
          </span>
        }
      />

      <div className="auth-layout">
        <aside className="auth-hero">
          <span className="auth-hero-ring auth-hero-ring--one" />
          <span className="auth-hero-ring auth-hero-ring--two" />
          <div className="auth-hero-brand">
            <span className="brand-mark">练</span>
            <div>
              <b>练伴</b>
              <span>TRAINMATE</span>
            </div>
          </div>

          <div className="auth-hero-copy">
            <p className="eyebrow">TRAIN WITH ONE ACCOUNT</p>
            <h2>
              一次登录，
              <br />
              训练记录、计划与预约都跟着你。
            </h2>
            <p>AI 教练、真人私教、打卡数据共用同一份身体档案，随时接着练。</p>
          </div>

          <ul className="auth-benefits">
            <li>
              <ShieldCheck size={17} />
              <div>
                <b>密码加密存储</b>
                <span>
                  {authMode === 'api' ? 'PBKDF2 哈希 + JWT 会话，由服务端校验。' : 'SHA-256 加盐摘要，仅保存在本浏览器。'}
                </span>
              </div>
            </li>
            <li>
              <Smartphone size={17} />
              <div>
                <b>长期训练档案</b>
                <span>体重趋势、依从性与教练反馈持续累积。</span>
              </div>
            </li>
            <li>
              <Sparkles size={17} />
              <div>
                <b>AI 教练记得你</b>
                <span>训练计划与打卡自动成为对话上下文。</span>
              </div>
            </li>
          </ul>

          <div className="auth-hero-note">
            <span className={`auth-mode-chip is-${authMode}`}>
              <i />
              {authMode === 'api' ? '已连接服务端 API' : '本地演示模式'}
            </span>
            <p>
              {authMode === 'api'
                ? '账号由 Cloudflare Pages Functions + Neon PostgreSQL 校验，刷新凭证保存在 httpOnly Cookie 中。'
                : '未配置 VITE_API_BASE_URL，账号数据仅保存在当前浏览器；部署后端并填入地址后自动切换服务端校验。'}
            </p>
          </div>
        </aside>

        <section className="auth-panel card">
          {!user && authMode === 'api' && (health.state === 'unconfigured' || health.state === 'unreachable') && (
            <div className={`auth-server-banner is-${health.state}`} role="status">
              <AlertCircle size={16} />
              <div>
                <b>{health.state === 'unconfigured' ? '认证服务尚未配置' : '暂时无法连接认证服务'}</b>
                <span>
                  {health.state === 'unconfigured'
                    ? '服务端缺少 DATABASE_URL / JWT_ACCESS_SECRET / PASSWORD_PEPPER 环境变量，注册与登录暂不可用；本机的训练、打卡功能不受影响。'
                    : '请检查网络后刷新重试；本机的训练、打卡功能不受影响。'}
                </span>
              </div>
            </div>
          )}
          {user ? (
            <div className="auth-logged">
              <div className="auth-logged-head">
                <span className="auth-avatar-lg">{user.name.slice(0, 1)}</span>
                <div>
                  <h3>{user.name}</h3>
                  <p>
                    {maskPhone(user.phone)} · {user.roles.includes('COACH') ? '教练账号' : '学员账号'}
                  </p>
                </div>
              </div>

              <div className="auth-meta">
                <div>
                  <span>登录方式</span>
                  <b>{authMode === 'api' ? '服务端账号 · JWT' : '本地演示账号'}</b>
                </div>
                <div>
                  <span>登录状态</span>
                  <b className="is-ok">
                    <CheckCircle2 size={14} />
                    已登录{ready ? '' : '（同步中）'}
                  </b>
                </div>
                <div>
                  <span>数据存储</span>
                  <b>{authMode === 'api' ? '账号在服务端 · 训练数据在本机' : '当前浏览器 localStorage'}</b>
                </div>
              </div>

              {authMode === 'local' && (
                <p className="auth-note">
                  本地演示账号仅保存在这台设备上，清除浏览器数据后需要重新注册；部署后端后会自动切换为服务端账号。
                </p>
              )}

              <div className="auth-logged-actions">
                <button className="btn btn-dark" onClick={() => onNavigate('profile')}>
                  进入我的练伴
                  <ArrowRight size={15} />
                </button>
                <button className="btn btn-ghost" onClick={handleLogout} disabled={busy}>
                  <LogOut size={15} />
                  退出登录
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="auth-form-head">
                <h3>
                  {formKind === 'reset'
                    ? '重置登录密码'
                    : formKind === 'login-code'
                      ? '验证码登录'
                      : tab === 'login'
                        ? '欢迎回来'
                        : '创建你的练伴账号'}
                </h3>
                <p>
                  {formKind === 'reset'
                    ? '验证手机号后设置新密码，其他设备上的登录状态会同时失效。'
                    : formKind === 'login-code'
                      ? '不想记密码？手机号加 6 位验证码就能进来，首次使用会自动建号。'
                      : tab === 'login'
                        ? '用手机号登录，继续上次的训练节奏。'
                        : '30 秒完成注册，档案会与新账号一起保存。'}
                </p>
              </div>

              {view === 'auth' && (
                <div className="auth-tabs" role="tablist" aria-label="登录或注册">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    className={`auth-tab ${tab === 'login' ? 'is-active' : ''}`}
                    onClick={() => switchTab('login')}
                  >
                    登录
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'register'}
                    className={`auth-tab ${tab === 'register' ? 'is-active' : ''}`}
                    onClick={() => switchTab('register')}
                  >
                    注册
                  </button>
                </div>
              )}

              {view === 'auth' && tab === 'login' && (
                <div className="auth-tabs auth-tabs--sub" role="tablist" aria-label="登录方式">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={method === 'password'}
                    className={`auth-tab ${method === 'password' ? 'is-active' : ''}`}
                    onClick={() => switchMethod('password')}
                  >
                    密码登录
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={method === 'code'}
                    className={`auth-tab ${method === 'code' ? 'is-active' : ''}`}
                    onClick={() => switchMethod('code')}
                  >
                    验证码登录
                  </button>
                </div>
              )}

              <form className="auth-form" onSubmit={submit} noValidate>
                {view === 'auth' && tab === 'register' && (
                  <div className="auth-field">
                    <label className="form-label" htmlFor="auth-name">
                      昵称
                    </label>
                    <div className="auth-input-wrap">
                      <UserRound size={16} className="auth-input-icon" />
                      <input
                        id="auth-name"
                        className="form-input auth-input"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="训练时怎么称呼你"
                        autoComplete="nickname"
                        maxLength={30}
                      />
                    </div>
                  </div>
                )}

                <div className="auth-field">
                  <label className="form-label" htmlFor="auth-phone">
                    手机号
                  </label>
                  <div className="auth-input-wrap">
                    <Phone size={16} className="auth-input-icon" />
                    <input
                      id="auth-phone"
                      className="form-input auth-input"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 11))}
                      placeholder="11 位手机号"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={11}
                    />
                  </div>
                </div>

                {formKind !== 'login-password' && formKind !== 'register' && (
                  <div className="auth-field">
                    <label className="form-label" htmlFor="auth-code">
                      短信验证码
                    </label>
                    <div className="auth-input-wrap auth-code-wrap">
                      <MessageSquare size={16} className="auth-input-icon" />
                      <input
                        id="auth-code"
                        className="form-input auth-input"
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6 位验证码"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                      />
                      <button
                        type="button"
                        className="auth-code-btn"
                        onClick={handleSendCode}
                        disabled={sending || cooldown[codePurpose] > 0}
                      >
                        {cooldown[codePurpose] > 0
                          ? `${cooldown[codePurpose]}s 后重发`
                          : sending
                            ? '发送中…'
                            : '获取验证码'}
                      </button>
                    </div>
                    <p className="auth-hint">
                      {authMode === 'api'
                        ? health.devCode
                          ? '演示环境尚未接入短信通道：验证码会直接返回并自动填入。'
                          : health.state === 'unconfigured'
                            ? '认证服务尚未配置，验证码功能暂不可用。'
                            : '短信通道尚未接入，若收不到验证码请改用密码登录。'
                        : '本地演示模式不会真的发短信，验证码直接返回并自动填入。'}
                    </p>
                  </div>
                )}

                {formKind !== 'login-code' && (
                  <div className="auth-field">
                    <label className="form-label" htmlFor="auth-password">
                      {formKind === 'reset' ? '新密码' : '密码'}
                    </label>
                    <div className="auth-input-wrap">
                      <Lock size={16} className="auth-input-icon" />
                      <input
                        id="auth-password"
                        className="form-input auth-input"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="至少 8 位字符"
                        autoComplete={formKind === 'login-password' ? 'current-password' : 'new-password'}
                        maxLength={72}
                      />
                      <button
                        type="button"
                        className="auth-eye"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? '隐藏密码' : '显示密码'}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                )}

                {(formKind === 'register' || formKind === 'reset') && (
                  <div className="auth-field">
                    <label className="form-label" htmlFor="auth-confirm">
                      {formKind === 'reset' ? '确认新密码' : '确认密码'}
                    </label>
                    <div className="auth-input-wrap">
                      <KeyRound size={16} className="auth-input-icon" />
                      <input
                        id="auth-confirm"
                        className="form-input auth-input"
                        type={showPassword ? 'text' : 'password'}
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                        placeholder="再输入一次密码"
                        autoComplete="new-password"
                        maxLength={72}
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <p className="auth-error" role="alert">
                    <AlertCircle size={15} />
                    <span>{error}</span>
                  </p>
                )}

                <button className="btn btn-dark auth-submit" type="submit" disabled={busy}>
                  {busy ? <LoaderCircle size={16} className="auth-spin" /> : <LogIn size={16} />}
                  {busy
                    ? '正在处理…'
                    : formKind === 'reset'
                      ? '重置密码'
                      : formKind === 'login-code'
                        ? '验证码登录'
                        : tab === 'login'
                          ? '登录'
                          : '注册并登录'}
                </button>
              </form>

              {authMode === 'local' ? (
                <div className="auth-demo">
                  <div>
                    <b>演示账号</b>
                    <span>
                      {DEMO_ACCOUNT.phone} / {DEMO_ACCOUNT.password}
                    </span>
                  </div>
                  <button type="button" onClick={fillDemo}>
                    一键填入
                  </button>
                </div>
              ) : (
                <div className="auth-demo">
                  <div>
                    <b>服务端账号</b>
                    <span>请求发送至 /api/v1/auth，登录状态由 JWT + 刷新 Cookie 维护。</span>
                  </div>
                </div>
              )}

              <div className="auth-foot">
                {view === 'reset' ? (
                  <button type="button" className="auth-back" onClick={() => setView('auth')}>
                    <ArrowLeft size={14} />
                    返回登录
                  </button>
                ) : (
                  <>
                    <span>{tab === 'login' ? '还没有账号？' : '已经有账号？'}</span>
                    <button type="button" onClick={() => switchTab(tab === 'login' ? 'register' : 'login')}>
                      {tab === 'login' ? '立即注册' : '去登录'}
                    </button>
                    {tab === 'login' && (
                      <button type="button" className="auth-back" onClick={openReset}>
                        忘记密码？
                      </button>
                    )}
                  </>
                )}
                <button type="button" className="auth-skip" onClick={() => onNavigate('home')}>
                  先逛逛，不登录
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
