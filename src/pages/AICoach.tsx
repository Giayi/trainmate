import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Dumbbell,
  Info,
  Send,
  ShieldCheck,
  Sparkles,
  Wifi,
} from 'lucide-react'
import { AI_SUGGESTIONS } from '../data'
import { useApp } from '../store'
import { calcMacros, calcTargetCalories, getBMIResult } from '../lib/fitness'
import { askCoach, getLLMStatus } from '../services/llm'
import type { ChatMessage } from '../types'
import { PageHeading } from '../components/ui'

interface AICoachProps {
  onNavigate: (path: string) => void
}

function timeLabel(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function MessageBody({ content }: { content: string }) {
  return (
    <div className="message-body">
      {content.split('\n').map((line, index) => {
        if (!line.trim()) return <span className="message-gap" key={`gap-${index}`} />
        if (line.startsWith('•')) {
          return (
            <span className="message-bullet" key={index}>
              {line.slice(1).trim()}
            </span>
          )
        }
        return <p key={index}>{line}</p>
      })}
    </div>
  )
}

export default function AICoach({ onNavigate }: AICoachProps) {
  const { profile, plan, checkins, aiMessages, addAIMessage } = useApp()
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const llm = getLLMStatus()
  const bmi = getBMIResult(profile.height, profile.weight)
  const macros = calcMacros(profile)
  const kcal = calcTargetCalories(profile)

  useEffect(() => {
    const node = scrollRef.current
    if (!node) return
    node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }, [aiMessages, typing])

  const send = async (text?: string) => {
    const content = (text ?? input).trim()
    if (!content || typing) return
    setInput('')
    const userMessage: ChatMessage = {
      id: `ai-user-${Date.now()}`,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    }
    addAIMessage(userMessage)
    setTyping(true)
    const answer = await askCoach([...aiMessages, userMessage], { profile, plan, checkins })
    addAIMessage({
      id: `ai-reply-${Date.now()}`,
      role: 'assistant',
      content: answer.content,
      createdAt: new Date().toISOString(),
      source: answer.source,
    })
    setTyping(false)
  }

  return (
    <div className="page ai-page">
      <PageHeading
        eyebrow="AI FITNESS COACH · 24/7"
        title="小燃，随时在场"
        description="基于你的体测、训练与饮食记录回答。涉及伤病与用药，请咨询专业医生。"
        actions={
          <span className={`engine-pill ${llm.connected ? 'is-connected' : ''}`}>
            <span className="engine-dot" />
            {llm.connected ? `${llm.model}` : '本地演示引擎'}
          </span>
        }
      />

      <div className="ai-mobile-context">
        <span>BMI {bmi.value.toFixed(1)}</span>
        <span>{profile.goal}</span>
        <span>{plan.daysPerWeek} 练/周</span>
        <span>{profile.injury === '无' ? '无伤病' : profile.injury}</span>
      </div>

      <div className="ai-layout">
        <section className="chat-card">
          <header className="chat-head">
            <div className="chat-identity">
              <span className="ai-orb">
                <Sparkles size={22} />
              </span>
              <div>
                <b>小燃</b>
                <span className="chat-status">
                  <i />
                  {typing ? '正在思考…' : '已读取你的 12 项训练数据'}
                </span>
              </div>
            </div>
            <div className="chat-head-actions">
              <span className="chat-context-chip">
                <BrainCircuit size={14} />
                上下文已同步
              </span>
            </div>
          </header>

          <div className="chat-scroll" ref={scrollRef}>
            <div className="chat-date">今天</div>
            {aiMessages.map((message) => (
              <div key={message.id} className={`message-row message-row--${message.role}`}>
                {message.role === 'assistant' && (
                  <span className="message-avatar">
                    <Sparkles size={14} />
                  </span>
                )}
                <div className={`message-bubble message-bubble--${message.role}`}>
                  <MessageBody content={message.content} />
                  <div className="message-meta">
                    {message.role === 'assistant' && message.source && (
                      <span className={`source-tag ${message.source === 'llm' ? 'is-llm' : ''}`}>
                        {message.source === 'llm' ? <Wifi size={10} /> : <ShieldCheck size={10} />}
                        {message.source === 'llm' ? '大模型生成' : '本地策略'}
                      </span>
                    )}
                    <span>{timeLabel(message.createdAt)}</span>
                  </div>
                </div>
              </div>
            ))}

            {typing && (
              <div className="message-row message-row--assistant">
                <span className="message-avatar">
                  <Sparkles size={14} />
                </span>
                <div className="message-bubble message-bubble--assistant typing-bubble">
                  <span />
                  <span />
                  <span />
                  <small>小燃正在结合你的记录思考</small>
                </div>
              </div>
            )}
          </div>

          <div className="chat-suggestions">
            {AI_SUGGESTIONS.map((suggestion) => (
              <button key={suggestion} onClick={() => send(suggestion)} disabled={typing}>
                {suggestion}
              </button>
            ))}
          </div>

          <div className="chat-composer">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              placeholder="问训练、饮食、器械或恢复问题…"
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  send()
                }
              }}
            />
            <button className="send-button" onClick={() => send()} disabled={!input.trim() || typing} aria-label="发送">
              <Send size={18} />
            </button>
          </div>
          <p className="chat-disclaimer">
            <Info size={12} />
            AI 建议仅供健康管理参考，不构成医疗诊断。胸痛、眩晕或关节急性损伤请立即就医。
          </p>
        </section>

        <aside className="ai-side">
          <section className="card context-card">
            <div className="card-head">
              <div>
                <span className="card-eyebrow">CONTEXT</span>
                <h3>小燃知道的你</h3>
              </div>
              <span className="soft-tag">实时</span>
            </div>
            <div className="context-profile">
              <div className="context-avatar">{profile.name.slice(-1)}</div>
              <div>
                <b>{profile.name}</b>
                <span>{profile.age} 岁 · {profile.gender === 'female' ? '女' : '男'} · {profile.bodyType}</span>
              </div>
            </div>
            <div className="context-grid">
              <div>
                <span>BMI</span>
                <b>{bmi.value.toFixed(1)}</b>
              </div>
              <div>
                <span>目标</span>
                <b>{profile.goal}</b>
              </div>
              <div>
                <span>训练频率</span>
                <b>{plan.daysPerWeek} / 周</b>
              </div>
              <div>
                <span>每日热量</span>
                <b>{kcal}</b>
              </div>
            </div>
            <div className="context-line">
              <Activity size={15} />
              <span>最近 RPE 均值</span>
              <b>{(checkins.reduce((sum, item) => sum + item.rpe, 0) / Math.max(1, checkins.length)).toFixed(1)}</b>
            </div>
            <div className="context-line">
              <ShieldCheck size={15} />
              <span>需要关注</span>
              <b>{profile.injury === '无' ? '无' : profile.injury}</b>
            </div>
            <button className="btn btn-ghost btn-block btn-sm" onClick={() => onNavigate('profile')}>
              编辑身体档案
              <ArrowUpRight size={14} />
            </button>
          </section>

          <section className="card ai-today-card">
            <span className="card-eyebrow">TODAY'S SESSION</span>
            <div className="ai-today-head">
              <div>
                <h3>{plan.days[0]?.title}</h3>
                <p>{plan.days[0]?.duration} 分钟 · {plan.days[0]?.kcal} kcal</p>
              </div>
              <Dumbbell size={24} />
            </div>
            <div className="ai-today-macros">
              <div>
                <span>蛋白质</span>
                <b>{macros.protein}g</b>
              </div>
              <div>
                <span>饮水</span>
                <b>{(macros.water / 1000).toFixed(1)}L</b>
              </div>
            </div>
            <button className="text-link" onClick={() => onNavigate('plan')}>
              查看完整计划
              <ArrowUpRight size={14} />
            </button>
          </section>

          <section className="llm-card">
            <div className="llm-card-head">
              <span className={`engine-dot ${llm.connected ? 'is-on' : ''}`} />
              <span>{llm.connected ? '大模型已连接' : '演示模式运行中'}</span>
              <span className="llm-mode">{llm.mode}</span>
            </div>
            <p>
              {llm.connected
                ? `AI 教练正在通过 ${llm.model} 生成回复，并结合本地风险规则过滤建议。`
                : '当前使用本地策略引擎，模拟 AI 教练的完整对话体验。接入大模型后会自动切换。'}
            </p>
            <button onClick={() => onNavigate('profile')}>
              查看接入配置
              <ArrowUpRight size={14} />
            </button>
          </section>
        </aside>
      </div>
    </div>
  )
}
