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
