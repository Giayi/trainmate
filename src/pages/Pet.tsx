import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  Banana,
  CalendarCheck2,
  Check,
  ChevronRight,
  Clock3,
  Droplets,
  Dumbbell,
  Heart,
  Pencil,
  Salad,
  Sparkles,
  Timer,
  Utensils,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { PetMonkey } from '../components/PetMonkey'
import { Woodfish } from '../components/Woodfish'
import { Modal, PageHeading } from '../components/ui'
import { getMoodLabel, getPetSnapshot, getPetTasks, PET_STAGES, type PetTask } from '../lib/pet'
import { hapticTap, playWoodfishSound } from '../lib/woodfish'
import { useApp } from '../store'

interface PetProps {
  onNavigate: (path: string) => void
}

const TASK_ICONS: Record<string, ReactNode> = {
  'daily-workout': <Dumbbell size={17} />,
  'daily-minutes': <Timer size={17} />,
  'daily-diet': <Salad size={17} />,
  'daily-water': <Droplets size={17} />,
  'weekly-workouts': <CalendarCheck2 size={17} />,
  'weekly-minutes': <Clock3 size={17} />,
  'weekly-diet': <Utensils size={17} />,
  'weekly-streak': <Sparkles size={17} />,
}

const NAME_MAX = 12

