import { useEffect, useState, type CSSProperties } from 'react'
import { Activity, ArrowRight, Check, Sparkles, Target, TrendingDown } from 'lucide-react'
import { useApp } from '../store'
import {
  calcBMR,
  calcMacros,
  calcTargetCalories,
  calcTDEE,
  estimateBodyFat,
  getBMIResult,
  idealWeightRange,
  planForProfile,
} from '../lib/fitness'
import type { EquipmentAccess, Gender, Goal, Level, Profile } from '../types'
import { BMIScale, Modal, Segmented } from './ui'

interface ProfileEditorProps {
  open: boolean
  onClose: () => void
}

const GOALS: Goal[] = ['减脂', '增肌', '塑形', '体能']
const LEVELS: Level[] = ['新手', '进阶', '高阶']
const BODY_TYPES: Profile['bodyType'][] = ['匀称型', '苹果型', '梨型', '沙漏型', '倒三角']
const INJURIES = ['无', '右膝不适', '左膝不适', '腰背不适', '肩颈紧张', '产后恢复']

export function ProfileEditor({ open, onClose }: ProfileEditorProps) {
  const { profile, updateProfile, applyPlan, showToast } = useApp()
  const [draft, setDraft] = useState<Profile>(profile)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setDraft(profile)
      setSaving(false)
    }
  }, [open, profile])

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

  const save = () => {
    if (!draft.name.trim()) {
      showToast('请填写昵称', '名字会显示在训练计划与教练沟通中。', 'warning')
      return
    }
    if (draft.height < 120 || draft.height > 220 || draft.weight < 30 || draft.weight > 250) {
      showToast('数据超出范围', '请检查身高与体重是否填写正确。', 'warning')
      return
    }
    setSaving(true)
    window.setTimeout(() => {
      updateProfile(draft)
      const plan = planForProfile(draft)
      applyPlan(plan)
      setSaving(false)
      onClose()
      showToast('身体档案已更新', `BMI ${bmi.value.toFixed(1)} · ${bmi.label}，训练计划已根据新数据同步。`, 'success')
    }, 500)
  }

  return (
    <Modal open={open} onClose={onClose} size="xl" panelClassName="profile-editor-modal">
      <div className="profile-editor">
        <div className="profile-editor-head">
          <div>
            <p className="eyebrow">BODY PROFILE · 重新测算</p>
            <h2>让计划更懂你的身体</h2>
            <p>数据越准确，BMI、热量与动作选择越贴合。所有数据仅保存在本地浏览器。</p>
          </div>
          <span className="profile-editor-step">
            <Sparkles size={14} />
            实时计算
          </span>
        </div>

        <div className="profile-editor-layout">
          <div className="profile-editor-form">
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
                  <input className="form-input" value={draft.name} onChange={(event) => update('name', event.target.value)} />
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
                  <label className="form-label">体型自评</label>
                  <select
                    className="form-select"
                    value={draft.bodyType}
                    onChange={(event) => update('bodyType', event.target.value as Profile['bodyType'])}
                  >
                    {BODY_TYPES.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="measure-grid">
                <div className="measure-field">
                  <div className="measure-head">
                    <span>身高</span>
                    <b>{draft.height}<small> cm</small></b>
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
                    <b>{draft.weight.toFixed(1)}<small> kg</small></b>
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
                    <b>{draft.targetWeight}<small> kg</small></b>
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
                  <b>{ideal.min} – {ideal.max} kg</b>
                  <small>基于亚洲成人 BMI 18.5–23.9</small>
                </div>
              </div>
            </section>

            <section className="editor-section">
              <div className="editor-section-head">
                <span>02</span>
                <div>
                  <h3>训练目标</h3>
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

              <div className="form-grid-2">
                <div className="form-block">
                  <label className="form-label">伤病 / 限制</label>
                  <select
                    className="form-select"
                    value={draft.injury}
                    onChange={(event) => update('injury', event.target.value)}
                  >
                    {INJURIES.map((injury) => (
                      <option key={injury}>{injury}</option>
                    ))}
                  </select>
                </div>
                <div className="form-block">
                  <label className="form-label">饮食偏好</label>
                  <input
                    className="form-input"
                    value={draft.dietPreference}
                    onChange={(event) => update('dietPreference', event.target.value)}
                    placeholder="例如：高蛋白 · 少油"
                  />
                </div>
              </div>
            </section>
          </div>

          <aside className="profile-preview">
            <span className="card-eyebrow">LIVE PREVIEW</span>
            <div className="preview-bmi-head">
              <div>
                <span>你的 BMI</span>
                <b>{bmi.value.toFixed(1)}</b>
              </div>
              <span className={`preview-bmi-tag preview-bmi-tag--${bmi.tone}`}>{bmi.label}</span>
            </div>
            <BMIScale value={bmi.value} />
            <p className="preview-advice">{bmi.advice}</p>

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
                    ? `每周约 0.4–0.6 kg`
                    : draft.goal === '增肌'
                      ? '每周约 0.2–0.3 kg'
                      : '维持体重，改善线条'}
                </b>
              </div>
            </div>

            <div className="preview-plan">
              <Activity size={17} />
              <div>
                <b>计划会自动同步</b>
                <p>{draft.daysPerWeek} 练/周 · {draft.sessionMinutes} 分钟 · {draft.equipmentAccess}</p>
              </div>
            </div>

            <div className="preview-save">
              <button className="btn btn-accent btn-block" onClick={save} disabled={saving}>
                {saving ? '保存中…' : '保存并同步计划'}
                <ArrowRight size={16} />
              </button>
              <button className="btn btn-ghost btn-block btn-sm" onClick={onClose}>
                取消
              </button>
            </div>
            <p className="preview-disclaimer">BMI 与体脂为估算值，不替代专业体成分检测。</p>
          </aside>
        </div>
      </div>
    </Modal>
  )
}
