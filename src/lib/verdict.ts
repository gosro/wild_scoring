import type {
  CategoryKey,
  CategoryScore,
  ImprovementStep,
  ScoreLoss,
  ScoringInput,
  SubScore,
  TrafficLight,
  TriggeredStopFactor,
  UnitEconomics,
  Verdict,
} from '../types/model'
import type { ScoringProfile } from '../types/profile'
import { formatCount, formatMoney, formatPercent, roundUpToTen } from './format'
import { inverseScore } from './interpolate'
import {
  RISK_LABELS,
  RISK_LEVEL_ACCUSATIVE,
  RISK_LEVEL_GENITIVE,
} from './scoring/risk'
import { STOP_FACTOR_ORDER } from './stopFactors'

const ADVANTAGE_MIN_SCORE = 60
const WEAKNESS_MAX_SCORE = 50
const TOP_COUNT = 3
const HOPELESS_GAP = 20
const MIN_TEST_BATCH = 50

const LIGHT_NAMES: Readonly<Record<TrafficLight, string>> = {
  green: 'зелёной',
  yellow: 'жёлтой',
  red: 'красной',
}

interface VerdictContext {
  readonly input: ScoringInput
  readonly profile: ScoringProfile
  readonly categories: readonly CategoryScore[]
  readonly normalizedWeights: Readonly<Record<CategoryKey, number>>
  readonly economics: UnitEconomics
  readonly finalScore: number
  readonly light: TrafficLight
  readonly stopFactors: readonly TriggeredStopFactor[]
  readonly disabledStopFactorIds: readonly number[]
  readonly entryBarrierPenalty: number
}

/**
 * Собирает заключение по детерминированным правилам.
 * Одинаковый ввод и одинаковый профиль всегда дают одинаковый текст.
 */
export function buildVerdict(context: VerdictContext): Verdict {
  const losses = computeLosses(context)

  return {
    recommendation: buildRecommendation(context, losses),
    advantages: buildAdvantages(context),
    weaknesses: buildWeaknesses(context),
    stopFactors: context.stopFactors.map((factor) => factor.text),
    disabledStopFactors: buildDisabledList(context),
    biggestLosses: losses.slice(0, TOP_COUNT),
    ...buildNextColor(context),
    nextStep: buildNextStep(context),
    profileNote: context.profile.builtIn
      ? null
      : `Расчёт выполнен по профилю порогов «${context.profile.name}».`,
  }
}

/**
 * Подпоказатели для списка преимуществ.
 *
 * Отсутствующие риски исключены намеренно: «риск блокировки карточки:
 * отсутствует» формально даёт 100 баллов и обгоняет реальные рыночные
 * показатели, но преимуществом ниши не является — это отсутствие проблемы.
 * В список слабых мест риски по-прежнему попадают: там высокий уровень
 * риска действительно содержательная претензия.
 */
function advantageCandidates(categories: readonly CategoryScore[]): readonly SubScore[] {
  return categories
    .filter((category) => category.key !== 'risk')
    .flatMap((category) => category.subScores)
}

function buildRecommendation(context: VerdictContext, losses: readonly ScoreLoss[]): string {
  const { input, finalScore, light } = context
  const name = input.productName.trim() === '' ? 'Без названия' : input.productName.trim()

  const head = `Ниша «${name}» получила ${Math.round(finalScore)} из 100 и находится в ${LIGHT_NAMES[light]} зоне.`

  if (context.stopFactors.length > 0) {
    const first = context.stopFactors[0]
    const reason = first === undefined ? 'сработал жёсткий стоп-фактор' : first.text.toLowerCase()
    return `${head} Итог красный независимо от балла: ${reason}.`
  }

  const worst = losses[0]
  if (worst === undefined) return head

  const best = [...context.categories].sort((a, b) => b.score - a.score)[0]
  const strongPart =
    best === undefined
      ? ''
      : ` Сильнее всего тянет вверх «${best.label.toLowerCase()}» — ${Math.round(best.score)} баллов.`

  return `${head} Больше всего баллов потеряно на «${worst.label.toLowerCase()}»: ${worst.lostPoints.toFixed(1)} из ${worst.maxPoints.toFixed(0)} возможных.${strongPart}`
}

function buildAdvantages(context: VerdictContext): readonly string[] {
  const candidates = advantageCandidates(context.categories)
    .filter((sub) => sub.score !== null && sub.score >= ADVANTAGE_MIN_SCORE)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, TOP_COUNT)
    .map((sub) => sub.advantageText)

  if (candidates.length < TOP_COUNT) {
    return [...candidates, 'Явных преимуществ меньше трёх.']
  }

  return candidates
}

