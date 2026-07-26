import type {
  CostBreakdownRow,
  EconomicsInput,
  FulfilmentScheme,
  TaxSystem,
  UnitEconomics,
} from '../types/model'
import { safeDivide } from './interpolate'

/** Налог с выручки или с разницы между выручкой и расходами. */
function isRevenueTax(taxSystem: TaxSystem): boolean {
  return taxSystem === 'usn6' || taxSystem === 'npd'
}

function num(value: number | null): number | null {
  return value !== null && Number.isFinite(value) ? value : null
}

/** Необязательное поле: пустое считается нулём (хранение, прочие расходы). */
function optional(value: number | null): number {
  return value !== null && Number.isFinite(value) ? value : 0
}

interface CostParts {
  readonly goodsCostPerSale: number
  readonly wbLogisticsPerSale: number
  readonly storagePerSale: number
  readonly commissionPerSale: number
  readonly adPerSale: number
  readonly otherPerSale: number
}

/**
 * Расходы, не зависящие от цены продажи, кроме комиссии — она зависит.
 * Вынесено отдельно, чтобы обратный расчёт минимальной цены не дублировал логику.
 */
function computeCostParts(
  input: EconomicsInput,
  scheme: FulfilmentScheme,
  price: number,
  shipmentsPerSale: number,
  returnsPerSale: number,
  defectMultiplier: number,
): CostParts | null {
  const purchaseCost = num(input.purchaseCost)
  const delivery = num(input.deliveryToWarehouse)
  const packaging = num(input.packaging)
  const commissionPercent = num(input.wbCommissionPercent)
  const logisticsPerShipment = num(input.wbLogisticsPerShipment)
  const reversePerReturn = num(input.reverseLogisticsPerReturn)
  const adBudget = num(input.monthlyAdBudget)
  const plannedSales = num(input.plannedMonthlySales)

  if (
    purchaseCost === null ||
    delivery === null ||
    packaging === null ||
    commissionPercent === null ||
    logisticsPerShipment === null ||
    reversePerReturn === null
  ) {
    return null
  }

  const goodsCostPerSale = (purchaseCost + delivery + packaging) * defectMultiplier

  const wbLogisticsPerSale =
    logisticsPerShipment * shipmentsPerSale + reversePerReturn * returnsPerSale

  const storagePerSale = scheme === 'FBO' ? optional(input.storagePerUnit) : 0

  const commissionPerSale = (price * commissionPercent) / 100

  const adPerSale = safeDivide(adBudget, plannedSales) ?? 0

  return {
    goodsCostPerSale,
    wbLogisticsPerSale,
    storagePerSale,
    commissionPerSale,
    adPerSale,
    otherPerSale: optional(input.otherCostsPerUnit),
  }
}

function computeTax(
  taxSystem: TaxSystem,
  taxPercent: number,
  price: number,
  costsBeforeTax: number,
): number {
  if (isRevenueTax(taxSystem)) {
    return (price * taxPercent) / 100
  }
  return (Math.max(0, price - costsBeforeTax) * taxPercent) / 100
}

/**
 * Минимальная цена, при которой прибыль с единицы равна нулю.
 *
 * Считается аналитически. Комиссия и налог с выручки зависят от цены
 * линейно, поэтому уравнение решается напрямом:
 *   P = C + P·k  →  P = C / (1 − k),
 * где k — суммарная доля отчислений от цены.
 *
 * Для УСН 15%/ОСНО налог берётся с прибыли, а в точке безубыточности
 * прибыль равна нулю — значит и налог равен нулю, k содержит только комиссию.
 */
function computeMinViablePrice(
  fixedCosts: number,
  commissionPercent: number,
  taxSystem: TaxSystem,
  taxPercent: number,
): number | null {
  const commissionShare = commissionPercent / 100
  const taxShare = isRevenueTax(taxSystem) ? taxPercent / 100 : 0
  const denominator = 1 - commissionShare - taxShare

  if (denominator <= 0) return null

  return fixedCosts / denominator
}

