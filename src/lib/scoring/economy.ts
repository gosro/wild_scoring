import type {
  AppliedModifier,
  CategoryScore,
  EconomicsInput,
  MarketInput,
  SubScore,
  UnitEconomics,
} from '../../types/model'
import type { ScoringProfile } from '../../types/profile'
import { formatCount, formatMoney, formatPercent } from '../format'
import { clamp, safeDivide, score, weightedAverage } from '../interpolate'

/** Оценка экономики. Самый весомый блок: 30% итога по умолчанию. */
export function scoreEconomy(
  economics: UnitEconomics,
  economicsInput: EconomicsInput,
  market: MarketInput,
  profile: ScoringProfile,
): CategoryScore {
  const config = profile.economy
  const metrics = config.metrics

  const subScores: readonly SubScore[] = [
    {
      key: 'marginPercent',
      label: 'Маржинальность',
      value: economics.marginPercent,
      formattedValue: formatPercent(economics.marginPercent),
      score: score(economics.marginPercent, metrics.marginPercent.points),
      weight: metrics.marginPercent.weight,
      advantageText: `Хорошая маржинальность: ${formatPercent(economics.marginPercent)}`,
      weaknessText: `Низкая маржинальность: ${formatPercent(economics.marginPercent)}`,
    },
    {
      key: 'roiPercent',
      label: 'ROI за месяц',
      value: economics.roiPercent,
      formattedValue: formatPercent(economics.roiPercent),
      score: score(economics.roiPercent, metrics.roiPercent.points),
      weight: metrics.roiPercent.weight,
      advantageText: `Высокая отдача на вложения: ROI ${formatPercent(economics.roiPercent)} в месяц`,
      weaknessText: `Слабая отдача на вложения: ROI ${formatPercent(economics.roiPercent)} в месяц`,
    },
    {
      key: 'netProfitPerUnit',
      label: 'Прибыль с единицы',
      value: economics.netProfitPerUnit,
      formattedValue: formatMoney(economics.netProfitPerUnit),
      score: score(economics.netProfitPerUnit, metrics.netProfitPerUnit.points),
      weight: metrics.netProfitPerUnit.weight,
      advantageText: `Хорошая прибыль с единицы: ${formatMoney(economics.netProfitPerUnit)}`,
      weaknessText: `Малая прибыль с единицы: ${formatMoney(economics.netProfitPerUnit)}`,
    },
    {
      key: 'monthlyProfit',
      label: 'Прогноз прибыли за месяц',
      value: economics.monthlyProfit,
      formattedValue: formatMoney(economics.monthlyProfit),
      score: score(economics.monthlyProfit, metrics.monthlyProfit.points),
      weight: metrics.monthlyProfit.weight,
      advantageText: `Значимый объём прибыли: ${formatMoney(economics.monthlyProfit)} в месяц`,
      weaknessText: `Небольшой объём прибыли: ${formatMoney(economics.monthlyProfit)} в месяц`,
    },
    {
      key: 'priceHeadroomPercent',
      label: 'Запас по цене до безубыточности',
      value: economics.priceHeadroomPercent,
      formattedValue: formatPercent(economics.priceHeadroomPercent),
      score: score(economics.priceHeadroomPercent, metrics.priceHeadroomPercent.points),
      weight: metrics.priceHeadroomPercent.weight,
      advantageText: `Есть запас на скидки: цена выше точки безубыточности на ${formatPercent(economics.priceHeadroomPercent)}`,
      weaknessText: `Нет запаса на скидки: до безубыточности всего ${formatPercent(economics.priceHeadroomPercent)}`,
    },
  ]

  const base = weightedAverage(subScores)
  const modifiers = collectModifiers(economics, economicsInput, market, profile)

  // Недостижимая безубыточность обнуляет экономику: при любом объёме убыток.
  if (economics.breakEvenUnits === null && economics.contributionPerUnit !== null) {
    return {
      key: 'economy',
      label: 'Экономика',
      score: 0,
      weight: profile.categoryWeights.economy,
      subScores,
      modifiers: [
        {
          key: 'breakEvenUnreachable',
          label: 'Точка безубыточности недостижима при любом объёме продаж',
          delta: -base,
        },
      ],
    }
  }

  const total = modifiers.reduce((sum, modifier) => sum + modifier.delta, base)

  return {
    key: 'economy',
    label: 'Экономика',
    score: clamp(total),
    weight: profile.categoryWeights.economy,
    subScores,
    modifiers,
  }
}

function collectModifiers(
  economics: UnitEconomics,
  economicsInput: EconomicsInput,
  market: MarketInput,
  profile: ScoringProfile,
): readonly AppliedModifier[] {
  const config = profile.economy
  const applied: AppliedModifier[] = []

  const breakEven = economics.breakEvenUnits
  const plannedSales = economicsInput.plannedMonthlySales
  if (
    config.breakEvenAbovePlan.enabled &&
    breakEven !== null &&
    plannedSales !== null &&
    breakEven > plannedSales
  ) {
    applied.push({
      key: 'breakEvenAbovePlan',
      label: `Точка безубыточности ${formatCount(breakEven)} шт выше плана ${formatCount(plannedSales)} шт — реклама не отбивается`,
      delta: config.breakEvenAbovePlan.delta,
    })
  }

  const priceGapRatio = safeDivide(
    (economicsInput.sellingPrice ?? 0) - (market.medianPrice ?? 0),
    market.medianPrice,
  )
  if (priceGapRatio !== null) {
    const gapPercent = priceGapRatio * 100

    if (config.pricePremium.enabled && gapPercent > config.pricePremium.threshold) {
      applied.push({
        key: 'pricePremium',
        label: `Цена выше медианы ниши на ${formatPercent(gapPercent)} — премия требует обоснования`,
        delta: config.pricePremium.delta,
      })
    } else if (config.priceDumping.enabled && gapPercent < -config.priceDumping.threshold) {
      applied.push({
        key: 'priceDumping',
        label: `Цена ниже медианы ниши на ${formatPercent(Math.abs(gapPercent))} — риск ценовой войны`,
        delta: config.priceDumping.delta,
      })
    }
  }

  return applied
}