/**
 * Слабые места. Список смешивается намеренно: у рисков уровень «средний»
 * даёт 33 балла и вытесняет показатели рынка и конкуренции, из-за чего
 * все три пункта оказывались рисками, а провал по конкуренции не попадал
 * в текст. Поэтому сначала берутся худшие метрики, затем худшие риски.
 */
function buildWeaknesses(context: VerdictContext): readonly string[] {
  const byScore = (a: SubScore, b: SubScore): number => (a.score ?? 0) - (b.score ?? 0)
  const isWeak = (sub: SubScore): boolean =>
    sub.score !== null && sub.score <= WEAKNESS_MAX_SCORE

  const metrics = context.categories
    .filter((category) => category.key !== 'risk')
    .flatMap((category) => category.subScores)
    .filter(isWeak)
    .sort(byScore)

  const risks = context.categories
    .filter((category) => category.key === 'risk')
    .flatMap((category) => category.subScores)
    .filter(isWeak)
    .sort(byScore)

  // Не больше двух рисков из трёх пунктов. Итог не пересортировывается
  // по баллу: у всех рисков уровня «высокий» балл 0, и сортировка снова
  // вытеснила бы метрики, отменив квоту.
  const maxRisks = Math.min(risks.length, TOP_COUNT - 1)
  const metricQuota = TOP_COUNT - maxRisks

  const chosen = [...metrics.slice(0, metricQuota), ...risks.slice(0, maxRisks)]

  // Если метрик не хватило, добираем рисками до трёх пунктов.
  const filled =
    chosen.length < TOP_COUNT
      ? [...chosen, ...risks.slice(maxRisks, maxRisks + (TOP_COUNT - chosen.length))]
      : chosen

  if (filled.length === 0) {
    return ['Критичных слабых мест не выявлено.']
  }

  return filled.slice(0, TOP_COUNT).map((sub) => sub.weaknessText)
}

function buildDisabledList(context: VerdictContext): readonly string[] {
  if (context.disabledStopFactorIds.length === 0) return []

  const numbers = STOP_FACTOR_ORDER.filter((entry) =>
    context.disabledStopFactorIds.includes(entry.id),
  )
    .map((entry) => `№${entry.id}`)
    .join(', ')

  return [`Отключены стоп-факторы: ${numbers}`]
}

/** Потеря в баллах итога по каждой оценке: (100 − оценка) × вес. */
function computeLosses(context: VerdictContext): readonly ScoreLoss[] {
  return context.categories
    .map((category) => {
      const weight = (context.normalizedWeights[category.key] ?? 0) / 100
      return {
        key: category.key,
        label: category.label,
        lostPoints: (100 - category.score) * weight,
        maxPoints: 100 * weight,
      }
    })
    .sort((a, b) => b.lostPoints - a.lostPoints)
}

interface NextColorResult {
  readonly nextColorGap: number | null
  readonly nextColorSteps: readonly ImprovementStep[]
  readonly nextColorNote: string | null
}

/**
 * Считает численно, что нужно изменить для перехода на следующий цвет:
 * обратным ходом по контрольным точкам, а не общими словами.
 */
function buildNextColor(context: VerdictContext): NextColorResult {
  const { light, finalScore, profile } = context

  if (light === 'green') {
    return {
      nextColorGap: null,
      nextColorSteps: [],
      nextColorNote: 'Ниша уже в зелёной зоне — цель достигнута.',
    }
  }

  if (context.stopFactors.length > 0) {
    return {
      nextColorGap: null,
      nextColorSteps: [],
      nextColorNote:
        'Пока сработан хотя бы один стоп-фактор, цвет остаётся красным независимо от балла. Сначала снимите стоп-факторы из списка выше.',
    }
  }

  const target = light === 'red' ? profile.trafficLight.yellowFrom : profile.trafficLight.greenFrom
  const targetName = light === 'red' ? 'жёлтую' : 'зелёную'
  const gap = target - finalScore

  if (gap <= 0) {
    return { nextColorGap: null, nextColorSteps: [], nextColorNote: null }
  }

  if (gap > HOPELESS_GAP) {
    return {
      nextColorGap: gap,
      nextColorSteps: [],
      nextColorNote: `До ${targetName} зоны не хватает ${gap.toFixed(1)} балла. Разрыв слишком велик, точечные правки не помогут — нужен другой товар или другая закупочная цена.`,
    }
  }

  const steps = collectSteps(context, gap)

  return {
    nextColorGap: gap,
    nextColorSteps: steps,
    nextColorNote:
      steps.length === 0
        ? `До ${targetName} зоны не хватает ${gap.toFixed(1)} балла, но простых способов добрать их не видно — пересчитайте закупку или выберите более свободную нишу.`
        : `Для перехода в ${targetName} зону нужно +${gap.toFixed(1)} балла.`,
  }
}

