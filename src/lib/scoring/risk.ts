import type {
  AppliedModifier,
  CategoryScore,
  EconomicsInput,
  RiskKey,
  RiskLevel,
  SubScore,
} from '../../types/model'
import type { ScoringProfile } from '../../types/profile'
import { formatPercent } from '../format'
import { clamp } from '../interpolate'

/** Числовой вес уровня риска для расчёта штрафа. */
const LEVEL_VALUE: Readonly<Record<RiskLevel, number>> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
}

export const RISK_LEVEL_LABELS: Readonly<Record<RiskLevel, string>> = {
  none: 'отсутствует',
  low: 'низкий',
  medium: 'средний',
  high: 'высокий',
}

/** Формы уровня для оборота «с высокого на средний» в заключении. */
export const RISK_LEVEL_GENITIVE: Readonly<Record<RiskLevel, string>> = {
  none: 'отсутствующего',
  low: 'низкого',
  medium: 'среднего',
  high: 'высокого',
}

export const RISK_LEVEL_ACCUSATIVE: Readonly<Record<RiskLevel, string>> = {
  none: 'отсутствующий',
  low: 'низкий',
  medium: 'средний',
  high: 'высокий',
}

export const RISK_LABELS: Readonly<Record<RiskKey, string>> = {
  returns: 'Вероятность возврата',
  qualityControl: 'Сложность контроля качества',
  seasonality: 'Сезонность спроса',
  cardBlock: 'Риск блокировки карточки',
  dimensions: 'Габариты и вес',
  fragility: 'Хрупкость',
  labelling: 'Обязательная маркировка',
  certification: 'Сложность сертификации',
  supplierLock: 'Зависимость от одного поставщика',
  copycat: 'Риск копирования конкурентами',
}

const MAX_LEVEL = 3

/**
 * Оценка рисков: высокий балл означает низкий уровень риска.
 *
 * Каждый риск взвешивается множителем критичности из профиля,
 * maxPenalty пересчитывается от фактической суммы множителей —
 * поэтому правка множителя в интерфейсе не ломает шкалу.
 */
export function scoreRisk(
  risks: Readonly<Record<RiskKey, RiskLevel>>,
  economicsInput: EconomicsInput,
  profile: ScoringProfile,
): CategoryScore {
  const multipliers = profile.risk.multipliers
  const keys = Object.keys(multipliers) as RiskKey[]

  const totalMultiplier = keys.reduce((sum, key) => sum + (multipliers[key] ?? 0), 0)
  const maxPenalty = MAX_LEVEL * totalMultiplier

  const actualPenalty = keys.reduce((sum, key) => {
    const level = risks[key] ?? 'none'
    return sum + LEVEL_VALUE[level] * (multipliers[key] ?? 0)
  }, 0)

  const base = maxPenalty > 0 ? (1 - actualPenalty / maxPenalty) * 100 : 100

  // Каждый риск показывается подпоказателем, чтобы попадать в
  // «преимущества» и «слабые места» заключения с фактическим уровнем.
  const subScores: readonly SubScore[] = keys.map((key) => {
    const level = risks[key] ?? 'none'
    const levelValue = LEVEL_VALUE[level]
    const label = RISK_LABELS[key]

    return {
      key,
      label,
      value: levelValue,
      formattedValue: RISK_LEVEL_LABELS[level],
      score: ((MAX_LEVEL - levelValue) / MAX_LEVEL) * 100,
      weight: multipliers[key] ?? 0,
      advantageText: `${label}: ${RISK_LEVEL_LABELS[level]}`,
      weaknessText: `${label}: ${RISK_LEVEL_LABELS[level]}`,
    }
  })

  const modifiers = collectModifiers(economicsInput, profile)
  const total = modifiers.reduce((sum, modifier) => sum + modifier.delta, base)

  return {
    key: 'risk',
    label: 'Риски',
    score: clamp(total),
    weight: profile.categoryWeights.risk,
    subScores,
    modifiers,
  }
}

function collectModifiers(
  economicsInput: EconomicsInput,
  profile: ScoringProfile,
): readonly AppliedModifier[] {
  const penalty = profile.risk.defectPenalty
  const defect = economicsInput.defectPercent

  if (!penalty.enabled || defect === null) return []

  if (defect >= penalty.threshold2) {
    return [
      {
        key: 'defectHigh',
        label: `Высокий процент брака: ${formatPercent(defect)}`,
        delta: penalty.delta2,
      },
    ]
  }

  if (defect >= penalty.threshold) {
    return [
      {
        key: 'defect',
        label: `Заметный процент брака: ${formatPercent(defect)}`,
        delta: penalty.delta,
      },
    ]
  }

  return []
}
