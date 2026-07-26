import type { CategoryKey, RiskKey } from './model'

/** Версия схемы профиля. Повышается при несовместимых изменениях структуры. */
export const PROFILE_SCHEMA_VERSION = 1

/**
 * Контрольная точка: значение показателя → балл 0–100.
 * Убывающая последовательность баллов означает инверсию
 * (доля ТОП-10, число отзывов, возраст карточек).
 */
export interface ControlPoint {
  readonly value: number
  readonly score: number
}

/** Настраиваемый подпоказатель: вес внутри оценки и контрольные точки. */
export interface SubMetricConfig {
  readonly weight: number
  readonly points: readonly ControlPoint[]
}

/** Модификатор частной оценки. */
export interface ModifierConfig {
  readonly enabled: boolean
  readonly threshold: number
  readonly delta: number
}

/** Модификатор с двумя порогами (например упущенная выручка: 15% и 30%). */
export interface DualModifierConfig {
  readonly enabled: boolean
  readonly threshold: number
  readonly delta: number
  readonly threshold2: number
  readonly delta2: number
}

export type MarketMetricKey =
  | 'nicheRevenue'
  | 'growth12m'
  | 'revenuePerCard'
  | 'salesPerCard'
  | 'cardsWithSalesShare'

export type CompetitionMetricKey =
  | 'newcomerRevenueShare'
  | 'top10Share'
  | 'medianReviewsTop20'
  | 'medianCardAgeTop20'
  | 'competitorCardQuality'
  | 'cardsPerSeller'

export type EconomyMetricKey =
  | 'marginPercent'
  | 'roiPercent'
  | 'netProfitPerUnit'
  | 'monthlyProfit'
  | 'priceHeadroomPercent'

export type ScalabilityMetricKey =
  | 'capacityRatio'
  | 'brandPotential'
  | 'copyDifficulty'
  | 'productLinePotential'
  | 'barrierProtection'

export interface MarketConfig {
  readonly metrics: Readonly<Record<MarketMetricKey, SubMetricConfig>>
  readonly lostRevenueBonus: DualModifierConfig
}

export interface CompetitionConfig {
  readonly metrics: Readonly<Record<CompetitionMetricKey, SubMetricConfig>>
  /** Слабый рейтинг лидеров — плюс; сильный — минус. */
  readonly weakLeaderRating: ModifierConfig
  readonly strongLeaderRating: ModifierConfig
  readonly sellerInflow: ModifierConfig
  readonly highAdSaturation: ModifierConfig
  readonly lowAdSaturation: ModifierConfig
}

export interface EconomyConfig {
  readonly metrics: Readonly<Record<EconomyMetricKey, SubMetricConfig>>
  /** Точка безубыточности выше плана продаж. */
  readonly breakEvenAbovePlan: ModifierConfig
  /** Цена выше медианы ниши. */
  readonly pricePremium: ModifierConfig
  /** Цена ниже медианы ниши (демпинг). */
  readonly priceDumping: ModifierConfig
}

export interface RiskConfig {
  readonly multipliers: Readonly<Record<RiskKey, number>>
  readonly defectPenalty: DualModifierConfig
}

export interface ImprovementConfig {
  /** Штраф за отсутствие понятного отличия от ТОП-10. */
  readonly noDifferentiatorPenalty: ModifierConfig
}

export interface ScalabilityConfig {
  readonly metrics: Readonly<Record<ScalabilityMetricKey, SubMetricConfig>>
}

/** Штраф за барьеры входа: средний балл барьеров → штрафные баллы итога. */
export interface EntryBarrierConfig {
  readonly enabled: boolean
  readonly points: readonly ControlPoint[]
}

/** Настройка одного стоп-фактора. */
export interface StopFactorConfig {
  readonly enabled: boolean
  readonly threshold: number
}

export type StopFactorKey =
  | 'nonPositiveProfit'
  | 'lowMargin'
  | 'lowRoi'
  | 'breakEvenAbovePlan'
  | 'top10Monopoly'
  | 'noNewcomers'
  | 'lowBuyout'
  | 'returnsPlusDefects'
  | 'priceBelowViable'
  | 'budgetTooSmall'

export interface TrafficLightConfig {
  readonly greenFrom: number
  readonly yellowFrom: number
  /** Ниже этого балла любая частная оценка запрещает зелёный. 0 отключает правило. */
  readonly weakBlockThreshold: number
}

/** Полный профиль порогов. */
export interface ScoringProfile {
  readonly schemaVersion: number
  readonly id: string
  readonly name: string
  readonly builtIn: boolean
  readonly categoryWeights: Readonly<Record<CategoryKey, number>>
  readonly market: MarketConfig
  readonly competition: CompetitionConfig
  readonly economy: EconomyConfig
  readonly risk: RiskConfig
  readonly improvement: ImprovementConfig
  readonly scalability: ScalabilityConfig
  readonly entryBarrier: EntryBarrierConfig
  readonly stopFactors: Readonly<Record<StopFactorKey, StopFactorConfig>>
  readonly trafficLight: TrafficLightConfig
}