/** Набирает конкретные шаги, пока их суммарный вклад не покроет разрыв. */
function collectSteps(context: VerdictContext, gap: number): readonly ImprovementStep[] {
  const candidates = [
    ...buildMarginSteps(context),
    ...buildAdSteps(context),
    ...buildRiskSteps(context),
    ...buildDifferentiatorStep(context),
  ].sort((a, b) => b.gain - a.gain)

  const chosen: ImprovementStep[] = []
  let accumulated = 0

  for (const step of candidates) {
    if (accumulated >= gap) break
    if (step.gain <= 0.05) continue
    chosen.push(step)
    accumulated += step.gain
  }

  return chosen
}

/**
 * Насколько нужно поднять прибыль с единицы, чтобы добрать баллы
 * по маржинальности. Считается обратным ходом через контрольные точки.
 */
function buildMarginSteps(context: VerdictContext): readonly ImprovementStep[] {
  const { economics, profile, normalizedWeights } = context

  const margin = economics.marginPercent
  const price = economics.revenuePerSale
  const profit = economics.netProfitPerUnit
  if (margin === null || price === null || profit === null) return []

  const config = profile.economy.metrics.marginPercent
  const currentScore = scoreOf(margin, config.points)
  if (currentScore === null || currentScore >= 100) return []

  const economyWeight = (normalizedWeights.economy ?? 0) / 100
  const subWeight = subWeightShare(context, 'economy', 'marginPercent')
  if (economyWeight === 0 || subWeight === 0) return []

  // Целимся в следующую заметную ступень: +20 баллов подпоказателя.
  const targetSubScore = Math.min(100, currentScore + 20)
  const targetMargin = inverseScore(targetSubScore, config.points)
  if (targetMargin === null || targetMargin <= margin) return []

  const targetProfit = (targetMargin / 100) * price
  const deltaProfit = targetProfit - profit
  if (deltaProfit <= 0) return []

  const gain = (targetSubScore - currentScore) * subWeight * economyWeight

  return [
    {
      text: `Поднять прибыль с единицы на ${formatMoney(deltaProfit)} — маржа вырастет с ${formatPercent(margin)} до ${formatPercent(targetMargin)}`,
      gain,
    },
  ]
}

/** Снижение рекламного расхода на единицу — самый управляемый рычаг. */
function buildAdSteps(context: VerdictContext): readonly ImprovementStep[] {
  const { economics, profile, normalizedWeights } = context

  const adPerSale = economics.adPerSale
  const margin = economics.marginPercent
  const price = economics.revenuePerSale
  if (adPerSale === null || adPerSale <= 0 || margin === null || price === null) return []

  const config = profile.economy.metrics.marginPercent
  const currentScore = scoreOf(margin, config.points)
  if (currentScore === null || currentScore >= 100) return []

  // Реалистичный шаг: срезать треть рекламного расхода.
  const cut = adPerSale / 3
  const newMargin = margin + (cut / price) * 100
  const newScore = scoreOf(newMargin, config.points)
  if (newScore === null || newScore <= currentScore) return []

  const economyWeight = (normalizedWeights.economy ?? 0) / 100
  const subWeight = subWeightShare(context, 'economy', 'marginPercent')
  const gain = (newScore - currentScore) * subWeight * economyWeight

  return [
    {
      text: `Снизить рекламный расход на единицу на ${formatMoney(cut)} (с ${formatMoney(adPerSale)} до ${formatMoney(adPerSale - cut)})`,
      gain,
    },
  ]
}

/** Какие риски понизить на один уровень и сколько это даст баллов. */
function buildRiskSteps(context: VerdictContext): readonly ImprovementStep[] {
  const { input, profile, normalizedWeights } = context

  const riskWeight = (normalizedWeights.risk ?? 0) / 100
  if (riskWeight === 0) return []

  const multipliers = profile.risk.multipliers
  const totalMultiplier = Object.values(multipliers).reduce((sum, value) => sum + value, 0)
  if (totalMultiplier === 0) return []

  const maxPenalty = 3 * totalMultiplier

  return Object.entries(input.risks)
    .filter(([, level]) => level === 'high' || level === 'medium')
    .map(([key, level]) => {
      const multiplier = multipliers[key as keyof typeof multipliers] ?? 0
      const nextLevel = level === 'high' ? 'medium' : 'low'
      // Понижение на один уровень снимает один множитель из штрафа.
      const scoreGain = (multiplier / maxPenalty) * 100
      const label = RISK_LABELS[key as keyof typeof RISK_LABELS] ?? key

      // «со среднего», но «с высокого» — предлог зависит от следующего слова.
      const preposition = RISK_LEVEL_GENITIVE[level].startsWith('с') ? 'со' : 'с'

      return {
        text: `Понизить «${label.toLowerCase()}» ${preposition} ${RISK_LEVEL_GENITIVE[level]} на ${RISK_LEVEL_ACCUSATIVE[nextLevel]}`,
        gain: scoreGain * riskWeight,
      }
    })
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 2)
}

