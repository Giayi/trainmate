import { useState, type CSSProperties } from 'react'
import { ArrowRight, Award, Check, Fingerprint, Sparkles, Target, TrendingDown } from 'lucide-react'
import { DEFAULT_PROFILE } from '../data'
import {
  calcBMR,
  calcMacros,
  calcTargetCalories,
  calcTDEE,
  estimateBodyFat,
  getBMIResult,
  idealWeightRange,
} from '../lib/fitness'
import { useApp } from '../store'
import { useAuth } from '../auth'
import type { EquipmentAccess, Gender, Goal, Level, Profile } from '../types'
import { BMIScale, Segmented } from '../components/ui'

const GOALS: Goal[] = ['减脂', '增肌', '塑形', '体能']
const LEVELS: Level[] = ['新手', '进阶', '高阶']
const INJURIES = ['无', '右膝不适', '左膝不适', '腰背不适', '肩颈紧张', '产后恢复']

export default function Onboarding() {
  const { completeOnboarding, showToast } = useApp()
  const { user } = useAuth()
  const [draft, setDraft] = useState<Profile>(() => ({
    ...DEFAULT_PROFILE,
    name: (user?.name ?? '').trim(),
    bodyType: '匀称型',
    dietPreference: '',
    injury: '无',
  }))

  const bmi = getBMIResult(draft.height, draft.weight)
  const bodyFat = estimateBodyFat(draft)
  const bmr = calcBMR(draft)
  const tdee = calcTDEE(draft)
  const targetKcal = calcTargetCalories(draft)
  const macros = calcMacros(draft)
  const ideal = idealWeightRange(draft.height)

  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const start = () => {
    if (!draft.name.trim()) {
      showToast('给自己取个昵称吧', '名字会出现在训练计划与教练沟通里。', 'warning')
      return
    }
    if (draft.height < 120 || draft.height > 220 || draft.weight < 30 || draft.weight > 250) {
      showToast('数据超出范围', '请检查身高与体重是否填写正确。', 'warning')
      return
    }
    completeOnboarding({ ...draft, name: draft.name.trim() })
    showToast('档案已生成', `欢迎 ${draft.name.trim()}，训练计划已经按你的目标排好。`, 'success')
  }

  const skip = () => {
    completeOnboarding({ ...DEFAULT_PROFILE, name: '训练搭子', bodyType: '匀称型', dietPreference: '', injury: '无' })
    showToast('已使用默认档案', '随时可以在「我的练伴」里重新填写身体档案。', 'success')
  }

  return (
    <div className="onboarding-page">
      <div className="onboarding-shell">
        <header className="onboarding-head">
          <div className="onboarding-brand">
            <span className="brand-mark">练</span>
            <div>
              <b>练伴</b>
              <span>TRAINMATE</span>
            </div>
          </div>
          <div className="onboarding-copy">
            <p className="eyebrow">WELCOME · 新手引导</p>
            <h1>先认识一下你，再开始训练。</h1>
            <p>用 30 秒填完身体档案，练伴会按你的目标、水平和器械条件生成第一份训练计划。数据只保存在本机浏览器。</p>
          </div>
          <span className="onboarding-badge">
            <Sparkles size={14} />
            {user ? `已登录 ${user.name}，昵称已填好` : '未登录也可以使用'}
          </span>
        </header>

        <div className="onboarding-grid">
          <div className="onboarding-form card">
            <section className="editor-section">
              <div className="editor-section-head">
                <span>01</span>
                <div>
                  <h3>基础信息</h3>
                  <p>用于计算 BMI 与基础代谢</p>
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-block">
                  <label className="form-label">昵称</label>
                  <input
                    className="form-input"
                    value={draft.name}
                    onChange={(event) => update('name', event.target.value)}
                    placeholder="训练时怎么称呼你"
                    maxLength={30}
                  />
                </div>
                <div className="form-block">
                  <label className="form-label">性别</label>
                  <Segmented<Gender>
                    options={[
                      { value: 'female', label: '女性' },
                      { value: 'male', label: '男性' },
                    ]}
                    value={draft.gender}
                    onChange={(value) => update('gender', value)}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-block">
                  <label className="form-label">年龄</label>
                  <div className="stepper-input">
                    <button onClick={() => update('age', Math.max(14, draft.age - 1))}>−</button>
                    <input
                      type="number"
                      value={draft.age}
                      min={14}
                      max={80}
                      onChange={(event) => update('age', Number(event.target.value))}
                    />
                    <span>岁</span>
                    <button onClick={() => update('age', Math.min(80, draft.age + 1))}>+</button>
                  </div>
                </div>
                <div className="form-block">
                  <label className="form-label">伤病 / 限制</label>
                  <select className="form-select" value={draft.injury} onChange={(event) => update('injury', event.target.value)}>
                    {INJURIES.map((injury) => (
                      <option key={injury}>{injury}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="measure-grid">
                <div className="measure-field">
                  <div className="measure-head">
                    <span>身高</span>
                    <b>
                      {draft.height}
                      <small> cm</small>
                    </b>
                  </div>
                  <input
                    className="measure-range"
                    type="range"
                    min={140}
                    max={210}
                    value={draft.height}
                    onChange={(event) => update('height', Number(event.target.value))}
                    style={{ '--value': `${((draft.height - 140) / 70) * 100}%` } as CSSProperties}
                  />
                </div>
                <div className="measure-field">
                  <div className="measure-head">
                    <span>体重</span>
                    <b>
                      {draft.weight.toFixed(1)}
                      <small> kg</small>
                    </b>
                  </div>
                  <input
                    className="measure-range"
                    type="range"
                    min={35}
                    max={150}
                    step={0.1}
                    value={draft.weight}
                    onChange={(event) => update('weight', Number(event.target.value))}
                    style={{ '--value': `${((draft.weight - 35) / 115) * 100}%` } as CSSProperties}
                  />
                </div>
              </div>

              <div className="measure-grid">
                <div className="measure-field">
                  <div className="measure-head">
                    <span>目标体重</span>
                    <b>
                      {draft.targetWeight}
                      <small> kg</small>
                    </b>
                  </div>
                  <input
                    className="measure-range"
                    type="range"
                    min={35}
                    max={150}
                    step={0.5}
                    value={draft.targetWeight}
                    onChange={(event) => update('targetWeight', Number(event.target.value))}
                    style={{ '--value': `${((draft.targetWeight - 35) / 115) * 100}%` } as CSSProperties}
                  />
                </div>
                <div className="ideal-weight-box">
                  <span>BMI 健康体重区间</span>
                  <b>
                    {ideal.min} – {ideal.max} kg
                  </b>
                  <small>基于亚洲成人 BMI 18.5–23.9</small>
                </div>
              </div>
            </section>

            <section className="editor-section">
              <div className="editor-section-head">
                <span>02</span>
                <div>
                  <h3>训练目标与条件</h3>
                  <p>决定热量缺口与训练编排</p>
                </div>
              </div>
              <div className="form-block">
                <label className="form-label">主要目标</label>
                <div className="option-chips">
                  {GOALS.map((goal) => (
                    <button key={goal} className={draft.goal === goal ? 'is-active' : ''} onClick={() => update('goal', goal)}>
                      {goal}
                      {draft.goal === goal && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-block">
                  <label className="form-label">训练经验</label>
                  <Segmented
                    options={LEVELS.map((level) => ({ value: level, label: level }))}
                    value={draft.level}
                    onChange={(value) => update('level', value)}
                  />
                </div>
                <div className="form-block">
                  <label className="form-label">每周可训练</label>
                  <Segmented
                    options={[3, 4, 5].map((n) => ({ value: String(n), label: `${n} 次` }))}
                    value={String(draft.daysPerWeek)}
                    onChange={(value) => update('daysPerWeek', Number(value))}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-block">
                  <label className="form-label">单次时长</label>
                  <Segmented
                    options={[30, 45, 60].map((n) => ({ value: String(n), label: `${n} 分钟` }))}
                    value={String(draft.sessionMinutes)}
                    onChange={(value) => update('sessionMinutes', Number(value))}
                  />
                </div>
                <div className="form-block">
                  <label className="form-label">器械条件</label>
                  <Segmented<EquipmentAccess>
                    options={['健身房', '居家器械', '徒手'].map((item) => ({
                      value: item as EquipmentAccess,
                      label: item,
                    }))}
                    value={draft.equipmentAccess}
                    onChange={(value) => update('equipmentAccess', value)}
                  />
                </div>
              </div>
            </section>
          </div>

          <aside className="onboarding-aside card">
            <span className="card-eyebrow">LIVE PREVIEW</span>
            <div className="preview-bmi-head">
              <div>
                <span>你的 BMI</span>
                <b>{bmi.value.toFixed(1)}</b>
              </div>
              <span className={`preview-bmi-tag preview-bmi-tag--${bmi.tone}`}>{bmi.label}</span>
            </div>
            <BMIScale value={bmi.value} />

            <div className="preview-stat-list">
              <div>
                <span>体脂估算</span>
                <b>{bodyFat.toFixed(1)}%</b>
              </div>
              <div>
                <span>基础代谢 BMR</span>
                <b>{bmr} kcal</b>
              </div>
              <div>
                <span>每日消耗 TDEE</span>
                <b>{tdee} kcal</b>
              </div>
              <div>
                <span>目标摄入</span>
                <b className="accent-text">{targetKcal} kcal</b>
              </div>
              <div>
                <span>蛋白质目标</span>
                <b>{macros.protein} g</b>
              </div>
              <div>
                <span>饮水目标</span>
                <b>{(macros.water / 1000).toFixed(1)} L</b>
              </div>
            </div>

            <div className={`preview-goal ${draft.goal === '减脂' ? 'is-cut' : ''}`}>
              {draft.goal === '减脂' ? <TrendingDown size={18} /> : <Target size={18} />}
              <div>
                <span>预计节奏</span>
                <b>
                  {draft.goal === '减脂'
                    ? '每周约 0.4–0.6 kg'
                    : draft.goal === '增肌'
                      ? '每周约 0.2–0.3 kg'
                      : '维持体重，改善线条'}
                </b>
              </div>
            </div>

            <div className="onboarding-cta">
              <button className="btn btn-accent btn-block" onClick={start}>
                生成我的训练计划
                <ArrowRight size={16} />
              </button>
              <button type="button" className="onboarding-skip" onClick={skip}>
                先用默认档案逛逛
              </button>
            </div>

            <ul className="onboarding-points">
              <li>
                <Fingerprint size={14} />
                档案只存在本机浏览器，不上传服务器
              </li>
              <li>
                <Award size={14} />
                计划可在「我的练伴」里随时重算
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  )
}
