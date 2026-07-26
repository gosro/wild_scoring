import type {
  AppliedModifier,
  CategoryScore,
  MarketDerived,
  MarketInput,
  SubScore,
} from '../../types/model'
import type { ScoringProfile } from '../../types/profile'
import { formatCount, formatMoney, formatPercent } from '../format'
import { clamp, score, weightedAverage } from '../interpolate'

/**
 * Оценка рынка. Все пороги читаются из переданного профиля —
 * никаких зашитых чисел, иначе переключение профиля не сработает.
 */
export function scoreMarket(
  market: MarketInput,
  derived: MarketDerived,
  profile: ScoringProfile,
): CategoryScore {
  const config = profile.market
  const metrics = config.metrics

  const subScores: readonly SubScore[] = [
    {
      key: 'nicheRevenue',
      label: 'Оборот ниши',
      value: market.nicheRevenue,
      formattedValue: `${formatMoney(market.nicheRevenue)} в месяц`,
      score: score(market.nicheRevenue, metrics.nicheRevenue.points),
      weight: metrics.nicheRevenue.weight,
      advantageText: `Крупный рынок: оборот ниши ${formatMoney(market.nicheRevenue)} в месяц`,
      weaknessText: `Малый объём рынка: оборот ниши всего ${formatMoney(market.nicheRevenue)} в месяц`,
    },
    {
      key: 'growth12m',
      label: 'Рост ниши за 12 месяцев',
      value: market.growth12m,
      formattedValue: formatPercent(market.growth12m),
      score: score(market.growth12m, metrics.growth12m.points),
      weight: metrics.growth12m.weight,
      advantageText: `Рынок растёт: ${formatPercent(market.growth12m)} за 12 месяцев`,
      weaknessText: `Динамика рынка ${formatPercent(market.growth12m)} за 12 месяцев`,
    },
    {
      key: 'revenuePerCard',
      label: 'Оборот на карточку',
      value: derived.revenuePerCard,
      formattedValue: `${formatMoney(derived.revenuePerCard)} в месяц`,
      score: score(derived.revenuePerCard, metrics.revenuePerCard.points),
      weight: metrics.revenuePerCard.weight,
      advantageText: `Высокий оборот на карточку: ${formatMoney(derived.revenuePerCard)} в месяц`,
      weaknessText: `Низкий оборот на карточку: ${formatMoney(derived.revenuePerCard)} в месяц`,
    },
    {
      key: 'salesPerCard',
      label: 'Продажи на карточку',
      value: derived.salesPerCard,
      formattedValue: `${formatCount(derived.salesPerCard)} шт в месяц`,
      score: score(derived.salesPerCard, metrics.salesPerCard.points),
      weight: metrics.salesPerCard.weight,
      advantageText: `Хороший спрос на карточку: ${formatCount(derived.salesPerCard)} продаж в месяц`,
      weaknessText: `Слабый спрос на карточку: ${formatCount(derived.salesPerCard)} продаж в месяц`,
    },
    {
      key: 'cardsWithSalesShare',
      label: 'Доля карточек с продажами',
      value: derived.cardsWithSalesShare,
      formattedValue: formatPercent(derived.cardsWithSalesShare),
      score: score(derived.cardsWithSalesShare, metrics.cardsWithSalesShare.points),
      weight: metrics.cardsWithSalesShare.weight,
      advantageText: `Спрос распределён широко: продажи есть у ${formatPercent(derived.cardsWithSalesShare)} карточек`,
      weaknessText: `Продажи есть только у ${formatPercent(derived.cardsWithSalesShare)} карточек — остальные висят мёртвым грузом`,
    },
  ]

  const base = weightedAverage(subScores)
  const modifiers = collectModifiers(derived, profile)
  const total = modifiers.reduce((sum, modifier) => sum + modifier.delta, base)

  return {
    key: 'market',
    label: 'Рынок',
    score: clamp(total),
    weight: profile.categoryWeights.market,
    subScores,
    modifiers,
  }
}

/**
 * Модификатор упущенной выручки: высокий out-of-stock в нише означает
 * неудовлетворённый спрос, то есть место для нового игрока.
 */
function collectModifiers(
  derived: MarketDerived,
  profile: ScoringProfile,
): readonly AppliedModifier[] {
  const bonus = profile.market.lostRevenueBonus
  const share = derived.lostRevenueShare

  if (!bonus.enabled || share === null) return []

  if (share >= bonus.threshold2) {
    return [
      {
        key: 'lostRevenueHigh',
        label: `Упущенная выручка ниши ${formatPercent(share)} — сильный неудовлетворённый спрос`,
        delta: bonus.delta2,
      },
    ]
  }

  if (share >= bonus.threshold) {
    return [
      {
        key: 'lostRevenue',
        label: `Упущенная выручка ниши ${formatPercent(share)} — есть неудовлетворённый спрос`,
        delta: bonus.delta,
      },
    ]
  }

  return []
}