/** Отличие от ТОП-10 — единственный шаг с фиксированным вкладом. */
function buildDifferentiatorStep(context: VerdictContext): readonly ImprovementStep[] {
  const { input, profile, normalizedWeights } = context

  const penalty = profile.improvement.noDifferentiatorPenalty
  if (!penalty.enabled || input.hasClearDifferentiator) return []

  const weight = (normalizedWeights.improvement ?? 0) / 100
  const gain = Math.abs(penalty.delta) * weight

  return [
    {
      text: 'Найти и вынести на первое фото понятное отличие от товаров из ТОП-10',
      gain,
    },
  ]
}

function scoreOf(
  value: number,
  points: readonly { value: number; score: number }[],
): number | null {
  const sorted = [...points].sort((a, b) => a.value - b.value)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (first === undefined || last === undefined) return null

  if (value <= first.value) return first.score
  if (value >= last.value) return last.score

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const lower = sorted[i]
    const upper = sorted[i + 1]
    if (lower === undefined || upper === undefined) continue
    if (value < lower.value || value > upper.value) continue

    const span = upper.value - lower.value
    if (span === 0) return upper.score

    return lower.score + ((value - lower.value) / span) * (upper.score - lower.score)
  }

  return last.score
}

/** Доля веса подпоказателя внутри его оценки после нормализации. */
function subWeightShare(
  context: VerdictContext,
  categoryKey: CategoryKey,
  subKey: string,
): number {
  const category = context.categories.find((item) => item.key === categoryKey)
  if (category === undefined) return 0

  const usable = category.subScores.filter((sub) => sub.score !== null && sub.weight > 0)
  const totalWeight = usable.reduce((sum, sub) => sum + sub.weight, 0)
  if (totalWeight === 0) return 0

  const target = usable.find((sub) => sub.key === subKey)
  if (target === undefined) return 0

  return target.weight / totalWeight
}

function buildNextStep(context: VerdictContext): string {
  const { light, economics, input, stopFactors } = context

  const economyStop = stopFactors.some((factor) =>
    ['nonPositiveProfit', 'lowMargin', 'lowRoi', 'priceBelowViable', 'breakEvenAbovePlan'].includes(
      factor.key,
    ),
  )

  if (light === 'red' && economyStop) {
    const cost = economics.goodsCostPerSale
    const price = economics.revenuePerSale
    return `Пересогласуйте закупочную цену или найдите другого поставщика. При текущей себестоимости товара ${formatMoney(cost)} и цене ${formatMoney(price)} юнит-экономика не сходится.`
  }

  const competitionStop = stopFactors.some((factor) =>
    ['top10Monopoly', 'noNewcomers'].includes(factor.key),
  )

  if (light === 'red' && competitionStop) {
    return 'Ищите более узкую подкатегорию или другой товар: ниша закрыта для новых игроков.'
  }

  if (light === 'red') {
    return 'Пересчитайте юнит-экономику с другой закупочной ценой или подберите нишу с меньшей концентрацией продаж.'
  }

  const batch = computeTestBatch(economics.breakEvenUnits, input.economics.plannedMonthlySales)

  if (light === 'yellow') {
    return `Рассчитайте тестовую партию на ${formatCount(batch)} единиц и проверьте гипотезу до основной закупки.`
  }

  return `Закажите тестовую партию ${formatCount(batch)} единиц и образец у поставщика для проверки качества до основной закупки.`
}

/**
 * Размер тестовой партии: не меньше минимума, не больше месячного плана,
 * округлён до десятков вверх.
 */
function computeTestBatch(breakEvenUnits: number | null, plannedSales: number | null): number {
  const base = Math.max(breakEvenUnits ?? MIN_TEST_BATCH, MIN_TEST_BATCH)
  const rounded = roundUpToTen(base)

  if (plannedSales === null || plannedSales <= 0) return rounded

  return Math.min(rounded, roundUpToTen(plannedSales))
}
