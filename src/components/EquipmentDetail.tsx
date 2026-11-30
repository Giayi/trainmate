import type { CSSProperties } from 'react'
import { ArrowUpRight, Bookmark, Check, Dumbbell, Info, ShieldAlert, Sparkles, TriangleAlert } from 'lucide-react'
import { useApp } from '../store'
import type { Equipment } from '../types'
import { EquipmentGlyph } from './EquipmentGlyph'
import { Modal } from './ui'

export function EquipmentDetail({
  equipment,
  onClose,
  onNavigate,
}: {
  equipment: Equipment | null
  onClose: () => void
  onNavigate: (path: string) => void
}) {
  const { savedEquipment, toggleSavedEquipment, showToast } = useApp()
  if (!equipment) return null
  const saved = savedEquipment.includes(equipment.id)

  return (
    <Modal open={Boolean(equipment)} onClose={onClose} size="lg" panelClassName="equipment-detail-modal">
      <div className="equipment-detail">
        <div className="equipment-detail-hero" style={{ '--eq-accent': equipment.accent } as CSSProperties}>
          <span className="equipment-detail-glow" />
          <div className="equipment-detail-art">
            <EquipmentGlyph name={equipment.glyph} size={104} strokeWidth={1.8} />
          </div>
          <div className="equipment-detail-title">
            <span className="equipment-detail-kicker">
              {equipment.category} · {equipment.difficulty}
            </span>
            <h2>{equipment.name}</h2>
            <p>{equipment.en}</p>
            <div className="equipment-detail-muscles">
              {equipment.muscles.map((muscle) => (
                <span key={muscle}>{muscle}</span>
              ))}
            </div>
          </div>
          <button
            className={`equipment-save ${saved ? 'is-saved' : ''}`}
            onClick={() => {
              toggleSavedEquipment(equipment.id)
              showToast(saved ? '已取消收藏' : '已收藏到器械库', equipment.name, 'default')
            }}
          >
            <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>

        <p className="equipment-detail-summary">{equipment.summary}</p>

        <div className="equipment-detail-grid">
          <div className="equipment-detail-main">
            <section className="detail-section">
              <div className="detail-section-head">
                <span className="detail-index">01</span>
                <div>
                  <h3>使用方法</h3>
                  <p>按顺序完成，先空器械熟悉轨迹</p>
                </div>
              </div>
              <ol className="usage-steps">
                {equipment.steps.map((step, index) => (
                  <li key={step}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <p>{step}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section className="detail-section">
              <div className="detail-section-head">
                <span className="detail-index">02</span>
                <div>
                  <h3>常见错误</h3>
                  <p>出现以下情况时，先降重量再重做</p>
                </div>
              </div>
              <div className="mistake-list">
                {equipment.mistakes.map((mistake) => (
                  <span key={mistake}>
                    <TriangleAlert size={14} />
                    {mistake}
                  </span>
                ))}
              </div>
            </section>

            <section className="detail-section">
              <div className="detail-section-head">
                <span className="detail-index">03</span>
                <div>
                  <h3>推荐训练量</h3>
                  <p>根据当前目标 · {equipment.category === '有氧器械' ? '心肺耐力' : '增肌塑形'}</p>
                </div>
              </div>
              <div className="recommend-box">
                <Dumbbell size={23} />
                <p>{equipment.recommended}</p>
              </div>
            </section>
          </div>

          <aside className="equipment-detail-side">
            <section className="caution-panel">
              <div className="caution-panel-head">
                <ShieldAlert size={20} />
                <div>
                  <h3>安全注意事项</h3>
                  <p>练前必读</p>
                </div>
              </div>
              <ul>
                {equipment.cautions.map((caution) => (
                  <li key={caution}>
                    <Check size={13} />
                    {caution}
                  </li>
                ))}
              </ul>
            </section>

            <section className="equipment-meta-card">
              <div>
                <span>难度</span>
                <b>{equipment.difficulty}</b>
              </div>
              <div>
                <span>器械类型</span>
                <b>{equipment.category}</b>
              </div>
              <div>
                <span>替代方案</span>
                <b>{equipment.alternatives}</b>
              </div>
            </section>

            <section className="equipment-ai-card">
              <Sparkles size={18} />
              <div>
                <b>不确定是否适合你？</b>
                <p>小燃可以结合你的伤病史和训练目标，给出替代动作。</p>
              </div>
              <button
                className="btn btn-dark btn-sm btn-block"
                onClick={() => {
                  onClose()
                  onNavigate('ai')
                }}
              >
                问 AI 教练
                <ArrowUpRight size={14} />
              </button>
            </section>
          </aside>
        </div>

        <div className="equipment-detail-foot">
          <span>
            <Info size={14} />
            器械使用前请检查卡扣、钢索与配重片；如有损坏请告知场馆工作人员。
          </span>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </Modal>
  )
}
