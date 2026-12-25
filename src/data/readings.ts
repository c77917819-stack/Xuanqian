import type { Category, Stick } from '../types'

const CATEGORY_LABEL: Record<Category, string> = {
  love: 'love and bonds',
  career: 'work and vocation',
  wealth: 'resources and money',
  health: 'health and vitality',
  study: 'study and exams',
}

const CATEGORY_LENS: Record<Category, { favor: string; caution: string; practice: string }> = {
  love: {
    favor: 'Speak plainly, keep one promise, and let warmth be visible rather than guessed.',
    caution: 'Do not test the other person with silence or a dramatic ultimatum.',
    practice: 'Offer one honest conversation this week, then listen longer than you speak.',
  },
  career: {
    favor: 'Put the unfinished piece of work where others can see its progress.',
    caution: 'Avoid a flashy move meant only to prove speed.',
    practice: 'Finish one concrete deliverable before opening a new front.',
  },
  wealth: {
    favor: 'Protect what already flows in, and write the numbers down.',
    caution: 'Do not spend to soothe anxiety or to impress a room.',
    practice: 'Review one recurring cost and one delayed payment before the week ends.',
  },
  health: {
    favor: 'Restore rhythm: sleep, warm food, and a walk that does not become a contest.',
    caution: 'Do not ignore a signal, and do not self-diagnose from a fortune stick.',
    practice: 'Choose one gentle habit you can keep for seven days. Seek a qualified clinician for symptoms.',
  },
  study: {
    favor: 'Return to the page you have been avoiding and stay with it.',
    caution: 'Do not confuse collecting materials with actually practicing.',
    practice: 'Study one section, then recall it from memory without looking.',
  },
}

const LEVEL_TONE: Record<Stick['level'], string> = {
  上上: 'The lot is wide open. Momentum is already turning in your favor if you act cleanly.',
  上吉: 'The lot is favorable. A door is unlocked; you still need to walk through it.',
  中吉: 'The lot is quietly good. Progress comes through sincerity and one well-kept effort.',
  中平: 'The lot is even. Neither rush nor retreat is required — steadiness is the reading.',
  下: 'The lot asks for caution. Force will tangle the thread; pause will show the knot.',
  下下: 'The lot is wintry. Conserve strength, reduce risk, and wait for a clearer season.',
}

export function categoryLabel(category: Category): string {
  return CATEGORY_LABEL[category]
}

export function buildReading(stick: Stick, category: Category, question: string) {
  const lens = CATEGORY_LENS[category]
  const trimmed = question.trim() || 'the matter on your mind'
  return {
    headline: `${stick.level} · ${stick.titleEn}`,
    overview: `${LEVEL_TONE[stick.level]} This draw is read through ${CATEGORY_LABEL[category]}. The image of the lot is ${stick.essence}.`,
    answer: `You asked: “${trimmed}”. The poem does not issue a courtroom verdict. It sets a weather. For this question, the weather is ${stick.essence}. If the level is favorable, take the next honest step. If the level is cautious, shrink the step until it is safe.`,
    guidance: lens.favor,
    caution: lens.caution,
    practice: lens.practice,
    timing:
      stick.level === '上上' || stick.level === '上吉'
        ? 'Timing favors movement within the next cycle of days, after one clear conversation or one clear plan.'
        : stick.level === '中吉' || stick.level === '中平'
          ? 'Timing is gradual. Measure progress by the week, not by the hour.'
          : 'Timing asks you to wait until facts, health, or tempers are steadier. Revisit the question after rest.',
  }
}

export function buildFollowUp(stick: Stick, original: string, followUp: string): string {
  const asked = followUp.trim() || 'the next step'
  return `The lot ${stick.number} (${stick.level}, ${stick.titleEn}) still holds the image of ${stick.essence}. You first asked about “${original.trim()}”. On the follow-up — “${asked}” — keep the same weather: ${LEVEL_TONE[stick.level]} Choose the smaller sincere action over a larger anxious one. This note is entertainment, not professional advice.`
}