/**
 * Считает юнит-экономику на одну фактически выкупленную единицу.
 *
 * Ключевой момент: комиссия и налог платятся только с выкупленных заказов,
 * а логистика WB — с каждой отправки, включая невыкупы. При выкупе 40%
 * на одну продажу приходится 2.5 отправки и 1.5 возврата.
 */
export function computeUnitEconomics(
  input: EconomicsInput,
  scheme: FulfilmentScheme,
  taxSystem: TaxSystem,
): UnitEconomics {
  const empty: UnitEconomics = {
    shipmentsPerSale: null,
    returnsPerSale: null,
    revenuePerSale: null,
    commissionPerSale: null,
    taxPerSale: null,
    wbLogisticsPerSale: null,
    storagePerSale: null,
    goodsCostPerSale: null,
    adPerSale: null,
    otherPerSale: null,
    costsBeforeTax: null,
    netProfitPerUnit: null,
    marginPercent: null,
    markupPercent: null,
    monthlyProfit: null,
    roiPercent: null,
    contributionPerUnit: null,
    breakEvenUnits: null,
    minViablePrice: null,
    priceHeadroomPercent: null,
    capitalTurnsPerMonth: null,
    costBreakdown: [],
  }

  const price = num(input.sellingPrice)
  const buyoutPercent = num(input.buyoutPercent)
  const defectPercent = num(input.defectPercent)
  const taxPercent = num(input.taxPercent)

  if (price === null || price <= 0) return empty
  if (buyoutPercent === null || buyoutPercent <= 0) return empty
  if (defectPercent === null || defectPercent >= 100 || defectPercent < 0) return empty
  if (taxPercent === null) return empty

  const buyoutRate = buyoutPercent / 100
  const shipmentsPerSale = 1 / buyoutRate
  const returnsPerSale = shipmentsPerSale - 1
  const defectMultiplier = 100 / (100 - defectPercent)

  const parts = computeCostParts(
    input,
    scheme,
    price,
    shipmentsPerSale,
    returnsPerSale,
    defectMultiplier,
  )
  if (parts === null) return empty

  const costsBeforeTax =
    parts.goodsCostPerSale +
    parts.wbLogisticsPerSale +
    parts.storagePerSale +
    parts.commissionPerSale +
    parts.adPerSale +
    parts.otherPerSale

  const taxPerSale = computeTax(taxSystem, taxPercent, price, costsBeforeTax)
  const netProfitPerUnit = price - costsBeforeTax - taxPerSale

  const marginPercent = safeDivide(netProfitPerUnit, price)
  const markupPercent = safeDivide(price - parts.goodsCostPerSale, parts.goodsCostPerSale)

  const plannedSales = num(input.plannedMonthlySales)
  const monthlyProfit = plannedSales === null ? null : netProfitPerUnit * plannedSales

  const investment = num(input.startingBudget)
  const roiRatio = safeDivide(monthlyProfit, investment)

  // Вклад одной единицы в покрытие рекламного бюджета: реклама исключена,
  // так как она и есть покрываемый постоянный расход месяца.
  const contributionPerUnit =
    price -
    (parts.goodsCostPerSale +
      parts.wbLogisticsPerSale +
      parts.storagePerSale +
      parts.commissionPerSale +
      parts.otherPerSale +
      taxPerSale)

  const adBudget = num(input.monthlyAdBudget)
  const breakEvenUnits =
    contributionPerUnit > 0 && adBudget !== null
      ? Math.ceil(adBudget / contributionPerUnit)
      : null

  // В минимальную цену реклама входит: она реальный расход на единицу.
  const fixedCosts =
    parts.goodsCostPerSale +
    parts.wbLogisticsPerSale +
    parts.storagePerSale +
    parts.adPerSale +
    parts.otherPerSale

  const commissionPercent = num(input.wbCommissionPercent) ?? 0
  const minViablePrice = computeMinViablePrice(
    fixedCosts,
    commissionPercent,
    taxSystem,
    taxPercent,
  )

  const priceHeadroomRatio =
    minViablePrice === null ? null : safeDivide(price - minViablePrice, price)

  const capitalTurnsPerMonth =
    monthlyProfit !== null && monthlyProfit > 0 ? safeDivide(monthlyProfit, investment) : 0

  const costBreakdown = buildCostBreakdown(
    input,
    price,
    parts,
    taxPerSale,
    netProfitPerUnit,
    defectMultiplier,
    shipmentsPerSale,
    returnsPerSale,
    scheme,
  )

  return {
    shipmentsPerSale,
    returnsPerSale,
    revenuePerSale: price,
    commissionPerSale: parts.commissionPerSale,
    taxPerSale,
    wbLogisticsPerSale: parts.wbLogisticsPerSale,
    storagePerSale: parts.storagePerSale,
    goodsCostPerSale: parts.goodsCostPerSale,
    adPerSale: parts.adPerSale,
    otherPerSale: parts.otherPerSale,
    costsBeforeTax,
    netProfitPerUnit,
    marginPercent: marginPercent === null ? null : marginPercent * 100,
    markupPercent: markupPercent === null ? null : markupPercent * 100,
    monthlyProfit,
    roiPercent: roiRatio === null ? null : roiRatio * 100,
    contributionPerUnit,
    breakEvenUnits,
    minViablePrice,
    priceHeadroomPercent: priceHeadroomRatio === null ? null : priceHeadroomRatio * 100,
    capitalTurnsPerMonth,
    costBreakdown,
  }
}

