import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  COACHES,
  COACH_STUDENTS,
  DEFAULT_PET,
  DEFAULT_PLAN,
  DEFAULT_PROFILE,
  SEED_BOOKINGS,
  SEED_CHECKINS,
  SEED_COACH_MESSAGES,
  SEED_COACH_NOTIFICATIONS,
  SEED_COACH_SESSIONS,
} from './data'
import { planForProfile, todayISO } from './lib/fitness'
import type {
  Booking,
  ChatMessage,
  Checkin,
  CoachMessage,
  CoachNotification,
  CoachSession,
  PetState,
  Profile,
  ToastItem,
  TrainingPlan,
} from './types'

const STORAGE_KEY = 'lianban-demo-state-v1'

interface AppState {
  profile: Profile
  plan: TrainingPlan
  checkins: Checkin[]
  bookings: Booking[]
  aiMessages: ChatMessage[]
  coachMessages: Record<string, CoachMessage[]>
  savedEquipment: string[]
  coachSessions: CoachSession[]
  coachNotifications: CoachNotification[]
  coachPlans: Record<string, TrainingPlan>
  pet: PetState
}

interface AppContextValue extends AppState {
  toasts: ToastItem[]
  updateProfile: (profile: Profile) => void
  applyPlan: (plan: TrainingPlan) => void
  saveCheckin: (checkin: Checkin) => void
  addBooking: (booking: Booking) => void
  addAIMessage: (message: ChatMessage) => void
  addCoachMessage: (coachId: string, message: CoachMessage) => void
  ensureCoachThread: (coachId: string) => void
  completeWorkout: (dayId: string, duration: number, kcal: number) => void
  toggleSavedEquipment: (id: string) => void
  addCoachSession: (session: CoachSession) => void
  updateCoachSession: (id: string, updates: Partial<CoachSession>) => void
  addCoachNotification: (notification: CoachNotification) => void
  setStudentPlan: (studentId: string, plan: TrainingPlan) => void
  claimPetTask: (periodKey: string, taskId: string, xp: number, bananas: number, bond?: number) => void
  feedPet: () => void
  hitWoodfish: () => void
  renamePet: (name: string) => void
  showToast: (title: string, description?: string, tone?: ToastItem['tone']) => void
  dismissToast: (id: number) => void
  resetDemo: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

function seedAIMessages(): ChatMessage[] {
  const now = Date.now()
  return [
    {
      id: 'ai-welcome',
      role: 'assistant',
      content:
        '下午好，小满。我看了你本周的打卡：已完成 4 次训练，平均 RPE 7.0，恢复状态不错。\n\n今天可以安排「下肢力量 · A」，我会重点提醒你右膝的稳定性。想先聊训练、饮食，还是让我帮你调整今天的强度？',
      createdAt: new Date(now - 5 * 60000).toISOString(),
      source: 'local',
    },
    {
      id: 'ai-plan-brief',
      role: 'assistant',
      content:
        '我先把今天的训练拆成 3 件事：\n• 热身 5 分钟：髋踝活动 + 原地高抬腿\n• 主训练：高脚杯深蹲、罗马尼亚硬拉、臀推，主项 RPE 控制在 7–8\n• 收尾：平板支撑 + 5 分钟拉伸\n\n右膝不稳定时，保加利亚分腿蹲改成箱式深蹲，脚后跟垫高 2cm，先做单侧控制测试。',
      createdAt: new Date(now - 4 * 60000).toISOString(),
      source: 'local',
    },
    {
      id: 'ai-nutrition-brief',
      role: 'assistant',
      content:
        '饮食上，今天目标 1,762 kcal、蛋白质 110g。你已记录早餐和午餐，晚餐优先补 35–40g 蛋白质，主食不用刻意减。训练后 30 分钟内先喝水，再补一份蛋白。',
      createdAt: new Date(now - 3 * 60000).toISOString(),
      source: 'local',
    },
  ]
}

function createInitialState(): AppState {
  const chen = COACH_STUDENTS.find((student) => student.id === 'chen-ke')
  const yu = COACH_STUDENTS.find((student) => student.id === 'yu-xiaoyu')
  return {
    profile: DEFAULT_PROFILE,
    plan: JSON.parse(JSON.stringify(DEFAULT_PLAN)) as TrainingPlan,
    checkins: SEED_CHECKINS.map((c) => ({ ...c })),
    bookings: SEED_BOOKINGS.map((b) => ({ ...b })),
    aiMessages: seedAIMessages(),
    coachMessages: {
      'zhou-ye': SEED_COACH_MESSAGES.map((m) => ({ ...m })),
    },
    savedEquipment: ['dumbbell', 'treadmill'],
    coachSessions: SEED_COACH_SESSIONS.map((session) => ({ ...session })),
    coachNotifications: SEED_COACH_NOTIFICATIONS.map((notice) => ({ ...notice })),
    coachPlans: {
      'lin-xiaoman': JSON.parse(JSON.stringify(DEFAULT_PLAN)) as TrainingPlan,
      ...(chen ? { 'chen-ke': planForProfile(chen.profile) } : {}),
      ...(yu ? { 'yu-xiaoyu': planForProfile(yu.profile) } : {}),
    },
    pet: { ...DEFAULT_PET, claimedTasks: {} },
  }
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialState()
    const parsed = JSON.parse(raw) as Partial<AppState>
    const fallback = createInitialState()
    const oldPet = parsed.pet as unknown as Record<string, unknown> | undefined
    const oldName = typeof oldPet?.name === 'string' ? oldPet.name.trim() : ''
    // 「小焰」是上一版 IP 的默认名：只有从没改过名的旧存档才迁移成小猴
    const petName =
      !oldName || (oldName === '小焰' && oldPet?.nameCustomized !== true)
        ? fallback.pet.name
        : oldName.slice(0, 12)
    return {
      profile: { ...fallback.profile, ...(parsed.profile ?? {}) },
      plan: parsed.plan?.days?.length ? parsed.plan : fallback.plan,
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : fallback.checkins,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : fallback.bookings,
      aiMessages: parsed.aiMessages?.length ? parsed.aiMessages : fallback.aiMessages,
      coachMessages: parsed.coachMessages ?? fallback.coachMessages,
      savedEquipment: Array.isArray(parsed.savedEquipment) ? parsed.savedEquipment : fallback.savedEquipment,
      coachSessions: Array.isArray(parsed.coachSessions) ? parsed.coachSessions : fallback.coachSessions,
      coachNotifications: Array.isArray(parsed.coachNotifications)
        ? parsed.coachNotifications
        : fallback.coachNotifications,
      coachPlans: parsed.coachPlans && Object.keys(parsed.coachPlans).length ? parsed.coachPlans : fallback.coachPlans,
      pet: {
        ...fallback.pet,
        ...(parsed.pet ?? {}),
        name: petName,
        bananas:
          typeof oldPet?.bananas === 'number'
            ? oldPet.bananas
            : typeof oldPet?.embers === 'number'
              ? oldPet.embers
              : fallback.pet.bananas,
        woodfishHits: typeof oldPet?.woodfishHits === 'number' ? oldPet.woodfishHits : 0,
        lastWoodfishAt:
          typeof oldPet?.lastWoodfishAt === 'string'
            ? oldPet.lastWoodfishAt
            : typeof oldPet?.lastPlayedAt === 'string'
              ? oldPet.lastPlayedAt
              : undefined,
        claimedTasks: { ...fallback.pet.claimedTasks, ...(parsed.pet?.claimedTasks ?? {}) },
      },
    }
  } catch {
    return createInitialState()
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastId = useRef(0)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // 本地存储不可用时保持内存状态，不影响 Demo 使用
    }
  }, [state])

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (title: string, description?: string, tone: ToastItem['tone'] = 'default') => {
      const id = ++toastId.current
      setToasts((current) => [...current, { id, title, description, tone }])
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id))
      }, 3800)
    },
    [],
  )

  const updateProfile = useCallback((profile: Profile) => {
    setState((current) => ({ ...current, profile }))
  }, [])

  const applyPlan = useCallback((plan: TrainingPlan) => {
    setState((current) => ({
      ...current,
      plan,
      coachPlans: { ...current.coachPlans, 'lin-xiaoman': plan },
    }))
  }, [])

  const saveCheckin = useCallback((checkin: Checkin) => {
    setState((current) => {
      const exists = current.checkins.some((item) => item.date === checkin.date)
      const checkins = exists
        ? current.checkins.map((item) => (item.date === checkin.date ? checkin : item))
        : [checkin, ...current.checkins]
      return { ...current, checkins }
    })
  }, [])

  const addBooking = useCallback((booking: Booking) => {
    setState((current) => ({ ...current, bookings: [booking, ...current.bookings] }))
  }, [])

  const addAIMessage = useCallback((message: ChatMessage) => {
    setState((current) => ({ ...current, aiMessages: [...current.aiMessages, message] }))
  }, [])

  const addCoachMessage = useCallback((coachId: string, message: CoachMessage) => {
    setState((current) => ({
      ...current,
      coachMessages: {
        ...current.coachMessages,
        [coachId]: [...(current.coachMessages[coachId] ?? []), message],
      },
    }))
  }, [])

  const ensureCoachThread = useCallback((coachId: string) => {
    setState((current) => {
      if (current.coachMessages[coachId]) return current
      const coach = COACHES.find((item) => item.id === coachId)
      const greeting: CoachMessage = {
        id: `coach-hello-${coachId}`,
        role: 'coach',
        content: `你好，我是${coach?.name ?? '你的教练'}。预约已确认，可以先告诉我你的训练目标、伤病情况和方便上课的时间，我会提前准备。`,
        createdAt: new Date().toISOString(),
      }
      return {
        ...current,
        coachMessages: { ...current.coachMessages, [coachId]: [greeting] },
      }
    })
  }, [])

  const completeWorkout = useCallback((dayId: string, duration: number, kcal: number) => {
    setState((current) => {
      const plan = {
        ...current.plan,
        days: current.plan.days.map((day) => (day.id === dayId ? { ...day, completed: true } : day)),
      }
      const date = todayISO()
      const existing = current.checkins.find((item) => item.date === date)
      const checkin: Checkin = existing
        ? { ...existing, workoutDone: true, duration, note: existing.note || '完成今日训练，状态不错。' }
        : {
            id: `ci-${Date.now()}`,
            date,
            workoutDone: true,
            dietDone: false,
            waterDone: false,
            sleepDone: false,
            rpe: 7,
            weight: current.profile.weight,
            note: `完成「${current.plan.days.find((d) => d.id === dayId)?.title ?? '今日训练'}」，消耗约 ${kcal} kcal。`,
            duration,
            createdAt: new Date().toISOString(),
          }
      const checkins = existing
        ? current.checkins.map((item) => (item.date === date ? checkin : item))
        : [checkin, ...current.checkins]
      return { ...current, plan, checkins }
    })
  }, [])

  const toggleSavedEquipment = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      savedEquipment: current.savedEquipment.includes(id)
        ? current.savedEquipment.filter((item) => item !== id)
        : [...current.savedEquipment, id],
    }))
  }, [])

  const addCoachSession = useCallback((session: CoachSession) => {
    setState((current) => {
      const next = {
        ...current,
        coachSessions: [...current.coachSessions, session],
      }
      if (session.studentId !== 'lin-xiaoman') return next
      const packageId =
        session.type === '动作点评' ? 'review-24' : session.type === '图文咨询' ? 'chat-7' : 'video-45'
      const amount = packageId === 'video-45' ? 299 : packageId === 'review-24' ? 99 : 69
      return {
        ...next,
        bookings: [
          {
            id: `bk-${session.id}`,
            coachId: 'zhou-ye',
            packageId,
            date: session.date.slice(5).replace('-', '/'),
            time: session.time,
            status: 'upcoming',
            amount,
            paid: true,
            note: session.note,
            createdAt: new Date().toISOString(),
          },
          ...current.bookings,
        ],
      }
    })
  }, [])

  const updateCoachSession = useCallback((id: string, updates: Partial<CoachSession>) => {
    setState((current) => {
      const coachSessions = current.coachSessions.map((session) =>
        session.id === id ? { ...session, ...updates } : session,
      )
      let bookings = current.bookings
      if (updates.status) {
        bookings = current.bookings.map((booking) =>
          booking.id === `bk-${id}`
            ? {
                ...booking,
                status:
                  updates.status === 'completed'
                    ? ('completed' as const)
                    : updates.status === 'cancelled'
                      ? ('cancelled' as const)
                      : booking.status,
              }
            : booking,
        )
      }
      return { ...current, coachSessions, bookings }
    })
  }, [])

  const addCoachNotification = useCallback((notification: CoachNotification) => {
    setState((current) => ({
      ...current,
      coachNotifications: [notification, ...current.coachNotifications],
    }))
  }, [])

  const setStudentPlan = useCallback((studentId: string, plan: TrainingPlan) => {
    setState((current) => {
      const coachPlans = { ...current.coachPlans, [studentId]: plan }
      return {
        ...current,
        coachPlans,
        ...(studentId === 'lin-xiaoman' ? { plan } : {}),
      }
    })
  }, [])

  const claimPetTask = useCallback(
    (periodKey: string, taskId: string, xp: number, bananas: number, bond = 2) => {
      setState((current) => {
        const claimed = current.pet.claimedTasks[periodKey] ?? []
        if (claimed.includes(taskId)) return current
        return {
          ...current,
          pet: {
            ...current.pet,
            bonusXp: current.pet.bonusXp + xp,
            bananas: current.pet.bananas + bananas,
            bond: Math.min(100, current.pet.bond + bond),
            lastInteraction: new Date().toISOString(),
            claimedTasks: {
              ...current.pet.claimedTasks,
              [periodKey]: [...claimed, taskId],
            },
          },
        }
      })
    },
    [],
  )

  const feedPet = useCallback(() => {
    setState((current) => {
      if (current.pet.bananas < 12) return current
      return {
        ...current,
        pet: {
          ...current.pet,
          bonusXp: current.pet.bonusXp + 18,
          bananas: current.pet.bananas - 12,
          bond: Math.min(100, current.pet.bond + 8),
          lastFedAt: new Date().toISOString(),
          lastInteraction: new Date().toISOString(),
        },
      }
    })
  }, [])

  const hitWoodfish = useCallback(() => {
    setState((current) => ({
      ...current,
      pet: {
        ...current.pet,
        woodfishHits: current.pet.woodfishHits + 1,
        bond: Math.min(100, +(current.pet.bond + 0.4).toFixed(1)),
        lastWoodfishAt: new Date().toISOString(),
        lastInteraction: new Date().toISOString(),
      },
    }))
  }, [])

  const renamePet = useCallback((name: string) => {
    const trimmed = name.trim().slice(0, 12)
    if (!trimmed) return
    setState((current) => ({
      ...current,
      pet: { ...current.pet, name: trimmed, nameCustomized: true },
    }))
  }, [])

  const resetDemo = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setState(createInitialState())
    showToast('演示数据已恢复', '可以重新体验完整的训练、打卡和私教预约流程。', 'success')
  }, [showToast])

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      toasts,
      updateProfile,
      applyPlan,
      saveCheckin,
      addBooking,
      addAIMessage,
      addCoachMessage,
      ensureCoachThread,
      completeWorkout,
      toggleSavedEquipment,
      addCoachSession,
      updateCoachSession,
      addCoachNotification,
      setStudentPlan,
      claimPetTask,
      feedPet,
      hitWoodfish,
      renamePet,
      showToast,
      dismissToast,
      resetDemo,
    }),
    [
      state,
      toasts,
      updateProfile,
      applyPlan,
      saveCheckin,
      addBooking,
      addAIMessage,
      addCoachMessage,
      ensureCoachThread,
      completeWorkout,
      toggleSavedEquipment,
      addCoachSession,
      updateCoachSession,
      addCoachNotification,
      setStudentPlan,
      claimPetTask,
      feedPet,
      hitWoodfish,
      renamePet,
      showToast,
      dismissToast,
      resetDemo,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used within AppProvider')
  return value
}