export const CATEGORIES: { id: Category; label: string; hint: string }[] = [
  { id: 'love', label: 'Love', hint: 'Bonds, reunion, the heart' },
  { id: 'career', label: 'Career', hint: 'Work, vocation, reputation' },
  { id: 'wealth', label: 'Wealth', hint: 'Resources, trade, security' },
  { id: 'health', label: 'Health', hint: 'Vitality, rest, recovery' },
  { id: 'study', label: 'Study', hint: 'Learning, exams, craft' },
]

const CATEGORY_LABEL_ZH: Record<Category, string> = {
  love: '情缘',
  career: '事业',
  wealth: '财运',
  health: '健康',
  study: '学业',
}

const CATEGORY_LENS_ZH: Record<Category, { favor: string; caution: string; practice: string }> = {
  love: {
    favor: '把话说清楚，守住一个承诺，让暖意看得见，而不是靠猜。',
    caution: '不要用沉默或激烈的最后通牒去试探对方。',
    practice: '这一周进行一次坦诚的交谈，并且听得比说得多。',
  },
  career: {
    favor: '把尚未完成的那部分工作放到别人看得见进展的地方。',
    caution: '不要只为证明速度而做出花哨的举动。',
    practice: '先完成一件具体的交付，再开辟新的战线。',
  },
  wealth: {
    favor: '守住已经流入的部分，并把数字记下来。',
    caution: '不要为了缓解焦虑或在人前撑场面而花钱。',
    practice: '在本周结束前，检查一项固定开支和一笔拖延的付款。',
  },
  health: {
    favor: '恢复节律：睡眠、温热的饮食，以及一段不求较量的散步。',
    caution: '不要忽视身体的信号，也不要凭一支籤自行诊断。',
    practice: '选一个能坚持七天的温和习惯。若有症状，请寻求合格的医师。',
  },
  study: {
    favor: '回到那一页一直回避的内容，并停留在那里。',
    caution: '不要把收集资料当成真正的练习。',
    practice: '学完一个部分，然后不看书，凭记忆复述一遍。',
  },
}

const LEVEL_TONE_ZH: Record<Stick['level'], string> = {
  上上: '此籤大为开阔。若行事干净利落，势头已在向你这边转。',
  上吉: '此籤吉利。门已经打开，仍需你自己走进去。',
  中吉: '此籤平和而吉。进展来自诚意和一件坚持做好的事。',
  中平: '此籤平稳。不必急进，也不必退避，稳当便是解读。',
  下: '此籤提醒谨慎。强求会让线头缠乱，停一停才能看见结在哪里。',
  下下: '此籤如冬。保存气力，减少风险，等待更清楚的时节。',
}

export function buildReadingZh(stick: Stick, category: Category, question: string) {
  const lens = CATEGORY_LENS_ZH[category]
  const trimmed = question.trim() || '你心中所问之事'
  return {
    headline: `${stick.level} · ${stick.title}`,
    overview: `${LEVEL_TONE_ZH[stick.level]}此番从${CATEGORY_LABEL_ZH[category]}来看。此籤的意象是${stick.essenceZh}。`,
    answer: `你问的是：“${trimmed}”。籤诗不作判词，只给出一种气象。对此问而言，这种气象是${stick.essenceZh}。若籤等偏吉，就迈出下一步踏实的行动。若籤等偏慎，就把步子缩小，直到稳妥为止。`,
    guidance: lens.favor,
    caution: lens.caution,
    practice: lens.practice,
    timing:
      stick.level === '上上' || stick.level === '上吉'
        ? '时机利于在接下来的一段日子里行动，前提是先有一次清楚的交谈或一个清楚的计划。'
        : stick.level === '中吉' || stick.level === '中平'
          ? '时机是渐进的。用一周来衡量进展，而不是用一个时辰。'
          : '时机要求你等到事实、身体或情绪更稳一些。休息之后再回头看这个问题。',
  }
}

export function buildFollowUpZh(stick: Stick, original: string, followUp: string): string {
  const asked = followUp.trim() || '下一步'
  return `第 ${stick.number} 籤（${stick.level}，${stick.title}）仍带着${stick.essenceZh}的意象。你先前问的是“${original.trim()}”。关于追问“${asked}”，仍是同一种气象：${LEVEL_TONE_ZH[stick.level]}选择较小而诚恳的行动，胜过较大而焦虑的举动。此说明仅供娱乐，不构成专业建议。`
}
