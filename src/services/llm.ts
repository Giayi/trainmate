import type { ChatMessage, Checkin, Profile, TrainingPlan } from '../types'
import { calcMacros, calcTargetCalories, idealWeightRange } from '../lib/fitness'

/**
 * 大模型接入层
 * ------------------------------------------------------------
 * 默认使用本地规则引擎，保证 Demo 在无网络 / 无密钥时也能完整体验。
 * 在 .env.local 中填入以下变量后，AI 教练会自动切换到 OpenAI 兼容接口：
 *
 *   VITE_LLM_BASE_URL=https://api.openai.com/v1
 *   VITE_LLM_API_KEY=sk-...
 *   VITE_LLM_MODEL=gpt-4o-mini
 *
 * 注意：生产环境不要在前端直接暴露 API Key。建议增加服务端代理
 * （如 /api/chat），并在代理层完成鉴权、限流和内容安全审核。
 * 具体接入说明见 README.md。
 */

interface LLMConfig {
  baseUrl: string
  apiKey: string
  model: string
}

export interface CoachContext {
  profile: Profile
  plan: TrainingPlan
  checkins: Checkin[]
}

export interface CoachAnswer {
  content: string
  source: 'local' | 'llm'
}

const env = import.meta.env

function readConfig(): LLMConfig | null {
  const baseUrl = String(env.VITE_LLM_BASE_URL || '').trim()
  const apiKey = String(env.VITE_LLM_API_KEY || '').trim()
  const model = String(env.VITE_LLM_MODEL || 'gpt-4o-mini').trim()
  if (!baseUrl || !apiKey) return null
  return { baseUrl: baseUrl.replace(/\/$/, ''), apiKey, model }
}

export function getLLMStatus(): { connected: boolean; model: string; mode: string } {
  const config = readConfig()
  return config
    ? { connected: true, model: config.model, mode: 'OpenAI 兼容接口' }
    : { connected: false, model: '本地策略引擎', mode: '演示模式' }
}

function endpointFrom(baseUrl: string): string {
  if (baseUrl.endsWith('/chat/completions')) return baseUrl
  return `${baseUrl}/chat/completions`
}

function buildSystemPrompt(context: CoachContext): string {
  const { profile, plan, checkins } = context
  const macros = calcMacros(profile)
  const recent = checkins.slice(0, 7).map((c) => `${c.date}: RPE ${c.rpe}, 体重 ${c.weight ?? '-'}kg, ${c.note}`)
  return `你是「练伴 TRAINMATE」的 AI 健身教练，名字叫「小燃」。
你的表达风格：专业、具体、有温度，像一位靠谱的私教，不贩卖焦虑，不承诺速成。
必须遵守：
1. 只回答健身、训练、营养与恢复相关问题；遇到医疗诊断、用药、进食障碍等问题，建议就医或咨询注册营养师。
2. 不提供极端节食、脱水减重、药物或补剂夸大功效的建议。
3. 建议要可执行，尽量给出组数、次数、RPE 或替代动作。
4. 回答控制在 220-380 个中文字符，可用「•」分点，不要使用 Markdown 标题。
5. 结合用户数据，但不要编造未提供的身体指标。

用户档案：
${JSON.stringify(profile)}

当前训练计划：
${plan.title}，${plan.daysPerWeek} 练/周，目标 ${profile.goal}。训练日：${plan.days.map((d) => d.title).join('、')}。
今日建议训练：${plan.days[0]?.title}，包含 ${plan.days[0]?.exercises.map((e) => e.name).join('、')}。

营养目标：${calcTargetCalories(profile)} kcal，蛋白质 ${macros.protein}g，碳水 ${macros.carbs}g，脂肪 ${macros.fat}g，饮水 ${macros.water}ml。

最近打卡：
${recent.join('\n') || '暂无'}`
}

export async function askCoach(messages: ChatMessage[], context: CoachContext): Promise<CoachAnswer> {
  const config = readConfig()
  if (!config) {
    await new Promise((resolve) => setTimeout(resolve, 700 + Math.random() * 500))
    return { content: buildLocalReply(messages, context), source: 'local' }
  }

  try {
    const response = await fetch(endpointFrom(config.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.65,
        max_tokens: 700,
        messages: [
          { role: 'system', content: buildSystemPrompt(context) },
          ...messages.slice(-12).map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
      signal: AbortSignal.timeout(45000),
    })

    if (!response.ok) {
      throw new Error(`LLM request failed: ${response.status}`)
    }
    const payload = await response.json()
    const content = payload?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim()) throw new Error('Empty LLM response')
    return { content: content.trim(), source: 'llm' }
  } catch (error) {
    console.warn('[LLM] request failed, falling back to local engine', error)
    const fallback = buildLocalReply(messages, context)
    return {
      content: `${fallback}\n\n（模型接口暂时不可用，以上为本地建议。请检查 VITE_LLM_* 配置。）`,
      source: 'local',
    }
  }
}

