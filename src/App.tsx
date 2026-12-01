import { useEffect, useMemo, useState } from 'react'
import {
  Banana,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  CircleCheckBig,
  Dumbbell,
  Home as HomeIcon,
  LayoutGrid,
  LogIn,
  ScanLine,
  Search,
  Sparkles,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { dateLabelCN } from './lib/fitness'
import Home from './pages/Home'
import Plan from './pages/Plan'
import AICoach from './pages/AICoach'
import Coaches from './pages/Coaches'
import Equipment from './pages/Equipment'
import CheckIn from './pages/CheckIn'
import Profile from './pages/Profile'
import Consultation from './pages/Consultation'
import CoachStudio from './pages/CoachStudio'
import Pet from './pages/Pet'
import PoseLab from './pages/PoseLab'
import Auth from './pages/Auth'
import Onboarding from './pages/Onboarding'
import { useAuth } from './auth'
import { useApp } from './store'
import type { Coach, Equipment as EquipmentType, PlanDay } from './types'
import { EquipmentDetail } from './components/EquipmentDetail'
import { CoachBooking } from './components/CoachBooking'
import { ProfileEditor } from './components/ProfileEditor'
import { WorkoutSession } from './components/WorkoutSession'
import { ToastViewport } from './components/ui'

type PageName =
  | 'home'
  | 'plan'
  | 'ai'
  | 'coaches'
  | 'equipment'
  | 'checkin'
  | 'profile'
  | 'consult'
  | 'studio'
  | 'pet'
  | 'pose'
  | 'auth'

interface Route {
  page: PageName
  params: string[]
}

const PAGE_META: Record<PageName, { label: string; group: string }> = {
  home: { label: '今日概览', group: '训练' },
  plan: { label: '训练计划', group: '训练' },
  checkin: { label: '打卡与恢复', group: '训练' },
  equipment: { label: '器械库', group: '训练' },
  pose: { label: '姿势检测', group: '训练' },
  ai: { label: 'AI 教练', group: '陪伴' },
  coaches: { label: '真人私教', group: '陪伴' },
  consult: { label: '私教咨询室', group: '陪伴' },
  pet: { label: '小猴养成', group: '陪伴' },
  profile: { label: '我的练伴', group: '账户' },
  auth: { label: '登录与注册', group: '账户' },
  studio: { label: '教练工作台', group: '教练端' },
}

interface NavItem {
  page: PageName
  label: string
  icon: LucideIcon
  badge?: string
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: '训练',
    items: [
      { page: 'home', label: '今日概览', icon: HomeIcon },
      { page: 'plan', label: '训练计划', icon: LayoutGrid },
      { page: 'checkin', label: '打卡与饮食', icon: CircleCheckBig },
      { page: 'equipment', label: '器械库', icon: Dumbbell },
      { page: 'pose', label: '姿势检测', icon: ScanLine, badge: 'AI' },
    ],
  },
  {
    label: '陪伴',
    items: [
      { page: 'ai', label: 'AI 教练', icon: Sparkles, badge: 'AI' },
      { page: 'pet', label: '小猴养成', icon: Banana, badge: 'IP' },
      { page: 'coaches', label: '真人私教', icon: UsersRound, badge: '1v1' },
    ],
  },
  {
    label: '教练端',
    items: [{ page: 'studio', label: '教练工作台', icon: BriefcaseBusiness, badge: 'COACH' }],
  },
  {
    label: '账户',
    items: [
      { page: 'auth', label: '登录 / 注册', icon: LogIn },
      { page: 'profile', label: '我的练伴', icon: UserRound },
    ],
  },
]

function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const parts = raw.split('/').filter(Boolean)
  const page = (parts[0] || 'home') as PageName
  if (!PAGE_META[page]) return { page: 'home', params: [] }
  return { page, params: parts.slice(1) }
}

function navigate(path: string) {
  window.location.hash = `#/${path}`
}

