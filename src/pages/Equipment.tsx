import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Bookmark, Dumbbell, Search, ShieldCheck, Sparkles, X } from 'lucide-react'
import { EQUIPMENT } from '../data'
import { useApp } from '../store'
import type { Equipment as EquipmentType } from '../types'
import { EquipmentGlyph } from '../components/EquipmentGlyph'

interface EquipmentProps {
  onOpenEquipment: (equipment: EquipmentType) => void
  onNavigate: (path: string) => void
}

const CATEGORIES = ['全部', '自由重量', '固定器械', '有氧器械', '小工具', '收藏'] as const
type Category = (typeof CATEGORIES)[number]
const HOT_SEARCHES = ['哑铃', '高位下拉', '跑步机', '龙门架', '核心']

export default function Equipment({ onOpenEquipment, onNavigate }: EquipmentProps) {
  const { savedEquipment, toggleSavedEquipment, showToast } = useApp()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category>('全部')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const results = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return EQUIPMENT.filter((item) => {
      if (category === '收藏' && !savedEquipment.includes(item.id)) return false
      if (category !== '全部' && category !== '收藏' && item.category !== category) return false
      if (!keyword) return true
      const haystack = [
        item.name,
        item.en,
        item.category,
        item.summary,
        item.muscles.join(' '),
        item.keywords.join(' '),
        item.steps.join(' '),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(keyword)
    })
  }, [query, category, savedEquipment])

  const activeCount = EQUIPMENT.filter((item) => item.popular).length

  return (
    <div className="page equipment-page">
      <section className="equipment-hero">
        <div className="equipment-hero-copy">
          <p className="eyebrow">EQUIPMENT LIBRARY · 安全使用指南</p>
          <h1>
            每个器械，<br />
            都有正确的<em>打开方式</em>。
          </h1>
          <p className="equipment-hero-desc">
            从空杆到辅助引体，找到动作轨迹、目标肌群与安全注意事项。看不懂的，直接问小燃。
          </p>
          <div className="equipment-hero-stats">
            <div>
              <b>{EQUIPMENT.length}</b>
              <span>器械指南</span>
            </div>
            <div>
              <b>{activeCount}</b>
              <span>新手推荐</span>
            </div>
            <div>
              <b>100%</b>
              <span>动作含注意事项</span>
            </div>
          </div>
        </div>

        <div className="equipment-search-panel">
          <div className="equipment-search-box">
            <Search size={20} />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索器械、目标肌群或动作"
              aria-label="搜索器械"
            />
            {query ? (
              <button className="search-clear" onClick={() => setQuery('')} aria-label="清空搜索">
                <X size={16} />
              </button>
            ) : (
              <kbd>⌘ K</kbd>
            )}
          </div>
          <div className="hot-search">
            <span>热门</span>
            {HOT_SEARCHES.map((term) => (
              <button key={term} onClick={() => setQuery(term)}>
                {term}
              </button>
            ))}
          </div>
          <div className="safety-strip">
            <ShieldCheck size={19} />
            <p>
              <b>第一次使用固定器械？</b>
              先调座椅与配重，空器械做 1 组，再开始正式训练。
            </p>
            <button onClick={() => onOpenEquipment(EQUIPMENT[4])}>
              看示例
              <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <div className="equipment-toolbar">
        <div className="category-tabs">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              className={category === item ? 'is-active' : ''}
              onClick={() => setCategory(item)}
            >
              {item}
              {item === '收藏' && savedEquipment.length > 0 && <span>{savedEquipment.length}</span>}
            </button>
          ))}
        </div>
        <span className="result-count">{results.length} 个器械</span>
      </div>

      {results.length ? (
        <div className="equipment-grid">
          {results.map((item, index) => {
            const saved = savedEquipment.includes(item.id)
            return (
              <article
                key={item.id}
                className="equipment-card"
                role="button"
                tabIndex={0}
                onClick={() => onOpenEquipment(item)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') onOpenEquipment(item)
                }}
              >
                <div
                  className="equipment-art"
                  style={{ background: `linear-gradient(145deg, color-mix(in srgb, ${item.accent} 42%, #fff) 0%, #faf7ef 100%)` }}
                >
                  <span className="equipment-art-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="equipment-category">{item.category}</span>
                  <span className="equipment-difficulty">{item.difficulty}</span>
                  <div
                    className="equipment-art-glyph"
                    style={{ color: `color-mix(in srgb, ${item.accent} 62%, #1c1a14)` }}
                  >
                    <EquipmentGlyph name={item.glyph} size={92} strokeWidth={1.8} />
                  </div>
                  {item.popular && <span className="equipment-popular">新手友好</span>}
                  <button
                    className={`equipment-bookmark ${saved ? 'is-saved' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      toggleSavedEquipment(item.id)
                      showToast(saved ? '已取消收藏' : '已收藏器械', item.name, 'default')
                    }}
                    aria-label={saved ? '取消收藏' : '收藏'}
                  >
                    <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <div className="equipment-card-body">
                  <div className="equipment-card-name">
                    <h3>{item.name}</h3>
                    <span>{item.en}</span>
                  </div>
                  <p>{item.summary}</p>
                  <div className="equipment-muscles">
                    {item.muscles.slice(0, 4).map((muscle) => (
                      <span key={muscle}>{muscle}</span>
                    ))}
                    {item.muscles.length > 4 && <span>+{item.muscles.length - 4}</span>}
                  </div>
                  <div className="equipment-card-foot">
                    <span>
                      <Dumbbell size={14} />
                      使用说明 · 注意事项
                    </span>
                    <span>
                      查看
                      <ArrowUpRight size={15} />
                    </span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="empty-state">
          <span>
            <Search size={28} />
          </span>
          <h3>没有找到「{query}」</h3>
          <p>试试搜索器械名称、目标肌群，或者直接问 AI 教练。</p>
          <button className="btn btn-dark btn-sm" onClick={() => onNavigate('ai')}>
            <Sparkles size={15} />
            问 AI 教练
          </button>
        </div>
      )}

      <section className="equipment-bottom-cta">
        <div>
          <span className="ai-orb ai-orb--small">
            <Sparkles size={18} />
          </span>
          <div>
            <b>找不到适合你伤病的替代动作？</b>
            <p>告诉小燃你的限制条件，它会从器械库中筛选低风险动作。</p>
          </div>
        </div>
        <button className="btn btn-accent" onClick={() => onNavigate('ai')}>
          让 AI 帮我选
          <ArrowUpRight size={16} />
        </button>
      </section>
    </div>
  )
}
