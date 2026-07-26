import type {
  CategoryScore,
  ScoringInput,
  ScoringResult,
  TrafficLight,
} from '../../types/model'
import type { ScoringProfile } from '../../types/profile'
import {
  computeCapacityForNewcomer,
  computeCompetitionDerived,
  computeMarketDerived,
} from '../derived'
import { clamp } from '../interpolate'
import { categoryWeightSum, normalizeWeights } from '../profile/normalize'
import { evaluateStopFactors } from '../stopFactors'
import { computeUnitEconomics } from '../unitEconomics'
import { buildVerdict } from '../verdict'
import { scoreCompetition } from './competition'
import { scoreEconomy } from './economy'
import { scoreImprovement } from './improvement'
import { scoreMarket } from './market'
import { scoreRisk } from './risk'
import { computeEntryBarrierPenalty, scoreScalability } from './scalability'

/**
 * Полный расчёт. Все пороги берутся из переданного профиля:
 * функция, читающая порог из импортированной константы, продолжила бы
 * считать по старым числам при переключении профиля.
 */
export function computeScoring(input: ScoringInput, profile: ScoringProfile): ScoringResult {
  const marketDerivedBase = computeMarketDerived(input.market)
  const capacityForNewcomer = computeCapacityForNewcomer(input.market, input.competition)
  const marketDerived = { ...marketDerivedBase, capacityForNewcomer }

  const competitionDerived = computeCompetitionDerived(input.competition, input.market)

  const economics = computeUnitEconomics(input.economics, input.scheme, input.taxSystem)

  const categories: readonly CategoryScore[] = [
    scoreMarket(input.market, marketDerived, profile),
    scoreCompetition(input.competition, competitionDerived, marketDerived, profile),
    scoreEconomy(economics, input.economics, input.market, profile),
    scoreRisk(input.risks, input.economics, profile),
    scoreImprovement(input.improvements, input.hasClearDifferentiator, profile),
    scoreScalability(
      input.barriers,
      input.improvements,
      input.economics,
      capacityForNewcomer,
      profile,
    ),
  ]

  // Веса нормализуются, чтобы сумма, не равная 100%, не искажала масштаб балла.
  const weightSum = categoryWeightSum(profile.categoryWeights)
  const normalized = normalizeWeights(profile.categoryWeights)

  const rawScore = categories.reduce(
    (sum, category) => sum + category.score * ((normalized[category.key] ?? 0) / 100),
    0,
  )

  const entryBarrierPenalty = computeEntryBarrierPenalty(input.barriers, profile)
  const finalScore = clamp(rawScore - entryBarrierPenalty)

  const stopFactorResult = evaluateStopFactors(
    {
      economics,
      economicsInput: input.economics,
      competition: input.competition,
      market: input.market,
      risks: input.risks,
    },
    profile,
  )

  const { light, cappedByWeakBlock } = resolveTrafficLight(
    finalScore,
    categories,
    stopFactorResult.triggered.length > 0,
    profile,
  )

  const verdict = buildVerdict({
    input,
    profile,
    categories,
    normalizedWeights: normalized,
    economics,
    finalScore,
    light,
    stopFactors: stopFactorResult.triggered,
    disabledStopFactorIds: stopFactorResult.disabledIds,
    entryBarrierPenalty,
  })

  return {
    input,
    profileName: profile.name,
    marketDerived,
    competitionDerived,
    economics,
    categories,
    entryBarrierPenalty,
    rawScore,
    finalScore,
    light,
    lightCappedByWeakBlock: cappedByWeakBlock,
    stopFactors: stopFactorResult.triggered,
    disabledStopFactorIds: stopFactorResult.disabledIds,
    weightsWereNormalized: !weightSum.isNormalized,
    verdict,
  }
}

interface TrafficLightResolution {
  readonly light: TrafficLight
  readonly cappedByWeakBlock: boolean
}

/**
 * Светофор. Стоп-фактор даёт красный независимо от балла.
 * Провальная частная оценка запрещает зелёный: один провальный блок
 * нельзя компенсировать остальными.
 */
function resolveTrafficLight(
  finalScore: number,
  categories: readonly CategoryScore[],
  hasStopFactor: boolean,
  profile: ScoringProfile,
): TrafficLightResolution {
  if (hasStopFactor) return { light: 'red', cappedByWeakBlock: false }

  const config = profile.trafficLight

  const byScore: TrafficLight =
    finalScore >= config.greenFrom ? 'green' : finalScore >= config.yellowFrom ? 'yellow' : 'red'

  const hasWeakBlock =
    config.weakBlockThreshold > 0 &&
    categories.some((category) => category.score < config.weakBlockThreshold)

  if (byScore === 'green' && hasWeakBlock) {
    return { light: 'yellow', cappedByWeakBlock: true }
  }

  return { light: byScore, cappedByWeakBlock: false }
}

export const TRAFFIC_LIGHT_TEXTS: Readonly<Record<TrafficLight, string>> = {
  green:
    'Ниша выглядит перспективной. Экономика и рыночные показатели позволяют рассматривать запуск. Перед закупкой основной партии проверьте гипотезу тестовой партией.',
  yellow:
    'Ниша имеет потенциал, но содержит существенные риски. Требуется улучшить слабые показатели или начать с минимальной тестовой партии.',
  red: 'Вход в нишу в текущих условиях не рекомендуется. Экономика, конкуренция или товарные риски не обеспечивают достаточного запаса прочности.',
}

export const TRAFFIC_LIGHT_LABELS: Readonly<Record<TrafficLight, string>> = {
  green: 'Зелёная зона',
  yellow: 'Жёлтая зона',
  red: 'Красная зона',
}
