/** Уровень товарного риска. */
export type RiskLevel = 'none' | 'low' | 'medium' | 'high'

/** Схема работы с Wildberries. */
export type FulfilmentScheme = 'FBO' | 'FBS'

/** Система налогообложения. */
export type TaxSystem = 'usn6' | 'usn15' | 'osno' | 'npd'

/** Ключи товарных рисков (Блок 4). */
export type RiskKey =
  | 'returns'
  | 'qualityControl'
  | 'seasonality'
  | 'cardBlock'
  | 'dimensions'
  | 'fragility'
  | 'labelling'
  | 'certification'
  | 'supplierLock'
  | 'copycat'

/** Ключи возможностей улучшения товара (Блок 5). */
export type ImprovementKey =
  | 'design'
  | 'material'
  | 'bundleContents'
  | 'packaging'
  | 'instruction'
  | 'gift'
  | 'premiumVersion'
  | 'budgetVersion'
  | 'colors'
  | 'sizes'
  | 'sets'
  | 'productLine'

/** Ключи барьеров входа (Блок 6), шкала 1–5. */
export type BarrierKey =
  | 'supplierSearch'
  | 'production'
  | 'certification'
  | 'startingCapital'
  | 'copyDifficulty'
  | 'brandPotential'

/**
 * Числовые поля формы. `null` означает «не заполнено» и ведёт себя иначе,
 * чем 0: показатель с null исключается из расчёта, а не считается нулевым.
 */
export type NumericValue = number | null

/** Блок 1. Рынок ниши — данные из MPSTATS. */
export interface MarketInput {
  readonly nicheRevenue: NumericValue
  readonly nicheSales: NumericValue
  readonly growth12m: NumericValue
  readonly activeSellers: NumericValue
  readonly totalCards: NumericValue
  readonly cardsWithSales: NumericValue
  readonly lostRevenue: NumericValue
  readonly medianPrice: NumericValue
}

/** Блок 2. Конкуренция — данные из MPSTATS. */
export interface CompetitionInput {
  readonly top10Share: NumericValue
  readonly top20Share: NumericValue
  readonly medianReviewsTop20: NumericValue
  readonly medianRatingTop20: NumericValue
  readonly newSellers30d: NumericValue
  readonly newcomerRevenueShare: NumericValue
  readonly medianCardAgeTop20: NumericValue
  /** Доля рекламируемых SKU в ТОП. Необязательное — при null модификатор не применяется. */
  readonly adSaturation: NumericValue
  readonly competitorCardQuality: NumericValue
}

/** Блок 3. Юнит-экономика — ручной ввод и тарифы. */
export interface EconomicsInput {
  readonly sellingPrice: NumericValue
  readonly purchaseCost: NumericValue
  readonly deliveryToWarehouse: NumericValue
  readonly packaging: NumericValue
  readonly wbCommissionPercent: NumericValue
  readonly wbLogisticsPerShipment: NumericValue
  readonly reverseLogisticsPerReturn: NumericValue
  readonly storagePerUnit: NumericValue
  readonly buyoutPercent: NumericValue
  readonly plannedMonthlySales: NumericValue
  readonly monthlyAdBudget: NumericValue
  readonly defectPercent: NumericValue
  readonly taxPercent: NumericValue
  readonly otherCostsPerUnit: NumericValue
  readonly startingBudget: NumericValue
}

/** Полный ввод формы. */
export interface ScoringInput {
  readonly productName: string
  readonly category: string
  readonly periodFrom: string
  readonly periodTo: string
  readonly scheme: FulfilmentScheme
  readonly taxSystem: TaxSystem
  readonly market: MarketInput
  readonly competition: CompetitionInput
  readonly economics: EconomicsInput
  readonly risks: Readonly<Record<RiskKey, RiskLevel>>
  readonly improvements: Readonly<Record<ImprovementKey, boolean>>
  /** Есть ли понятное отличие от ТОП-10, которое видно на первом фото. */
  readonly hasClearDifferentiator: boolean
  readonly barriers: Readonly<Record<BarrierKey, number>>
}

/** Производные величины Блока 1 (только расчёт). */
export interface MarketDerived {
  readonly revenuePerSeller: NumericValue
  readonly revenuePerCard: NumericValue
  readonly salesPerCard: NumericValue
  readonly averageCheck: NumericValue
  readonly cardsWithSalesShare: NumericValue
  readonly cardsPerSeller: NumericValue
  readonly capacityForNewcomer: NumericValue
  readonly lostRevenueShare: NumericValue
}

