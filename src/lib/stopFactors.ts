import type {
  CompetitionInput,
  EconomicsInput,
  MarketInput,
  RiskKey,
  RiskLevel,
  TriggeredStopFactor,
  UnitEconomics,
} from '../types/model'
import type { ScoringProfile, StopFactorKey } from '../types/profile'
import { formatCount, formatMoney, formatPercent } from './format'

interface StopFactorContext {
  readonly economics: UnitEconomics
  readonly economicsInput: EconomicsInput
  readonly competition: CompetitionInput
  readonly market: MarketInput
  readonly risks: Readonly<Record<RiskKey, RiskLevel>>
}

interface StopFactorDefinition {
  readonly id: number
  readonly key: StopFactorKey
  readonly title: string
  /** Возвращает текст при срабатывании, либо null. */
  readonly check: (context: StopFactorContext, threshold: number) => string | null
}

/**
 * Логика условий остаётся в коде, из профиля приходят только пороги
 * и признак активности. Так нельзя случайно сломать проверку,
 * но можно подстроить границу под свою категорию.
 */
const DEFINITIONS: readonly StopFactorDefinition[] = [
  {
    id: 1,
    key: 'nonPositiveProfit',
    title: 'Убыточный товар',
    check: ({ economics }, threshold) => {
      const profit = economics.netProfitPerUnit
      if (profit === null || profit > threshold) return null
      return `Прибыль с единицы ${formatMoney(profit)} — товар убыточен при текущих параметрах`
    },
  },
  {
    id: 2,
    key: 'lowMargin',
    title: 'Маржинальность ниже порога',
    check: ({ economics }, threshold) => {
      const margin = economics.marginPercent
      if (margin === null || margin >= threshold) return null
      return `Маржинальность ${formatPercent(margin)} ниже минимального порога ${formatPercent(threshold, 0)} — нет запаса на просадки`
    },
  },
  {
    id: 3,
    key: 'lowRoi',
    title: 'ROI ниже порога',
    check: ({ economics }, threshold) => {
      const roi = economics.roiPercent
      if (roi === null || roi >= threshold) return null
      return `ROI ${formatPercent(roi)} ниже ${formatPercent(threshold, 0)} — деньги эффективнее вложить в другой товар`
    },
  },
  {
    id: 4,
    key: 'breakEvenAbovePlan',
    title: 'Реклама не отбивается',
    check: ({ economics, economicsInput }) => {
      const planned = economicsInput.plannedMonthlySales

      if (economics.contributionPerUnit !== null && economics.breakEvenUnits === null) {
        return 'Точка безубыточности недостижима: вклад единицы не покрывает переменные расходы'
      }

      const breakEven = economics.breakEvenUnits
      if (breakEven === null || planned === null || breakEven <= planned) return null

      return `Точка безубыточности ${formatCount(breakEven)} шт выше планируемых продаж ${formatCount(planned)} шт — реклама не отбивается`
    },
  },
  {
    id: 5,
    key: 'top10Monopoly',
    title: 'Ниша монополизирована',
    check: ({ competition }, threshold) => {
      const top10 = competition.top10Share
      if (top10 === null || top10 <= threshold) return null
      return `ТОП-10 продавцов занимает ${formatPercent(top10)} выручки — ниша монополизирована`
    },
  },
  {
    id: 6,
    key: 'noNewcomers',
    title: 'Ниша не пускает новых игроков',
    check: ({ competition }, threshold) => {
      const share = competition.newcomerRevenueShare
      if (share === null || share >= threshold) return null
      return `Новинки берут только ${formatPercent(share)} выручки — ниша не пускает новых игроков`
    },
  },
  {
    id: 7,
    key: 'lowBuyout',
    title: 'Низкий процент выкупа',
    check: ({ economicsInput }, threshold) => {
      const buyout = economicsInput.buyoutPercent
      if (buyout === null || buyout >= threshold) return null
      return `Выкуп ${formatPercent(buyout, 0)} — расходы на обратную логистику съедают экономику`
    },
  },
  {
    id: 8,
    key: 'returnsPlusDefects',
    title: 'Возвраты вместе с браком',
    check: ({ risks, economicsInput }, threshold) => {
      const defect = economicsInput.defectPercent
      if (risks.returns !== 'high') return null
      if (defect === null || defect < threshold) return null
      return `Высокий риск возврата вместе с браком ${formatPercent(defect)} — двойные потери на каждой партии`
    },
  },
  {
    id: 9,
    key: 'priceBelowViable',
    title: 'Цена ниже безубыточной',
    check: ({ economics, economicsInput }) => {
      const price = economicsInput.sellingPrice
      const minPrice = economics.minViablePrice
      if (price === null || minPrice === null || price >= minPrice) return null
      return `Планируемая цена ${formatMoney(price)} ниже цены безубыточности ${formatMoney(minPrice)}`
    },
  },
  {
    id: 10,
    key: 'budgetTooSmall',
    title: 'Стартового бюджета не хватает',
    check: ({ economicsInput }) => {
      const budget = economicsInput.startingBudget
      const purchase = economicsInput.purchaseCost
      const planned = economicsInput.plannedMonthlySales
      if (budget === null || purchase === null || planned === null) return null

      const required = purchase * planned
      if (required <= 0 || budget >= required) return null

      return `Стартовый бюджет ${formatMoney(budget)} не покрывает даже один месяц продаж по плану (${formatMoney(required)})`
    },
  },
]

export interface StopFactorResult {
  readonly triggered: readonly TriggeredStopFactor[]
  readonly disabledIds: readonly number[]
}

/** Проверяет все стоп-факторы независимо от набранных баллов. */
export function evaluateStopFactors(
  context: StopFactorContext,
  profile: ScoringProfile,
): StopFactorResult {
  const triggered: TriggeredStopFactor[] = []
  const disabledIds: number[] = []

  for (const definition of DEFINITIONS) {
    const config = profile.stopFactors[definition.key]

    if (config === undefined || !config.enabled) {
      disabledIds.push(definition.id)
      continue
    }

    const text = definition.check(context, config.threshold)
    if (text !== null) {
      triggered.push({ id: definition.id, key: definition.key, text })
    }
  }

  return { triggered, disabledIds }
}

/** Названия стоп-факторов для интерфейса настроек. */
export const STOP_FACTOR_TITLES: Readonly<Record<StopFactorKey, string>> = Object.fromEntries(
  DEFINITIONS.map((definition) => [definition.key, definition.title]),
) as Readonly<Record<StopFactorKey, string>>

/** Порядок и номера стоп-факторов для интерфейса настроек. */
export const STOP_FACTOR_ORDER: readonly { key: StopFactorKey; id: number }[] = DEFINITIONS.map(
  (definition) => ({ key: definition.key, id: definition.id }),
)
