export type Gender = 'female' | 'male'
export type Goal = '减脂' | '增肌' | '塑形' | '体能'
export type Level = '新手' | '进阶' | '高阶'
export type EquipmentAccess = '健身房' | '居家器械' | '徒手'
export type BodyType = '匀称型' | '苹果型' | '梨型' | '沙漏型' | '倒三角'

export interface Profile {
  name: string
  gender: Gender
  age: number
  height: number
  weight: number
  targetWeight: number
  bodyType: BodyType
  goal: Goal
  level: Level
  daysPerWeek: number
  sessionMinutes: number
  equipmentAccess: EquipmentAccess
  dietPreference: string
  injury: string
}

export type ExerciseSection = '热身' | '主训练' | '放松'

export interface Exercise {
  id: string
  name: string
  en: string
  equipmentId: string
  equipmentName: string
  section: ExerciseSection
  sets: number
  reps: string
  restSec: number
  tempo: string
  targetMuscles: string[]
  cues: string[]
  caution: string
}

export interface PlanDay {
  id: string
  index: number
  weekday: string
  title: string
  subtitle: string
  focus: string
  duration: number
  kcal: number
  intensity: '低' | '中' | '中高' | '高'
  exercises: Exercise[]
  completed?: boolean
}

export interface TrainingPlan {
  id: string
  title: string
  subtitle: string
  goal: Goal
  weeks: number
  currentWeek: number
  daysPerWeek: number
  level: Level
  equipmentAccess: EquipmentAccess
  days: PlanDay[]
  aiNote: string
  generatedAt: string
  source: 'local-engine' | 'llm'
}

export interface Equipment {
  id: string
  name: string
  en: string
  category: '自由重量' | '固定器械' | '有氧器械' | '小工具'
  difficulty: '入门' | '进阶' | '高阶'
  muscles: string[]
  summary: string
  steps: string[]
  cautions: string[]
  mistakes: string[]
  recommended: string
  alternatives: string
  glyph: string
  accent: string
  popular?: boolean
  keywords: string[]
}

export type ServiceType = 'video' | 'videoReview' | 'chat'

export interface ServicePackage {
  id: string
  type: ServiceType
  name: string
  duration: string
  price: number
  desc: string
  features: string[]
}

export interface CoachReview {
  name: string
  text: string
  rating: number
  tag: string
}

export interface Coach {
  id: string
  name: string
  en: string
  title: string
  city: string
  rating: number
  reviewCount: number
  students: number
  years: number
  tags: string[]
  specialties: string[]
  bio: string
  certifications: string[]
  priceFrom: number
  responseTime: string
  nextAvailable: string
  accent: string
  initials: string
  reviews: CoachReview[]
  packages: ServicePackage[]
}

export interface Booking {
  id: string
  coachId: string
  packageId: string
  date: string
  time: string
  status: 'upcoming' | 'completed' | 'cancelled'
  amount: number
  paid: boolean
  note: string
  createdAt: string
}

export interface Checkin {
  id: string
  date: string
  workoutDone: boolean
  dietDone: boolean
  waterDone: boolean
  sleepDone: boolean
  rpe: number
  weight?: number
  note: string
  duration?: number
  createdAt: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  source?: 'local' | 'llm'
}

export interface CoachMessage {
  id: string
  role: 'user' | 'coach'
  content: string
  createdAt: string
}

export type CoachStudentStatus = 'active' | 'attention' | 'paused'
export type CoachSessionType = '视频私教' | '动作点评' | '图文咨询' | '体测评估'
export type CoachSessionStatus = 'upcoming' | 'completed' | 'cancelled'
export type CoachNoticeTemplate = '训练提醒' | '饮食跟进' | '课程提醒' | '计划更新' | '自定义'

export interface CoachStudent {
  id: string
  name: string
  initials: string
  accent: string
  city: string
  joinedAt: string
  focus: string[]
  status: CoachStudentStatus
  profile: Profile
  adherence: number
  lastActive: string
  nextSession?: string
  checkinCount: number
  startWeight: number
  note: string
}

export interface CoachSession {
  id: string
  studentId: string
  date: string
  time: string
  duration: number
  type: CoachSessionType
  status: CoachSessionStatus
  note: string
  createdAt: string
}

export interface CoachNotification {
  id: string
  studentIds: string[]
  title: string
  content: string
  channel: '站内' | '站内 + 短信'
  template: CoachNoticeTemplate
  status: 'sent' | 'scheduled'
  createdAt: string
  scheduledAt?: string
  readRate: number
}

export interface PetState {
  name: string
  bonusXp: number
  bananas: number
  bond: number
  woodfishHits: number
  lastFedAt?: string
  lastWoodfishAt?: string
  lastInteraction?: string
  nameCustomized?: boolean
  claimedTasks: Record<string, string[]>
}

export interface ToastItem {
  id: number
  title: string
  description?: string
  tone?: 'default' | 'success' | 'warning'
}