/** Производные величины Блока 2 (только расчёт). */
export interface CompetitionDerived {
  readonly top20WithoutTop10: NumericValue
  readonly sellerInflowPercent: NumericValue
}

/** Одна строка разложения стоимости единицы. */
export interface CostBreakdownRow {
  readonly key: string
  readonly label: string
  readonly amount: number
  /** Доля от цены продажи, %. */
  readonly shareOfPrice: NumericValue
}

/** Результат расчёта юнит-экономики на одну выкупленную единицу. */
export interface UnitEconomics {
  readonly shipmentsPerSale: NumericValue
  readonly returnsPerSale: NumericValue
  readonly revenuePerSale: NumericValue
  readonly commissionPerSale: NumericValue
  readonly taxPerSale: NumericValue
  readonly wbLogisticsPerSale: NumericValue
  readonly storagePerSale: NumericValue
  readonly goodsCostPerSale: NumericValue
  readonly adPerSale: NumericValue
  readonly otherPerSale: NumericValue
  readonly costsBeforeTax: NumericValue
  readonly netProfitPerUnit: NumericValue
  readonly marginPercent: NumericValue
  readonly markupPercent: NumericValue
  readonly monthlyProfit: NumericValue
  readonly roiPercent: NumericValue
  readonly contributionPerUnit: NumericValue
  /** null означает «недостижима при текущих параметрах». */
  readonly breakEvenUnits: NumericValue
  readonly minViablePrice: NumericValue
  readonly priceHeadroomPercent: NumericValue
  readonly capitalTurnsPerMonth: NumericValue
  readonly costBreakdown: readonly CostBreakdownRow[]
}

/** Балл одного подпоказателя внутри частной оценки. */
export interface SubScore {
  readonly key: string
  readonly label: string
  /** Фактическое значение показателя, null если данных нет. */
  readonly value: NumericValue
  /** Форматированное значение для вывода в заключении. */
  readonly formattedValue: string
  /** Балл 0–100, null если показатель исключён из расчёта. */
  readonly score: NumericValue
  /** Вес внутри частной оценки после нормализации, 0–1. */
  readonly weight: number
  readonly advantageText: string
  readonly weaknessText: string
}

/** Применённый модификатор частной оценки. */
export interface AppliedModifier {
  readonly key: string
  readonly label: string
  readonly delta: number
}

/** Частная оценка 0–100. */
export interface CategoryScore {
  readonly key: CategoryKey
  readonly label: string
  readonly score: number
  readonly weight: number
  readonly subScores: readonly SubScore[]
  readonly modifiers: readonly AppliedModifier[]
}

export type CategoryKey =
  | 'market'
  | 'competition'
  | 'economy'
  | 'risk'
  | 'improvement'
  | 'scalability'

/** Сработавший стоп-фактор. */
export interface TriggeredStopFactor {
  readonly id: number
  readonly key: string
  readonly text: string
}

export type TrafficLight = 'green' | 'yellow' | 'red'

/** Вклад частной оценки в потерю итогового балла. */
export interface ScoreLoss {
  readonly key: CategoryKey
  readonly label: string
  readonly lostPoints: number
  readonly maxPoints: number
}

/** Один шаг для перехода на следующий цвет светофора. */
export interface ImprovementStep {
  readonly text: string
  readonly gain: number
}

/** Текстовое заключение. */
export interface Verdict {
  readonly recommendation: string
  readonly advantages: readonly string[]
  readonly weaknesses: readonly string[]
  readonly stopFactors: readonly string[]
  readonly disabledStopFactors: readonly string[]
  readonly biggestLosses: readonly ScoreLoss[]
  readonly nextColorGap: number | null
  readonly nextColorSteps: readonly ImprovementStep[]
  readonly nextColorNote: string | null
  readonly nextStep: string
  readonly profileNote: string | null
}

/** Полный результат расчёта. */
export interface ScoringResult {
  readonly input: ScoringInput
  readonly profileName: string
  readonly marketDerived: MarketDerived
  readonly competitionDerived: CompetitionDerived
  readonly economics: UnitEconomics
  readonly categories: readonly CategoryScore[]
  readonly entryBarrierPenalty: number
  readonly rawScore: number
  readonly finalScore: number
  readonly light: TrafficLight
  readonly lightCappedByWeakBlock: boolean
  readonly stopFactors: readonly TriggeredStopFactor[]
  readonly disabledStopFactorIds: readonly number[]
  readonly weightsWereNormalized: boolean
  readonly verdict: Verdict
}
