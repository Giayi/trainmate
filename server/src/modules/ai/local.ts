import { calcMacros, calcTargetCalories, type CheckinMetric, type FitnessProfile } from '../../lib/fitness'

export interface AIContext {
  profile: (FitnessProfile & { name: string }) | null
  planTitle: string
  planDays: string[]
  checkins: CheckinMetric[]
}

export function buildSystemPrompt(context: AIContext): string {
  const profile = context.profile
  const macros = profile ? calcMacros(profile) : null
  const calories = profile ? calcTargetCalories(profile) : null
  const recent = context.checkins.slice(0, 7).map((item) => {
    const date = item.date instanceof Date ? item.date.toISOString().slice(0, 10) : item.date
    return `${date}: RPE ${item.rpe}, 体重 ${item.weight ?? '-'}kg, 训练 ${item.duration ?? 0} 分钟`
  })

  return `你是「练伴 TRAINMATE」的 AI 健身教练，名字叫「小燃」。
你专业、具体、有温度，不贩卖焦虑，不承诺速成，不提供医疗诊断、用药或极端节食建议。
回答控制在 220–380 个中文字符，优先给出可执行的组数、次数、RPE 或替代动作。
用户出现急性疼痛、肿胀、胸闷、晕厥或其他危险症状时，应建议立即停止训练并就医。

用户档案：${profile ? JSON.stringify(profile) : '尚未填写'}
当前计划：${context.planTitle || '尚未生成'}
训练日：${context.planDays.join('、') || '暂无'}
营养目标：${calories && macros ? `${calories} kcal，蛋白质 ${macros.protein}g，碳水 ${macros.carbs}g，脂肪 ${macros.fat}g，饮水 ${macros.water}ml` : '暂无'}
最近打卡：${recent.join('\n') || '暂无'}`
}

export function buildLocalReply(content: string, context: AIContext): string {
  const profile = context.profile
  const calories = profile ? calcTargetCalories(profile) : null
  const macros = profile ? calcMacros(profile) : null
  const averageRpe = context.checkins.length
    ? (context.checkins.reduce((sum, item) => sum + item.rpe, 0) / context.checkins.length).toFixed(1)
    : '—'

  if (/膝|疼|痛|伤|不舒服|替代|半月板/.test(content)) {
    return '先别硬扛。出现明显疼痛、肿胀或卡顿时请停止训练并咨询医生。\n• 深蹲可改为箱式深蹲或腿举，减少屈膝末端压力\n• 增加臀桥、蚌式开合，先改善髋部控制\n• 今天去掉跳跃和高冲击动作\n如果疼痛持续或影响上下楼，建议先做运动医学评估。'
  }

  if (/吃|饮食|热量|蛋白|碳水|晚餐|外卖|营养/.test(content)) {
    return profile && calories && macros
      ? `按你的档案，每日目标约 ${calories} kcal。\n• 蛋白质 ${macros.protein}g：优先分配到三餐和训练后\n• 碳水 ${macros.carbs}g：优先放在早餐和训练前后\n• 脂肪 ${macros.fat}g：坚果、鱼油和烹饪油适量\n• 饮水 ${macros.water}ml\n先保证连续 7 天蛋白达标，不要继续盲目压低热量。`
      : '先记录三餐和饮水量，再根据身高、体重、目标和训练频率计算热量。饮食建议以均衡、可持续为原则，不采用极端节食。'
  }

  if (/强度|累|恢复|休息|过量|疲劳|睡眠/.test(content)) {
    return `你最近 ${context.checkins.length} 次打卡的平均 RPE 是 ${averageRpe}。\n• 主训练 RPE 控制在 7，最后一组保留约 2 次余力\n• 睡眠不足时组间休息增加 15–30 秒\n• 若连续两次 RPE 超过 8，下次训练容量降低 10%\n不要用咖啡因硬顶疲劳训练。`
  }

  if (/今天|练什么|计划|安排|训练/.test(content)) {
    return `今天可以安排「${context.planDays[0] ?? '全身基础训练'}」。\n• 先完成 5 分钟动态热身\n• 主训练以动作质量优先，RPE 控制在 7–8\n• 训练后记录 RPE、时长和身体感受\n如果当前计划与你的恢复状态冲突，应主动降低强度。`
  }

  return profile
    ? `${profile.name}，你的目标是${profile.goal}，每周计划训练 ${profile.daysPerWeek} 次。先保证睡眠、蛋白摄入和训练记录连续，再逐步增加训练量。你可以问我动作替代、饮食调整或训练强度。`
    : '建议先填写身体档案并生成训练计划，这样我才能结合你的目标、器械条件和伤病限制给出具体建议。'
}
