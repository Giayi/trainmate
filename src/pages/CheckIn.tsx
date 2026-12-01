import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import {
  ArrowUpRight,
  Camera,
  Check,
  ChevronRight,
  Clock3,
  Droplets,
  Flame,
  Moon,
  Scale,
  Sparkles,
  Utensils,
  Waves,
} from 'lucide-react'
import { MEALS } from '../data'
import { useApp } from '../store'
import {
  calcMacros,
  calcStreak,
  calcTargetCalories,
  calcWeightTrend,
  getLastNDays,
  todayISO,
  weekCompletion,
} from '../lib/fitness'
import { PageHeading, ProgressRing } from '../components/ui'

interface CheckInProps {
  onNavigate: (path: string) => void
}

export default function CheckIn({ onNavigate }: CheckInProps) {
  const { checkins, profile, plan, saveCheckin, showToast } = useApp()
  const today = todayISO()
  const existing = checkins.find((item) => item.date === today)
  const macros = calcMacros(profile)
  const targetKcal = calcTargetCalories(profile)
  const streak = calcStreak(checkins)
  const week = weekCompletion(checkins, plan.daysPerWeek)
  const trend = calcWeightTrend(checkins)
  const days = getLastNDays(7)
  const [workoutDone, setWorkoutDone] = useState(existing?.workoutDone ?? false)
  const [dietDone, setDietDone] = useState(existing?.dietDone ?? false)
  const [waterDone, setWaterDone] = useState(existing?.waterDone ?? false)
  const [sleepDone, setSleepDone] = useState(existing?.sleepDone ?? false)
  const [rpe, setRpe] = useState(existing?.rpe ?? 7)
  const [weight, setWeight] = useState(String(existing?.weight ?? profile.weight))
  const [note, setNote] = useState(existing?.note ?? '')
  const [loggedMeals, setLoggedMeals] = useState<string[]>(['breakfast', 'lunch'])
  const [cups, setCups] = useState(5)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!existing) return
    setWorkoutDone(existing.workoutDone)
    setDietDone(existing.dietDone)
    setWaterDone(existing.waterDone)
    setSleepDone(existing.sleepDone)
    setRpe(existing.rpe)
    setWeight(String(existing.weight ?? profile.weight))
    setNote(existing.note)
  }, [existing, profile.weight])

  const consumed = useMemo(
    () => MEALS.filter((meal) => loggedMeals.includes(meal.id)).reduce((sum, meal) => sum + meal.kcal, 0),
    [loggedMeals],
  )
  const consumedProtein = useMemo(
    () => MEALS.filter((meal) => loggedMeals.includes(meal.id)).reduce((sum, meal) => sum + meal.protein, 0),
    [loggedMeals],
  )
  const consumedCarbs = useMemo(
    () => MEALS.filter((meal) => loggedMeals.includes(meal.id)).reduce((sum, meal) => sum + meal.carbs, 0),
    [loggedMeals],
  )
  const consumedFat = useMemo(
    () => MEALS.filter((meal) => loggedMeals.includes(meal.id)).reduce((sum, meal) => sum + meal.fat, 0),
    [loggedMeals],
  )
  const kcalPct = Math.min(100, Math.round((consumed / targetKcal) * 100))
  const totalMinutes = checkins.reduce((sum, item) => sum + (item.duration ?? 0), 0)
  const totalKcal = Math.round(totalMinutes * 8.4)

  const weightPoints = useMemo(() => {
    const points = checkins
      .filter((item) => typeof item.weight === 'number')
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
    const parsed = Number(weight)
    if (!Number.isNaN(parsed) && parsed > 0 && !points.some((item) => item.date === today)) {
      points.push({ ...checkins[0], id: 'preview', date: today, weight: parsed })
    }
    return points.slice(-8)
  }, [checkins, weight, today])

  const chart = useMemo(() => {
    if (weightPoints.length < 2) return null
    const values = weightPoints.map((point) => point.weight!)
    const min = Math.min(...values) - 0.4
    const max = Math.max(...values) + 0.4
    const width = 360
    const height = 128
    const padding = 18
    const coords = weightPoints.map((point, index) => {
      const x = padding + (index * (width - padding * 2)) / (weightPoints.length - 1)
      const y = padding + ((max - point.weight!) / (max - min)) * (height - padding * 2)
      return { x, y, point }
    })
    const path = coords.map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x} ${coord.y}`).join(' ')
    const area = `${path} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`
    return { coords, path, area, min, max, width, height }
  }, [weightPoints])

  const save = () => {
    setSaving(true)
    const parsedWeight = Number(weight)
    window.setTimeout(() => {
      saveCheckin({
        id: existing?.id ?? `ci-${Date.now()}`,
        date: today,
        workoutDone,
        dietDone,
        waterDone,
        sleepDone,
        rpe,
        weight: Number.isFinite(parsedWeight) ? parsedWeight : undefined,
        note,
        duration: existing?.duration ?? (workoutDone ? 45 : undefined),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      })
      setSaving(false)
      showToast(existing ? '今日记录已更新' : '打卡成功', `连续训练 ${streak + (existing ? 0 : 1)} 天，继续保持。`, 'success')
    }, 500)
  }

  const dietTip =
    trend.delta < -0.3
      ? `近 7 天体重下降 ${Math.abs(trend.delta)}kg，速度略快。建议晚餐增加 50g 主食，并确认蛋白质达到 ${macros.protein}g。`
      : trend.delta > 0.2
        ? `体重小幅上升 ${trend.delta}kg，不一定是脂肪。先复盘外食频次与训练容量，不需要立刻大幅减少热量。`
        : `体重趋势稳定在 ${profile.weight}kg 附近。维持当前热量，优先把蛋白质和训练完成率做扎实。`

  return (
    <div className="page checkin-page">
      <PageHeading
        eyebrow="CHECK-IN & RECOVERY · 训练闭环"
        title="打卡，不只是签到"
        description="记录训练、体重与饮食，小燃会据此调整下一周的训练与营养建议。"
        actions={
          <button className="btn btn-ghost" onClick={() => showToast('补录功能', '正式版支持补录过去 7 天的训练与体重。')}>
            <Clock3 size={16} />
            补录记录
          </button>
        }
      />

      <div className="checkin-summary">
        <div className="streak-summary">
          <span className="streak-summary-icon">
            <Flame size={22} />
          </span>
          <div>
            <span>连续训练</span>
            <b>{streak} <small>天</small></b>
          </div>
          <p>{streak > 0 ? '保持节奏，明天继续' : '完成第一次训练，开启连续记录'}</p>
        </div>
        <div className="summary-stat">
          <span>本周完成</span>
          <b>{week.done}<small> / {week.target}</small></b>
          <div className="mini-progress">
            <i style={{ width: `${Math.min(100, (week.done / week.target) * 100)}%` }} />
          </div>
        </div>
        <div className="summary-stat">
          <span>累计训练</span>
          <b>{Math.floor(totalMinutes / 60)}<small>h</small> {totalMinutes % 60}<small>m</small></b>
          <p>共 {checkins.filter((item) => item.workoutDone).length} 次打卡</p>
        </div>
        <div className="summary-stat">
          <span>累计消耗</span>
          <b>{totalKcal.toLocaleString()}<small> kcal</small></b>
          <p>相当于 {(totalKcal / 250).toFixed(1)} 个汉堡</p>
        </div>
        <div className="week-strip">
          {days.map((day) => {
            const record = checkins.find((item) => item.date === day.date)
            const isToday = day.date === today
            return (
              <div
                key={day.date}
                className={`week-strip-day ${record?.workoutDone ? 'is-done' : ''} ${isToday ? 'is-today' : ''}`}
              >
                <span>周{day.weekday}</span>
                <b>{day.day}</b>
                <i>{record?.workoutDone ? <Check size={11} /> : ''}</i>
              </div>
            )
          })}
        </div>
      </div>

      <div className="checkin-layout">
        <div className="checkin-main">
          <section className={`checkin-form-card ${existing ? 'is-checked' : ''}`}>
            <div className="checkin-form-head">
              <div>
                <span className="card-eyebrow">TODAY · {today.replaceAll('-', '.')}</span>
                <h2>{existing ? '今天已打卡' : '完成今天的记录'}</h2>
                <p>{existing ? '可以继续更新今天的体重、RPE 或饮食状态。' : '花 30 秒记录身体反馈，比盲目坚持更重要。'}</p>
              </div>
              <span className={`checkin-status ${existing ? 'is-done' : ''}`}>
                {existing ? <Check size={14} /> : <Clock3 size={14} />}
                {existing ? '已记录' : '待打卡'}
              </span>
            </div>

            <div className="check-toggle-grid">
              {[
                { key: 'workout', label: '完成训练', hint: '今日计划', icon: <Flame size={19} />, value: workoutDone, set: setWorkoutDone },
                { key: 'diet', label: '饮食达标', hint: '热量与蛋白', icon: <Utensils size={19} />, value: dietDone, set: setDietDone },
                { key: 'water', label: '饮水达标', hint: `${(macros.water / 1000).toFixed(1)}L`, icon: <Droplets size={19} />, value: waterDone, set: setWaterDone },
                { key: 'sleep', label: '睡眠达标', hint: '7h 以上', icon: <Moon size={19} />, value: sleepDone, set: setSleepDone },
              ].map((item) => (
                <button
                  key={item.key}
                  className={`check-toggle ${item.value ? 'is-on' : ''}`}
                  onClick={() => item.set(!item.value)}
                >
                  <span className="check-toggle-icon">{item.icon}</span>
                  <span>
                    <b>{item.label}</b>
                    <small>{item.hint}</small>
                  </span>
                  <i className="toggle-check">{item.value && <Check size={13} />}</i>
                </button>
              ))}
            </div>

            <div className="rpe-block">
              <div className="rpe-head">
                <label>
                  今日训练 RPE <span>主观用力程度</span>
                </label>
                <b>{rpe}<small> / 10</small></b>
              </div>
              <input
                className="rpe-range"
                type="range"
                min={1}
                max={10}
                step={1}
                value={rpe}
                onChange={(event) => setRpe(Number(event.target.value))}
                style={{ '--value': `${((rpe - 1) / 9) * 100}%` } as CSSProperties}
              />
              <div className="rpe-labels">
                <span>1 · 非常轻松</span>
                <span>5 · 有点吃力</span>
                <span>10 · 力竭</span>
              </div>
            </div>

            <div className="checkin-fields">
              <div className="form-block">
                <label className="form-label">
                  <Scale size={14} />
                  今日体重
                </label>
                <div className="input-with-unit">
                  <input
                    type="number"
                    step="0.1"
                    value={weight}
                    onChange={(event) => setWeight(event.target.value)}
                  />
                  <span>kg</span>
                </div>
              </div>
              <div className="form-block">
                <label className="form-label">
                  <Camera size={14} />
                  训练照片
                </label>
                <button className="photo-upload" onClick={() => showToast('照片上传', '演示环境：正式版支持训练照片与体态对比。')}>
                  <Camera size={17} />
                  添加照片
                </button>
              </div>
            </div>

            <div className="form-block">
              <label className="form-label">今天的感觉</label>
              <textarea
                className="form-textarea"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="训练状态、疼痛位置、睡眠质量……"
              />
            </div>

            <div className="checkin-form-foot">
              <span>
                <ShieldLine />
                数据仅用于生成训练与饮食建议
              </span>
              <button className="btn btn-accent" onClick={save} disabled={saving}>
                {saving ? '保存中…' : existing ? '更新今日记录' : '完成今日打卡'}
                <Check size={16} />
              </button>
            </div>
          </section>

          <section className="card weight-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">WEIGHT TREND</span>
                <h3>体重趋势</h3>
              </div>
              <span className="soft-tag">
                近 7 天 {trend.delta > 0 ? '+' : ''}{trend.delta} kg
              </span>
            </div>
            {chart ? (
              <div className="weight-chart">
                <svg viewBox={`0 0 ${chart.width} ${chart.height}`} preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="weightGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FF5B27" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#FF5B27" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={chart.area} fill="url(#weightGradient)" />
                  <path d={chart.path} fill="none" stroke="#FF5B27" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  {chart.coords.map((coord) => (
                    <g key={coord.point.id}>
                      <circle cx={coord.x} cy={coord.y} r="4.2" fill="#fff" stroke="#FF5B27" strokeWidth="2.4" />
                      <text x={coord.x} y={coord.y - 11} textAnchor="middle" className="chart-value">
                        {coord.point.weight}
                      </text>
                    </g>
                  ))}
                </svg>
                <div className="chart-labels">
                  {chart.coords.map((coord) => (
                    <span key={coord.point.id}>{coord.point.date.slice(5).replace('-', '.')}</span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="chart-empty">再记录一次体重，即可生成趋势曲线。</div>
            )}
            <p className="weight-note">
              <Sparkles size={14} />
              体重每天波动 0.5–1.5kg 属于正常现象，建议看 7 天均值，而不是单日数字。
            </p>
          </section>

          <section className="record-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">HISTORY</span>
                <h3>最近打卡</h3>
              </div>
              <span className="record-count">{checkins.length} 条记录</span>
            </div>
            <div className="record-list">
              {checkins
                .slice()
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 4)
                .map((item) => (
                  <div className="record-row" key={item.id}>
                    <div className="record-date">
                      <b>{item.date.slice(8)}</b>
                      <span>{item.date.slice(5, 7)} 月</span>
                    </div>
                    <div className="record-main">
                      <div>
                        <b>{item.workoutDone ? '完成训练' : '未训练'}</b>
                        {item.duration && <span>{item.duration} 分钟</span>}
                        <span>RPE {item.rpe}</span>
                        {item.weight && <span>{item.weight} kg</span>}
                      </div>
                      <p>{item.note || '没有留下备注。'}</p>
                    </div>
                    <div className="record-tags">
                      {item.dietDone && <span>饮食达标</span>}
                      {item.waterDone && <span>饮水达标</span>}
                      {item.sleepDone && <span>睡眠达标</span>}
                    </div>
                    <ChevronRight size={17} className="record-chevron" />
                  </div>
                ))}
            </div>
          </section>
        </div>

        <aside className="checkin-side">
          <section className="card diet-log-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">NUTRITION LOG</span>
                <h3>今日饮食</h3>
              </div>
              <span className="diet-kcal">{consumed} / {targetKcal} kcal</span>
            </div>
            <div className="diet-progress">
              <ProgressRing value={kcalPct} size={92} stroke={8} color="var(--accent)" track="#EEE7DA">
                <span>
                  <b>{kcalPct}%</b>
                  <small>已记录</small>
                </span>
              </ProgressRing>
              <div className="diet-macros">
                <div>
                  <span>蛋白质</span>
                  <b>{consumedProtein}<small> / {macros.protein}g</small></b>
                  <i><span style={{ width: `${Math.min(100, (consumedProtein / macros.protein) * 100)}%` }} /></i>
                </div>
                <div>
                  <span>碳水</span>
                  <b>{consumedCarbs}<small> / {macros.carbs}g</small></b>
                  <i><span style={{ width: `${Math.min(100, (consumedCarbs / macros.carbs) * 100)}%`, background: '#B5CE3A' }} /></i>
                </div>
                <div>
                  <span>脂肪</span>
                  <b>{consumedFat}<small> / {macros.fat}g</small></b>
                  <i><span style={{ width: `${Math.min(100, (consumedFat / macros.fat) * 100)}%`, background: '#B6A5F2' }} /></i>
                </div>
              </div>
            </div>

            <div className="meal-log-list">
              {MEALS.map((meal) => {
                const logged = loggedMeals.includes(meal.id)
                return (
                  <button
                    className={`meal-log-row ${logged ? 'is-logged' : ''}`}
                    key={meal.id}
                    onClick={() =>
                      setLoggedMeals((current) =>
                        current.includes(meal.id) ? current.filter((id) => id !== meal.id) : [...current, meal.id],
                      )
                    }
                  >
                    <span className="meal-log-emoji">{meal.emoji}</span>
                    <span className="meal-log-copy">
                      <span>{meal.name} · {meal.time}</span>
                      <b>{meal.title}</b>
                      <small>{meal.kcal} kcal · 蛋白 {meal.protein}g</small>
                    </span>
                    <i className="toggle-check">{logged && <Check size={12} />}</i>
                  </button>
                )
              })}
            </div>

            <div className="diet-tip">
              <Sparkles size={16} />
              <div>
                <b>小燃的饮食调整</b>
                <p>{dietTip}</p>
              </div>
            </div>
            <button className="btn btn-ghost btn-block btn-sm" onClick={() => onNavigate('ai')}>
              让 AI 重新调整饮食
              <ArrowUpRight size={14} />
            </button>
          </section>

          <section className="card water-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">HYDRATION</span>
                <h3>今日饮水</h3>
              </div>
              <span className="water-total">{(cups * 0.25).toFixed(2)} L</span>
            </div>
            <div className="water-cups">
              {Array.from({ length: 8 }).map((_, index) => (
                <button
                  key={index}
                  className={index < cups ? 'is-filled' : ''}
                  onClick={() => setCups(index + 1 === cups ? index : index + 1)}
                  aria-label={`${(index + 1) * 250} 毫升`}
                >
                  <Waves size={15} />
                </button>
              ))}
            </div>
            <p>目标 {(macros.water / 1000).toFixed(1)}L · 还差 {Math.max(0, (macros.water - cups * 250) / 1000).toFixed(2)}L</p>
          </section>

          <section className="checkin-ai-card">
            <span className="ai-orb ai-orb--small">
              <Sparkles size={18} />
            </span>
            <div>
              <b>需要调整计划？</b>
              <p>本周 RPE 偏高或体重变化过快时，小燃会主动建议减量。</p>
            </div>
            <button onClick={() => onNavigate('ai')}>
              聊聊
              <ArrowUpRight size={14} />
            </button>
          </section>
        </aside>
      </div>
    </div>
  )
}

function ShieldLine() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}
