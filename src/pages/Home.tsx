import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Flame,
  Pencil,
  Play,
  ScanLine,
  Search,
  Sparkles,
  TrendingDown,
  Utensils,
  Video,
} from 'lucide-react'
import { COACHES, EQUIPMENT, MEALS, dateOffset } from '../data'
import { useApp } from '../store'
import {
  calcMacros,
  calcTargetCalories,
  calcWeightTrend,
  dateLabelCN,
  estimateBodyFat,
  getBMIResult,
  getLastNDays,
  idealWeightRange,
  todayISO,
  weekCompletion,
} from '../lib/fitness'
import type { Coach, Equipment, PlanDay } from '../types'
import { BMIScale, CoachAvatar, ProgressRing } from '../components/ui'
import { EquipmentGlyph } from '../components/EquipmentGlyph'
import { PetMonkey } from '../components/PetMonkey'
import { getPetSnapshot, getPetTasks } from '../lib/pet'

interface HomeProps {
  onEditProfile: () => void
  onStartWorkout: (day: PlanDay) => void
  onOpenEquipment: (equipment: Equipment) => void
  onOpenCoach: (coach: Coach) => void
  onNavigate: (path: string) => void
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export default function Home({ onEditProfile, onStartWorkout, onOpenEquipment, onOpenCoach, onNavigate }: HomeProps) {
  const { profile, plan, checkins, bookings, pet, showToast } = useApp()
  const bmi = getBMIResult(profile.height, profile.weight)
  const bodyFat = estimateBodyFat(profile)
  const macros = calcMacros(profile)
  const targetKcal = calcTargetCalories(profile)
  const week = weekCompletion(checkins, plan.daysPerWeek)
  const nextDay = plan.days.find((day) => !day.completed) ?? plan.days[0]
  const coach = COACHES[0]
  const upcoming = bookings.find((booking) => booking.status === 'upcoming')
  const weightTrend = calcWeightTrend(checkins)
  const ideal = idealWeightRange(profile.height)
  const remaining = +(profile.weight - profile.targetWeight).toFixed(1)
  const loggedMeals = MEALS.slice(0, 2)
  const recordedKcal = loggedMeals.reduce((sum, meal) => sum + meal.kcal, 0)
  const recordedProtein = loggedMeals.reduce((sum, meal) => sum + meal.protein, 0)
  const recordedCarbs = loggedMeals.reduce((sum, meal) => sum + meal.carbs, 0)
  const recordedFat = loggedMeals.reduce((sum, meal) => sum + meal.fat, 0)
  const today = todayISO()
  const todayDone = checkins.some((c) => c.date === today && c.workoutDone)
  const last7 = getLastNDays(7)
  const activityValues = last7.map((day) => {
    const checkin = checkins.find((c) => c.date === day.date && c.workoutDone)
    return checkin?.duration ?? 0
  })
  const workoutDates = new Set(checkins.filter((c) => c.workoutDone).map((c) => c.date))
  let streak = 0
  // 今天还没练时从昨天开始数，避免连续记录“断”在今天
  for (let offset = workoutDates.has(dateOffset(0)) ? 0 : -1; workoutDates.has(dateOffset(offset)); offset -= 1) {
    streak += 1
  }
  const doneDays = last7.map((day) => workoutDates.has(day.date))
  const maxActivity = Math.max(60, ...activityValues)
  const totalMinutes = activityValues.reduce((sum, value) => sum + value, 0)
  const totalKcal = Math.round(totalMinutes * 8.4)
  const doneExercises = nextDay.exercises.filter((exercise) => exercise.section === '主训练').length
  const macroPct = Math.min(100, Math.round((recordedKcal / targetKcal) * 100))
  const petSnapshot = getPetSnapshot(pet, checkins, plan)
  const petTasks = getPetTasks(pet, checkins, plan)
  const petClaimable = petTasks.filter((task) => task.complete && !task.claimed).length

  return (
    <div className="page home-page">
      <header className="home-heading">
        <div>
          <p className="eyebrow">{dateLabelCN()}</p>
          <h1>
            {greeting()}，{profile.name}
            <span className="title-dot">.</span>
          </h1>
          <p className="home-subtitle">
            {todayDone
              ? '今天的训练已经完成，恢复也是计划的一部分。'
              : checkins.length
                ? '睡眠和恢复状态不错，适合完成一次中等强度训练。'
                : '今天还没有训练记录，从一次 30 分钟的训练开始吧。'}
          </p>
        </div>
        <div className="home-heading-actions">
          <button className="btn btn-ghost btn-sm" onClick={onEditProfile}>
            <Pencil size={15} />
            身体档案
          </button>
          <button className="btn btn-dark btn-sm" onClick={() => onNavigate('checkin')}>
            <Check size={15} />
            快速打卡
          </button>
        </div>
      </header>

      <div className="home-grid">
        <div className="home-main">
          <section className="card body-card">
            <div className="body-card-main">
              <div className="body-card-head">
                <span className="card-eyebrow">BODY INDEX · 身体指数</span>
                <span className={`status-chip status-chip--${bmi.tone}`}>
                  <span className="status-dot" />
                  BMI {bmi.label}
                </span>
              </div>
              <div className="bmi-display">
                <strong>{bmi.value.toFixed(1)}</strong>
                <div className="bmi-display-side">
                  <span>BMI</span>
                  <small>{bmi.range}</small>
                </div>
              </div>
              <BMIScale value={bmi.value} />
              <p className="bmi-advice">{bmi.advice}</p>
            </div>

            <div className="body-card-stats">
              <div className="body-stat-grid">
                <div className="body-stat">
                  <span>身高</span>
                  <b>
                    {profile.height}
                    <small>cm</small>
                  </b>
                </div>
                <div className="body-stat">
                  <span>体重</span>
                  <b>
                    {profile.weight.toFixed(1)}
                    <small>kg</small>
                  </b>
                </div>
                <div className="body-stat">
                  <span>体脂估算</span>
                  <b>
                    {bodyFat.toFixed(1)}
                    <small>%</small>
                  </b>
                </div>
                <div className="body-stat">
                  <span>目标体重</span>
                  <b>
                    {profile.targetWeight}
                    <small>kg</small>
                  </b>
                </div>
              </div>

              <div className="goal-progress">
                <div className="goal-progress-label">
                  <span>目标进度</span>
                  <b>{remaining > 0 ? `还差 ${remaining} kg` : '已达成目标'}</b>
                </div>
                <div className="progress-track">
                  <span style={{ width: '42%' }} />
                </div>
                <p>
                  健康体重区间 {ideal.min}–{ideal.max} kg
                  {weightTrend.delta < 0 && (
                    <span className="trend-down">
                      <TrendingDown size={13} />
                      近 7 天 {weightTrend.delta} kg
                    </span>
                  )}
                </p>
              </div>

              <button className="text-link body-edit" onClick={onEditProfile}>
                重新测算 BMI
                <ArrowUpRight size={15} />
              </button>
            </div>
          </section>

          <section className={`today-card ${todayDone ? 'is-done' : ''}`}>
            <span className="today-orbit today-orbit--one" />
            <span className="today-orbit today-orbit--two" />
            <div className="today-card-head">
              <span className="today-pill">
                <span className="live-dot" />
                {todayDone ? '今日已完成' : '今日训练'} · DAY {String(nextDay.index).padStart(2, '0')}
              </span>
              <span className="today-kcal">{nextDay.kcal} kcal</span>
            </div>

            <div className="today-card-body">
              <div>
                <h2>{nextDay.title.replace(' · ', ' ')}</h2>
                <p>{nextDay.subtitle}</p>
                <div className="today-tags">
                  <span>{nextDay.focus.split(' · ')[0]}</span>
                  <span>{nextDay.duration} 分钟</span>
                  <span>RPE 7–8</span>
                </div>
              </div>
              <button className="play-button" onClick={() => onStartWorkout(nextDay)} aria-label="开始训练">
                {todayDone ? <Check size={28} /> : <Play size={28} fill="currentColor" />}
              </button>
            </div>

            <div className="today-exercise-list">
              {nextDay.exercises
                .filter((exercise) => exercise.section !== '热身' && exercise.section !== '放松')
                .slice(0, 3)
                .map((exercise, index) => (
                  <div className="today-exercise" key={exercise.id}>
                    <span className="exercise-number">{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <b>{exercise.name}</b>
                      <small>{exercise.en}</small>
                    </div>
                    <span className="exercise-reps">
                      {exercise.sets} × {exercise.reps}
                    </span>
                  </div>
                ))}
              <div className="today-exercise-more">
                <span>还有 {Math.max(0, doneExercises - 3)} 个主训练动作</span>
                <span>共 {doneExercises} 个动作</span>
              </div>
            </div>

            <div className="today-card-foot">
              <div className="ai-note">
                <span className="ai-note-icon">
                  <Sparkles size={15} />
                </span>
                <span>小燃已根据右膝状态，把分腿蹲调整为箱式版本</span>
              </div>
              <button className="btn btn-accent" onClick={() => onStartWorkout(nextDay)}>
                {todayDone ? '再练一次' : '开始训练'}
                <ChevronRight size={17} />
              </button>
            </div>
          </section>

          <div className="home-lower-grid">
            <section className="card week-card">
              <div className="card-head">
                <div>
                  <span className="card-eyebrow">WEEKLY LOAD</span>
                  <h3>本周训练</h3>
                </div>
                <span className="week-count">
                  <b>{week.done}</b> / {week.target}
                </span>
              </div>
              <div className="week-bars">
                {last7.map((day, index) => {
                  const value = activityValues[index]
                  const isToday = day.date === today
                  return (
                    <div className={`week-bar ${value ? 'has-value' : ''} ${isToday ? 'is-today' : ''}`} key={day.date}>
                      <span className="week-bar-value">{value ? `${value}'` : ''}</span>
                      <div className="week-bar-track">
                        <i style={{ height: value ? `${Math.max(18, (value / maxActivity) * 100)}%` : '7px' }} />
                      </div>
                      <span className="week-bar-day">周{day.weekday}</span>
                    </div>
                  )
                })}
              </div>
              <div className="week-summary">
                <div>
                  <Clock3 size={16} />
                  <span>总时长</span>
                  <b>{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</b>
                </div>
                <div>
                  <Flame size={16} />
                  <span>消耗</span>
                  <b>{totalKcal.toLocaleString()} kcal</b>
                </div>
              </div>
            </section>

            <section className="card nutrition-card">
              <div className="card-head">
                <div>
                  <span className="card-eyebrow">NUTRITION</span>
                  <h3>今日饮食</h3>
                </div>
                <button className="icon-link" onClick={() => onNavigate('checkin')} aria-label="查看饮食">
                  <ArrowUpRight size={18} />
                </button>
              </div>
              <div className="calorie-row">
                <ProgressRing value={macroPct} size={78} stroke={7} color="var(--accent)" track="#EEE7DA">
                  <span>
                    <b>{macroPct}%</b>
                    <small>目标</small>
                  </span>
                </ProgressRing>
                <div className="calorie-copy">
                  <strong>{recordedKcal.toLocaleString()}</strong>
                  <span>/ {targetKcal.toLocaleString()} kcal</span>
                  <p>还可以摄入约 {Math.max(0, targetKcal - recordedKcal)} kcal</p>
                </div>
              </div>
              <div className="macro-bars">
                <div className="macro-row">
                  <span>蛋白质</span>
                  <div className="macro-track">
                    <i style={{ width: `${Math.min(100, (recordedProtein / macros.protein) * 100)}%`, background: 'var(--accent)' }} />
                  </div>
                  <b>
                    {recordedProtein}/{macros.protein}g
                  </b>
                </div>
                <div className="macro-row">
                  <span>碳水</span>
                  <div className="macro-track">
                    <i style={{ width: `${Math.min(100, (recordedCarbs / macros.carbs) * 100)}%`, background: 'var(--lime-strong)' }} />
                  </div>
                  <b>{recordedCarbs}/{macros.carbs}g</b>
                </div>
                <div className="macro-row">
                  <span>脂肪</span>
                  <div className="macro-track">
                    <i style={{ width: `${Math.min(100, (recordedFat / macros.fat) * 100)}%`, background: '#C7B9FF' }} />
                  </div>
                  <b>{recordedFat}/{macros.fat}g</b>
                </div>
              </div>
              <div className="meal-mini-list">
                {loggedMeals.map((meal) => (
                  <div key={meal.id} className="meal-mini">
                    <span className="meal-emoji">{meal.emoji}</span>
                    <div>
                      <b>{meal.title}</b>
                      <small>{meal.name} · {meal.kcal} kcal</small>
                    </div>
                  </div>
                ))}
                <button className="meal-more" onClick={() => onNavigate('checkin')}>
                  <Utensils size={16} />
                  记录晚餐
                </button>
              </div>
            </section>
          </div>

          <section className="ai-strip" onClick={() => onNavigate('ai')}>
            <div className="ai-orb">
              <Sparkles size={22} />
            </div>
            <div className="ai-strip-copy">
              <span>AI 教练 · 小燃</span>
              <b>“右膝不舒服时，哪些腿部动作可以替代？”</b>
            </div>
            <button className="ai-strip-button" aria-label="去问 AI 教练">
              去问问
              <ArrowUpRight size={16} />
            </button>
          </section>

          <div className="home-tool-grid">
            <button className="home-pet-card" onClick={() => onNavigate('pet')}>
              <div className="home-pet-art">
                <span className="home-pet-glow" />
                <PetMonkey level={petSnapshot.levelInfo.level} mood={petSnapshot.mood} size={94} />
              </div>
              <div className="home-pet-copy">
                <span className="card-eyebrow">PET COMPANION</span>
                <b>{pet.name} · Lv.{petSnapshot.levelInfo.level}</b>
                <p>
                  {petClaimable > 0
                    ? `${petClaimable} 个任务奖励待领取`
                    : petSnapshot.todayWorkout
                      ? `今天已经陪${pet.name}动过啦`
                      : `完成训练，让${pet.name}更精神`}
                </p>
                <span className="home-pet-progress">
                  <i style={{ width: `${petSnapshot.levelInfo.progress}%` }} />
                </span>
              </div>
              <ChevronRight size={17} />
            </button>

            <button className="home-pose-card" onClick={() => onNavigate('pose')}>
              <div className="home-pose-art">
                <span className="home-pose-ring" />
                <ScanLine size={34} />
                <span className="home-pose-point home-pose-point--one" />
                <span className="home-pose-point home-pose-point--two" />
                <span className="home-pose-point home-pose-point--three" />
              </div>
              <div className="home-pose-copy">
                <span className="card-eyebrow">AI POSE CHECK</span>
                <b>动作姿势检测</b>
                <p>深蹲 / 硬拉 / 俯卧撑 · 本地 AI</p>
                <span className="home-pose-tags">
                  <span>关节角度</span>
                  <span>实时纠错</span>
                </span>
              </div>
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <aside className="home-rail">
          <section className="streak-card">
            <div className="streak-head">
              <span>训练连续</span>
              <Flame size={20} fill="currentColor" />
            </div>
            <div className="streak-value">
              {streak} <small>天</small>
            </div>
            <p>{streak > 0 ? '保持节奏，明天继续。' : '完成第一次训练，开启连续记录。'}</p>
            <div className="streak-days">
              {last7.map((day, index) => (
                <span key={day.date} className={doneDays[index] ? 'is-on' : ''}>
                  {doneDays[index] ? <Check size={11} /> : ''}
                </span>
              ))}
            </div>
            <button className="streak-link" onClick={() => onNavigate('checkin')}>
              <span>本周 {week.done}/{week.target} 次</span>
              <span>
                查看记录
                <ArrowUpRight size={14} />
              </span>
            </button>
            <span className="streak-ring streak-ring--one" />
            <span className="streak-ring streak-ring--two" />
          </section>

          <section className="coach-mini-card">
            <div className="coach-mini-top">
              <span>真人私教</span>
              <span className="live-pill">
                <span />
                ONLINE
              </span>
            </div>
            <div className="coach-mini-person">
              <CoachAvatar coach={coach} size={56} />
              <div>
                <b>{coach.name}</b>
                <small>{coach.title}</small>
              </div>
              <Video size={18} className="coach-video-icon" />
            </div>
            {upcoming ? (
              <div className="next-session">
                <span>下一次视频课</span>
                <b>{upcoming.date} {upcoming.time}</b>
              </div>
            ) : (
              <div className="next-session">
                <span>本周可约</span>
                <b>{coach.nextAvailable}</b>
              </div>
            )}
            <button
              className="btn btn-light btn-block"
              onClick={() => {
                if (upcoming) {
                  onNavigate(`consult/${upcoming.coachId}/${upcoming.id}`)
                } else {
                  onOpenCoach(coach)
                }
              }}
            >
              {upcoming ? '进入咨询' : '预约私教'}
              <ArrowUpRight size={16} />
            </button>
            <span className="coach-mini-arc" />
          </section>

          <section className="card equipment-mini-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">EQUIPMENT</span>
                <h3>器械库</h3>
              </div>
              <button className="icon-link" onClick={() => onNavigate('equipment')} aria-label="查看全部器械">
                <ArrowUpRight size={18} />
              </button>
            </div>
            <button className="mini-search" onClick={() => onNavigate('equipment')}>
              <Search size={16} />
              <span>搜索器械 / 使用方法</span>
              <kbd>⌘ K</kbd>
            </button>
            <p className="mini-label">最近查看</p>
            <div className="equipment-mini-row">
              {EQUIPMENT.filter((item) => ['dumbbell', 'cable-machine', 'treadmill'].includes(item.id)).map((item) => (
                <button key={item.id} className="equipment-mini-item" onClick={() => onOpenEquipment(item)}>
                  <span style={{ background: item.accent }}>
                    <EquipmentGlyph name={item.glyph} size={24} strokeWidth={2.4} />
                  </span>
                  <b>{item.name}</b>
                  <small>{item.category}</small>
                </button>
              ))}
            </div>
          </section>

          <button className="date-card" onClick={() => showToast('今天也别忘了训练', '你的计划是下肢力量 · A，预计 48 分钟。', 'default')}>
            <CalendarDays size={19} />
            <div>
              <span>今日建议</span>
              <b>训练后 30 分钟内补充蛋白质</b>
            </div>
            <ChevronRight size={17} />
          </button>
        </aside>
      </div>
    </div>
  )
}