function buildCostBreakdown(
  input: EconomicsInput,
  price: number,
  parts: CostParts,
  taxPerSale: number,
  netProfitPerUnit: number,
  defectMultiplier: number,
  shipmentsPerSale: number,
  returnsPerSale: number,
  scheme: FulfilmentScheme,
): readonly CostBreakdownRow[] {
  const purchaseCost = optional(input.purchaseCost)
  const delivery = optional(input.deliveryToWarehouse)
  const packaging = optional(input.packaging)
  const baseGoods = purchaseCost + delivery + packaging

  const logisticsPerShipment = optional(input.wbLogisticsPerShipment)
  const reversePerReturn = optional(input.reverseLogisticsPerReturn)

  const rows: readonly { key: string; label: string; amount: number }[] = [
    { key: 'purchase', label: 'Закупка товара', amount: purchaseCost },
    { key: 'delivery', label: 'Доставка до склада WB', amount: delivery },
    { key: 'packaging', label: 'Упаковка', amount: packaging },
    {
      key: 'defects',
      label: 'Потери на браке',
      amount: baseGoods * (defectMultiplier - 1),
    },
    {
      key: 'logistics',
      label: `Логистика WB (${shipmentsPerSale.toFixed(2)} отпр.)`,
      amount: logisticsPerShipment * shipmentsPerSale,
    },
    {
      key: 'reverse',
      label: `Обратная логистика (${returnsPerSale.toFixed(2)} возвр.)`,
      amount: reversePerReturn * returnsPerSale,
    },
    {
      key: 'storage',
      label: scheme === 'FBO' ? 'Хранение на складе WB' : 'Хранение (свой склад)',
      amount: parts.storagePerSale,
    },
    { key: 'commission', label: 'Комиссия Wildberries', amount: parts.commissionPerSale },
    { key: 'ad', label: 'Реклама на единицу', amount: parts.adPerSale },
    { key: 'tax', label: 'Налог', amount: taxPerSale },
    { key: 'other', label: 'Прочие расходы', amount: parts.otherPerSale },
    { key: 'profit', label: 'Чистая прибыль', amount: netProfitPerUnit },
  ]

  return rows.map((row) => {
    const share = safeDivide(row.amount, price)
    return {
      ...row,
      shareOfPrice: share === null ? null : share * 100,
    }
  })
}