export default function Pet({ onNavigate }: PetProps) {
  const { pet, checkins, plan, claimPetTask, feedPet, hitWoodfish, renamePet, showToast } = useApp()
  const [action, setAction] = useState<'idle' | 'happy' | 'eating'>('idle')
  const [renameOpen, setRenameOpen] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [burst, setBurst] = useState('')
  const [striking, setStriking] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [muyuPulse, setMuyuPulse] = useState(0)
  const prevLevel = useRef<number | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const actionTimer = useRef<number | null>(null)
  const burstTimer = useRef<number | null>(null)
  const strikeTimer = useRef<number | null>(null)
  const snapshot = getPetSnapshot(pet, checkins, plan)
  const tasks = getPetTasks(pet, checkins, plan)
  const dailyTasks = tasks.filter((task) => task.period === 'daily')
  const weeklyTasks = tasks.filter((task) => task.period === 'weekly')
  const claimable = tasks.filter((task) => task.complete && !task.claimed).length
  const stage = snapshot.stage
  const nextStage = snapshot.nextStage
  const moodLabel = getMoodLabel(snapshot.mood)

  useEffect(() => {
    if (prevLevel.current !== null && snapshot.levelInfo.level > prevLevel.current) {
      showToast(`${pet.name}升级了`, `Lv.${snapshot.levelInfo.level} · ${snapshot.levelInfo.name}形态，它更信任你了。`, 'success')
    }
    prevLevel.current = snapshot.levelInfo.level
  }, [snapshot.levelInfo.level, snapshot.levelInfo.name, pet.name, showToast])

  useEffect(() => {
    if (!renameOpen) return
    nameInputRef.current?.focus()
  }, [renameOpen])

  useEffect(() => {
    return () => {
      if (actionTimer.current) window.clearTimeout(actionTimer.current)
      if (burstTimer.current) window.clearTimeout(burstTimer.current)
      if (strikeTimer.current) window.clearTimeout(strikeTimer.current)
    }
  }, [])

  const triggerAction = (next: 'happy' | 'eating', label: string) => {
    setAction(next)
    setBurst(label)
    if (actionTimer.current) window.clearTimeout(actionTimer.current)
    if (burstTimer.current) window.clearTimeout(burstTimer.current)
    actionTimer.current = window.setTimeout(() => setAction('idle'), 1600)
    burstTimer.current = window.setTimeout(() => setBurst(''), 1900)
  }

  const handleFeed = () => {
    if (pet.bananas < 12) {
      showToast('香蕉不足', '完成每日或每周任务可以收集香蕉。', 'warning')
      return
    }
    feedPet()
    triggerAction('eating', '+18 XP · 羁绊 +8')
    showToast(`${pet.name}吃饱了`, '香蕉 -12 · 经验 +18 · 羁绊 +8', 'success')
  }

  const handleWoodfish = () => {
    hitWoodfish()
    if (soundOn) playWoodfishSound()
    hapticTap()
    setStriking(true)
    setMuyuPulse((value) => value + 1)
    triggerAction('happy', '咚 · 功德 +1')
    if (strikeTimer.current) window.clearTimeout(strikeTimer.current)
    strikeTimer.current = window.setTimeout(() => setStriking(false), 180)
  }

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    showToast(next ? '木鱼声音已开启' : '木鱼声音已关闭', next ? '轻敲时会有木鱼声。' : '静音模式，手感仍保留。', 'default')
  }

  const handleClaim = (task: PetTask) => {
    claimPetTask(task.periodKey, task.id, task.xp, task.bananas)
    triggerAction('happy', `+${task.xp} XP · +${task.bananas} 香蕉`)
    showToast('任务完成', `${task.title} · +${task.xp} XP · +${task.bananas} 香蕉`, 'success')
  }

  const openRename = () => {
    setNameDraft('')
    setRenameOpen(true)
  }

  const saveName = () => {
    const nextName = nameDraft.trim().slice(0, NAME_MAX)
    if (!nextName) {
      showToast('名字不能为空', `给它取一个 1–${NAME_MAX} 个字符的名字。`, 'warning')
      return
    }
    renamePet(nextName)
    setRenameOpen(false)
    showToast('名字已更新', `以后就叫它「${nextName}」吧。`, 'success')
  }

  return (
    <div className="page pet-page">
      <PageHeading
        eyebrow="PET COMPANION · 养成系任务"
        title={`和 ${pet.name} 一起变强`}
        description="训练次数、训练时长、饮食与饮水记录都会变成香蕉，养成属于你的健身小猴。"
        actions={
          <>
            <span className="pet-banana-pill">
              <Banana size={14} />
              {pet.bananas} 香蕉
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('checkin')}>
              <CalendarCheck2 size={15} />
              记录今日数据
            </button>
          </>
        }
      />

      <div className="pet-layout">
        <div className="pet-main">
          <section className="pet-hero">
            <span className="pet-hero-orbit pet-hero-orbit--one" />
            <span className="pet-hero-orbit pet-hero-orbit--two" />
            <span className="pet-star pet-star--one" />
            <span className="pet-star pet-star--two" />
            <span className="pet-star pet-star--three" />

            <div className="pet-hero-top">
              <span className="pet-stage-pill">
                <Sparkles size={13} />
                {stage.name}形态 · {stage.subtitle}
              </span>
              <span className="pet-mood-pill">
                <i />
                {moodLabel}
              </span>
              <button className="pet-rename" onClick={openRename}>
                <Pencil size={13} />
                改名
              </button>
            </div>

            <div className="pet-hero-content">
              <div className="pet-speech">
                <span className="pet-speech-name">{pet.name} · Lv.{snapshot.levelInfo.level}</span>
                <p>{snapshot.speech}</p>
                <div className="pet-speech-tags">
                  <span>{snapshot.todayWorkout ? '今日已训练' : '等待训练'}</span>
                  <span>{snapshot.todayDiet ? '饮食达标' : '饮食待记录'}</span>
                  <span>连续 {snapshot.streak} 天</span>
                </div>
                <span className="pet-speech-tail" />
              </div>

              <div className="pet-stage">
                <span className="pet-stage-glow" />
                <div className={`pet-stage-character ${action !== 'idle' ? 'is-reacting' : ''}`}>
                  <PetMonkey level={snapshot.levelInfo.level} mood={snapshot.mood} size={280} action={action} />
                  {burst && <span className="pet-burst">{burst}</span>}
                  <span className="pet-heart pet-heart--one">♥</span>
                  <span className="pet-heart pet-heart--two">♥</span>
                </div>
                <span className="pet-stage-floor" />
              </div>
            </div>

            <div className="pet-hero-foot">
              <div className="pet-level-progress">
                <div className="pet-level-copy">
                  <span>{pet.name} · Lv.{snapshot.levelInfo.level} {snapshot.levelInfo.name}形态</span>
                  <b>{snapshot.totalXp} / {snapshot.levelInfo.nextLevelXp || snapshot.totalXp} XP</b>
                </div>
                <div className="pet-xp-track">
                  <span style={{ width: `${snapshot.levelInfo.progress}%` }} />
                </div>
                <small>
                  {nextStage
                    ? `再升 ${Math.max(1, nextStage.minLevel - snapshot.levelInfo.level)} 级进化为「${nextStage.name}形态」`
                    : '已进化为最终形态'}
                </small>
              </div>
              <div className="pet-actions">
                <button className="pet-action pet-action--feed" onClick={handleFeed}>
                  <span><Banana size={18} /></span>
                  <div><b>喂香蕉</b><small>12 香蕉</small></div>
                </button>
                <button className={`pet-action pet-action--muyu ${striking ? 'is-striking' : ''}`} onClick={handleWoodfish}>
                  <span><Woodfish size={34} striking={striking} /></span>
                  <div><b>敲木鱼</b><small>功德 +1</small></div>
                </button>
              </div>
            </div>
          </section>

          <div className="pet-stat-grid">
            {[
              { key: 'fullness', label: '饱腹', value: snapshot.fullness, icon: <Utensils size={17} />, color: '#F5A35C', note: snapshot.fullness < 45 ? '喂根香蕉吧' : '吃得不错' },
              { key: 'energy', label: '活力', value: snapshot.energy, icon: <Zap size={17} />, color: '#C7D94A', note: `本周 ${snapshot.weekDone}/${snapshot.weekTarget} 练` },
              { key: 'mood', label: '心情', value: snapshot.mood, icon: <Heart size={17} />, color: '#FF6B5B', note: moodLabel },
              { key: 'bond', label: '羁绊', value: snapshot.bond, icon: <Sparkles size={17} />, color: '#B6A5F2', note: snapshot.bond >= 80 ? '非常信任你' : '慢慢熟悉中' },
            ].map((item) => (
              <section className="pet-stat-card" key={item.key}>
                <div className="pet-stat-head">
                  <span className="pet-stat-icon" style={{ color: item.color, background: `${item.color}1c` }}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  <b>{item.value}</b>
                </div>
                <div className="pet-stat-track">
                  <span style={{ width: `${item.value}%`, background: item.color }} />
                </div>
                <small>{item.note}</small>
              </section>
            ))}
          </div>

          <section className="pet-task-section">
            <div className="pet-task-head">
              <div>
                <span className="card-eyebrow">DAILY QUESTS</span>
                <h2>今日养成任务</h2>
                <p>每天 00:00 刷新，完成后领取经验与香蕉。</p>
              </div>
              <span className="pet-task-badge">
                {claimable > 0 ? `${claimable} 个可领取` : '继续积累'}
              </span>
            </div>

            <div className="pet-task-list">
              {dailyTasks.map((task) => (
                <TaskRow key={task.id} task={task} onClaim={handleClaim} />
              ))}
            </div>

            <div className="pet-task-head pet-task-head--weekly">
              <div>
                <span className="card-eyebrow">WEEKLY MISSIONS</span>
                <h2>本周长期任务</h2>
                <p>周一重置，适合养成稳定训练与饮食习惯。</p>
              </div>
            </div>

            <div className="pet-task-list">
              {weeklyTasks.map((task) => (
                <TaskRow key={task.id} task={task} onClaim={handleClaim} weekly />
              ))}
            </div>
          </section>
        </div>

        <aside className="pet-side">
          <section className="pet-evolution-card">
            <div className="pet-evolution-head">
              <div>
                <span className="card-eyebrow">EVOLUTION</span>
                <h3>进化图鉴</h3>
              </div>
              <span className="soft-tag">Lv.{snapshot.levelInfo.level}</span>
            </div>
            <div className="pet-evolution-list">
              {PET_STAGES.map((item, index) => {
                const active = index === snapshot.levelInfo.stageIndex
                const unlocked = snapshot.levelInfo.level >= item.minLevel
                return (
                  <div className={`pet-evolution-item ${active ? 'is-current' : ''} ${unlocked ? 'is-unlocked' : ''}`} key={item.id}>
                    <span className="pet-evolution-dot">
                      {active ? <PetMonkey level={item.minLevel} mood={85} size={37} /> : unlocked ? <Check size={12} /> : index + 1}
                    </span>
                    <div>
                      <b>{item.name}</b>
                      <small>{item.subtitle} · Lv.{item.minLevel}+</small>
                      <p>{item.desc}</p>
                    </div>
                    {active && <span className="pet-current-tag">当前</span>}
                  </div>
                )
              })}
            </div>
            {nextStage && (
              <div className="pet-evolution-next">
                <Sparkles size={14} />
                距离「{nextStage.name}形态」还需要成长到 Lv.{nextStage.minLevel}
              </div>
            )}
          </section>

          <section className="pet-data-card">
            <div className="pet-data-head">
              <span className="card-eyebrow">GROWTH DATA</span>
              <h3>{pet.name}的成长数据</h3>
            </div>
            <div className="pet-data-grid">
              <div><span>累计训练</span><b>{snapshot.totalWorkouts}<small> 次</small></b></div>
              <div><span>累计时长</span><b>{Math.round(snapshot.totalMinutes / 60)}<small> h</small></b></div>
              <div><span>连续打卡</span><b>{snapshot.streak}<small> 天</small></b></div>
              <div><span>基础经验</span><b>{snapshot.baseXp}<small> XP</small></b></div>
            </div>
            <div className="pet-data-formula">
              <Sparkles size={14} />
              <p>经验来自训练次数、训练时长、饮食/饮水达标、睡眠与连续打卡；完成任务和互动可获得额外经验。</p>
            </div>
            <button className="btn btn-ghost btn-block btn-sm" onClick={() => onNavigate('checkin')}>
              去记录今天的训练
              <ArrowUpRight size={14} />
            </button>
          </section>

          <section className="pet-bond-card">
            <div className="pet-bond-head">
              <span className="pet-bond-icon"><Heart size={18} fill="currentColor" /></span>
              <div>
                <span className="card-eyebrow">BOND</span>
                <h3>羁绊 {snapshot.bond}</h3>
              </div>
            </div>
            <p>和{pet.name}敲木鱼、完成周任务都会增加羁绊。羁绊越高，它越会主动提醒你休息和吃饭。</p>
            <div className="pet-bond-track">
              <span style={{ width: `${snapshot.bond}%` }} />
            </div>
            <div className="pet-bond-levels">
              <span>陌生</span><span>熟悉</span><span>默契</span><span>灵魂搭档</span>
            </div>
            <button className="pet-bond-action" onClick={handleWoodfish}>
              <Woodfish size={24} striking={striking} />
              敲木鱼，陪它静一会儿
              <ChevronRight size={13} />
            </button>
          </section>

          <section className="pet-muyu-card">
            <div className="pet-muyu-head">
              <div>
                <span className="card-eyebrow">MINDFUL TAP</span>
                <h3>敲木鱼</h3>
              </div>
              <span className="pet-muyu-count">功德 {pet.woodfishHits}</span>
            </div>
            <p>轻敲一下，听木头回响。{pet.name}会跟着你一起静下来。</p>
            <button
              className={`pet-muyu-stage ${striking ? 'is-striking' : ''}`}
              onClick={handleWoodfish}
              aria-label="敲木鱼，功德加一"
            >
              <span className="pet-muyu-glow" />
              {muyuPulse > 0 && <span className="pet-muyu-ripple" key={`ripple-${muyuPulse}`} />}
              <Woodfish size={190} striking={striking} />
              {muyuPulse > 0 && (
                <span className="pet-muyu-float" key={`float-${muyuPulse}`}>咚 · 功德 +1</span>
              )}
            </button>
            <div className="pet-muyu-foot">
              <span className={`pet-muyu-sound ${soundOn ? 'is-on' : ''}`}>
                {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
                {soundOn ? '木鱼声已开启' : '木鱼声已关闭'}
              </span>
              <button onClick={toggleSound}>
                {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
                {soundOn ? '静音' : '开启'}
              </button>
            </div>
          </section>

          <section className="pet-tip-card">
            <Banana size={17} />
            <p>
              <b>养成小提示</b>
              如果某天没有训练，{pet.name}会变蔫，但不会责怪你。补一条打卡记录，它就会重新精神起来。
            </p>
          </section>
        </aside>
      </div>

      <Modal open={renameOpen} onClose={() => setRenameOpen(false)} size="sm" panelClassName="pet-rename-modal">
        <div className="pet-rename-form">
          <span className="pet-rename-icon"><Pencil size={20} /></span>
          <p className="eyebrow">RENAME YOUR PET</p>
          <h2>当前名字：{pet.name}</h2>
          <p>输入框是空白的，打什么名字就叫什么，不会保留旧名字。</p>
          <input
            ref={nameInputRef}
            className="form-input"
            value={nameDraft}
            maxLength={NAME_MAX}
            onChange={(event) => setNameDraft(event.target.value)}
            placeholder={`当前叫「${pet.name}」，输入新名字`}
            onKeyDown={(event) => {
              if (event.key === 'Enter') saveName()
            }}
          />
          <p>
            保存后会叫它「{nameDraft.trim() || pet.name}」 · {nameDraft.trim().length}/{NAME_MAX}
          </p>
          <div className="pet-rename-actions">
            <button className="btn btn-ghost" onClick={() => setRenameOpen(false)}>取消</button>
            <button className="btn btn-accent" onClick={saveName}>保存名字</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function TaskRow({
  task,
  onClaim,
  weekly = false,
}: {
  task: PetTask
  onClaim: (task: PetTask) => void
  weekly?: boolean
}) {
  return (
    <div className={`pet-task-row ${task.complete ? 'is-complete' : ''} ${task.claimed ? 'is-claimed' : ''}`}>
      <span className="pet-task-icon">{TASK_ICONS[task.id] ?? <Sparkles size={17} />}</span>
      <div className="pet-task-copy">
        <div>
          <b>{task.title}</b>
          <span className="pet-task-period">{weekly ? '周任务' : '日常'}</span>
        </div>
        <p>{task.description}</p>
        <div className="pet-task-progress">
          <div className="pet-task-track">
            <span style={{ width: `${Math.min(100, (task.progress / task.target) * 100)}%` }} />
          </div>
          <span>
            {Math.min(task.progress, task.target)} / {task.target} {task.unit}
          </span>
        </div>
      </div>
      <div className="pet-task-reward">
        <span><Banana size={11} /> +{task.bananas}</span>
        <span className="pet-task-xp">+{task.xp} XP</span>
        {task.claimed ? (
          <span className="pet-task-claimed"><Check size={12} />已领取</span>
        ) : task.complete ? (
          <button onClick={() => onClaim(task)}>领取</button>
        ) : (
          <span className="pet-task-progress-label">进行中</span>
        )}
      </div>
    </div>
  )
}