export default function App() {
  const { showToast, onboarded } = useApp()
  const { user, mode: authMode } = useAuth()
  const [route, setRoute] = useState<Route>(parseHash)
  const [profileOpen, setProfileOpen] = useState(false)
  const [equipment, setEquipment] = useState<EquipmentType | null>(null)
  const [coach, setCoach] = useState<Coach | null>(null)
  const [workoutDay, setWorkoutDay] = useState<PlanDay | null>(null)

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash())
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    }
    window.addEventListener('hashchange', onHash)
    if (!window.location.hash) window.location.hash = '#/home'
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    document.title = `${PAGE_META[route.page].label} · 练伴 TRAINMATE`
  }, [route.page])

  const go = (path: string) => {
    if (window.location.hash === `#/${path}`) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    navigate(path)
  }

  const navGroups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => !(item.page === 'auth' && user)),
      })).filter((group) => group.items.length > 0),
    [user],
  )

  const activePage = route.page === 'consult' ? 'coaches' : route.page
  const meta = PAGE_META[route.page]
  const isConsult = route.page === 'consult'
  const isStudio = route.page === 'studio'

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return (
          <Home
            onEditProfile={() => setProfileOpen(true)}
            onStartWorkout={setWorkoutDay}
            onOpenEquipment={setEquipment}
            onOpenCoach={setCoach}
            onNavigate={go}
          />
        )
      case 'plan':
        return <Plan onStartWorkout={setWorkoutDay} onOpenEquipment={setEquipment} />
      case 'ai':
        return <AICoach onNavigate={go} />
      case 'coaches':
        return (
          <Coaches
            onOpenCoach={setCoach}
            onEnterConsultation={(coachId, bookingId) => go(`consult/${coachId}/${bookingId}`)}
            onNavigate={go}
          />
        )
      case 'equipment':
        return <Equipment onOpenEquipment={setEquipment} onNavigate={go} />
      case 'checkin':
        return <CheckIn onNavigate={go} />
      case 'profile':
        return (
          <Profile
            onEditProfile={() => setProfileOpen(true)}
            onNavigate={go}
            onEnterConsultation={(coachId, bookingId) => go(`consult/${coachId}/${bookingId}`)}
          />
        )
      case 'consult':
        return (
          <Consultation
            coachId={route.params[0]}
            bookingId={route.params[1]}
            onBack={() => go('coaches')}
            onNavigate={go}
          />
        )
      case 'auth':
        return <Auth initialMode={route.params[0]} onNavigate={go} />
      case 'studio':
        return <CoachStudio onNavigate={go} />
      case 'pet':
        return <Pet onNavigate={go} />
      case 'pose':
        return <PoseLab onNavigate={go} />
      default:
        return null
    }
  }

  if (!onboarded) {
    return (
      <>
        <Onboarding />
        <ToastViewport />
      </>
    )
  }

  return (
    <div className={`app-shell ${isConsult ? 'is-consult' : ''} ${isStudio ? 'is-studio' : ''}`}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark">练</span>
          <div>
            <b>练伴</b>
            <span>TRAINMATE</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-label">{group.label}</span>
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.page}
                    className={`nav-link ${activePage === item.page ? 'is-active' : ''} ${item.page === 'ai' ? 'nav-link--ai' : ''}`}
                    onClick={() => go(item.page)}
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                    {item.badge && <span className="nav-badge">{item.badge}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-engine">
          <span className="engine-dot is-on" />
          <div>
            <b>小燃 AI 在线</b>
            <span>演示引擎 · 可接入大模型</span>
          </div>
          <button onClick={() => go('profile')} aria-label="查看 AI 配置">
            <ChevronDown size={15} />
          </button>
        </div>

        <button className="sidebar-user" onClick={() => go(user ? 'profile' : 'auth')}>
          <span className="sidebar-avatar">{user ? user.name.slice(0, 1) : '访'}</span>
          <div>
            <b>{user ? user.name : '未登录'}</b>
            <span>
              {user
                ? authMode === 'api'
                  ? '服务端账号 · 已登录'
                  : '本地演示账号 · 已登录'
                : '登录 / 注册'}
            </span>
          </div>
          <span className="sidebar-user-arrow">↗</span>
        </button>
      </aside>

      <div className="app-main">
        <header className={`topbar ${isConsult ? 'topbar--consult' : ''}`}>
          <div className="topbar-left">
            <button className="mobile-brand" onClick={() => go('home')} aria-label="练伴首页">
              <span className="brand-mark brand-mark--small">练</span>
              <b>练伴</b>
            </button>
            <div className="topbar-breadcrumb">
              <span>{meta.group}</span>
              <i>/</i>
              <b>{meta.label}</b>
            </div>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">
              <CalendarDays size={15} />
              {dateLabelCN()}
            </span>
            <button
              className="topbar-search"
              onClick={() => go('equipment')}
              aria-label="搜索器械"
            >
              <Search size={17} />
            </button>
            <button
              className="topbar-utility topbar-utility--pet"
              onClick={() => go('pet')}
              aria-label="小猴养成"
              title="小猴养成"
            >
              <Banana size={17} />
              <span className="topbar-utility-dot" />
            </button>
            <button
              className="topbar-utility"
              onClick={() => go('pose')}
              aria-label="姿势检测"
              title="姿势检测"
            >
              <ScanLine size={17} />
            </button>
            <button
              className="topbar-bell"
              onClick={() => showToast('（演示）2 条新消息', '周野教练发来一条课前提醒；你的本周训练报告已生成。', 'default')}
              aria-label="通知"
            >
              <Bell size={18} />
              <i />
            </button>
            <button className="topbar-user" onClick={() => go(user ? 'profile' : 'auth')}>
              {user ? (
                <span className="topbar-avatar">{user.name.slice(0, 1)}</span>
              ) : (
                <span className="topbar-avatar topbar-avatar--guest">
                  <LogIn size={14} />
                </span>
              )}
              <span className="topbar-user-copy">
                <b>{user ? user.name : '登录 / 注册'}</b>
                <small>{user ? (authMode === 'api' ? 'API' : 'LOCAL') : 'ACCOUNT'}</small>
              </span>
              <ChevronDown size={14} />
            </button>
          </div>
        </header>

        <main className="page-container" key={route.page}>
          {renderPage()}
        </main>
      </div>

      <nav className="mobile-tabbar">
        {[
          { page: 'home' as const, label: '首页', icon: HomeIcon },
          { page: 'plan' as const, label: '计划', icon: LayoutGrid },
          { page: 'ai' as const, label: 'AI', icon: Sparkles, primary: true },
          { page: 'coaches' as const, label: '私教', icon: UsersRound },
          { page: 'profile' as const, label: '我的', icon: UserRound },
        ].map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.page}
              className={`mobile-tab ${activePage === item.page ? 'is-active' : ''} ${item.primary ? 'mobile-tab--primary' : ''}`}
              onClick={() => go(item.page)}
            >
              <span className="mobile-tab-icon">
                <Icon size={item.primary ? 22 : 20} />
              </span>
              <span>{item.label}</span>
              {item.primary && <i className="mobile-tab-glow" />}
            </button>
          )
        })}
      </nav>

      <ProfileEditor open={profileOpen} onClose={() => setProfileOpen(false)} />
      <EquipmentDetail equipment={equipment} onClose={() => setEquipment(null)} onNavigate={go} />
      <CoachBooking
        coach={coach}
        onClose={() => setCoach(null)}
        onEnterConsultation={(coachId, bookingId) => go(`consult/${coachId}/${bookingId}`)}
      />
      <WorkoutSession
        day={workoutDay}
        onClose={() => setWorkoutDay(null)}
        onDone={(destination) => {
          setWorkoutDay(null)
          go(destination)
        }}
      />
      <ToastViewport />
    </div>
  )
}