/**
 * 训练计划生成接口预留。
 * 当前由本地周期化策略引擎生成，确保离线可用。
 * 接入模型时，可在此处把 profile / 偏好发送给服务端，让模型返回结构化 JSON，
 * 再经过动作风险校验后转换为 TrainingPlan。建议不要把 API Key 放在客户端。
 */
export async function requestPlanGeneration(
  localPlan: TrainingPlan,
): Promise<{ plan: TrainingPlan; source: 'local' | 'llm' }> {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  return { plan: localPlan, source: 'local' }
}

function buildLocalReply(messages: ChatMessage[], context: CoachContext): string {
  const latest = [...messages].reverse().find((m) => m.role === 'user')?.content ?? ''
  const { profile, plan, checkins } = context
  const macros = calcMacros(profile)
  const kcal = calcTargetCalories(profile)
  const today = plan.days[0]
  const avgRpe = checkins.length
    ? (checkins.reduce((sum, item) => sum + item.rpe, 0) / checkins.length).toFixed(1)
    : '—'

  if (/膝|疼|痛|伤|不舒服|替代|半月板/.test(latest)) {
    return [
      `先别硬扛。膝盖不适时，优先排除疼痛来源，训练中把疼痛控制在 2/10 以内。`,
      `• 深蹲可换成箱式深蹲或腿举，减少屈膝末端压力`,
      `• 增加臀桥、蚌式开合，先把髋外展与臀中肌激活`,
      `• 今天暂时去掉跳跃与保加利亚分腿蹲`,
      `如果出现肿胀、卡顿或上下楼明显疼痛，建议先看运动医学科。你的计划里我可以把「${today?.title ?? '今日训练'}」调整为低冲击版本，需要吗？`,
    ].join('\n')
  }

  if (/吃|饮食|热量|蛋白|碳水|晚餐|外卖|营养/.test(latest)) {
    return [
      `按你的档案（${profile.height}cm / ${profile.weight}kg / ${profile.goal}），每日目标约 ${kcal} kcal。`,
      `• 蛋白质 ${macros.protein}g：相当于 3 个掌心大小的鸡胸/鱼虾 + 1 份希腊酸奶`,
      `• 碳水 ${macros.carbs}g：优先放在早餐和训练前后`,
      `• 脂肪 ${macros.fat}g：坚果一小把、烹饪油控制在 25g 内`,
      `• 饮水 ${macros.water}ml，晚餐尽量在睡前 3 小时结束`,
      `你最近体重从 ${checkins.find((c) => c.weight)?.weight ?? profile.weight}kg 小幅波动，属于正常范围。先保证连续 7 天蛋白达标，比继续压热量更重要。`,
    ].join('\n')
  }

  if (/强度|累|恢复|休息|过量|疲劳|睡眠/.test(latest)) {
    return [
      `你最近 ${checkins.length} 次打卡的平均 RPE 是 ${avgRpe}，整体在可控范围。`,
      `• 今天把主训练 RPE 控制在 7，最后一组保留 2 次余力`,
      `• 组间休息比平时多 15 秒，优先保证动作质量`,
      `• 若静息心率比平时高 8 次/分以上，改为 20 分钟坡度走 + 拉伸`,
      `睡眠不足时不要用咖啡因硬顶训练。今晚训练后补 20g 蛋白，睡前 1 小时远离屏幕。`,
    ].join('\n')
  }

  if (/今天|练什么|计划|安排|训练/.test(latest)) {
    return [
      `今天建议完成「${today?.title ?? '全身训练'}」，预计 ${today?.duration ?? 45} 分钟。`,
      ...(today?.exercises.slice(0, 5).map((e) => `• ${e.name} ${e.sets} × ${e.reps}`) ?? []),
      `热身别省，先做 5 分钟动态活动。主训练把 RPE 控制在 7–8，动作标准比加重量重要。训练后记得在「打卡」里记录 RPE 和体重。`,
    ].join('\n')
  }

  const ideal = idealWeightRange(profile.height)
  return [
    `${profile.name}，我看过你的档案了：BMI ${(profile.weight / Math.pow(profile.height / 100, 2)).toFixed(1)}，目标 ${profile.goal}，每周 ${profile.daysPerWeek} 练。`,
    `当前计划是「${plan.title}」，今天安排 ${today?.title ?? '恢复训练'}。`,
    `• 健康体重区间约 ${ideal.min}–${ideal.max}kg，别只盯体重`,
    `• 今日蛋白目标 ${macros.protein}g，饮水 ${macros.water}ml`,
    `• 训练后记录 RPE，连续两次超过 8 就主动减量`,
    `你可以直接问我动作替代、饮食调整或训练强度，我会结合你的打卡记录回答。`,
  ].join('\n')
}
