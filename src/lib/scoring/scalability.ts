import type {
  BarrierKey,
  CategoryScore,
  EconomicsInput,
  ImprovementKey,
  SubScore,
} from '../../types/model'
import type { ScoringProfile } from '../../types/profile'
import { formatDecimal } from '../format'
import { clamp, safeDivide, score, weightedAverage } from '../interpolate'

export const BARRIER_LABELS: Readonly<Record<BarrierKey, string>> = {
  supplierSearch: 'Сложность поиска поставщика',
  production: 'Сложность производства или доработки',
  certification: 'Необходимость сертификации',
  startingCapital: 'Требуемый стартовый капитал',
  copyDifficulty: 'Сложность копирования товара конкурентами',
  brandPotential: 'Возможность построить собственный бренд',
}

/** Барьеры, которые мешают войти — вычитаются из итога отдельным штрафом. */
export const ENTRY_BARRIER_KEYS: readonly BarrierKey[] = [
  'supplierSearch',
  'production',
  'certification',
  'startingCapital',
]

/**
 * Оценка масштабируемости. Считается из данных, уже введённых
 * в других блоках — своего блока формы у неё нет.
 *
 * Барьеры входа участвуют здесь как защита позиции после запуска,
 * а как препятствие для входа вычитаются из итогового балла.
 */
export function scoreScalability(
  barriers: Readonly<Record<BarrierKey, number>>,
  improvements: Readonly<Record<ImprovementKey, boolean>>,
  economicsInput: EconomicsInput,
  capacityForNewcomer: number | null,
  profile: ScoringProfile,
): CategoryScore {
  const metrics = profile.scalability.metrics

  const plannedRevenue =
    economicsInput.sellingPrice !== null && economicsInput.plannedMonthlySales !== null
      ? economicsInput.sellingPrice * economicsInput.plannedMonthlySales
      : null

  const capacityRatio = safeDivide(capacityForNewcomer, plannedRevenue)

  const lineCount =
    (improvements.sets === true ? 1 : 0) + (improvements.productLine === true ? 1 : 0)

  const barrierProtection = safeDivide(
    (barriers.supplierSearch ?? 0) + (barriers.production ?? 0),
    2,
  )

  const subScores: readonly SubScore[] = [
    {
      key: 'capacityRatio',
      label: 'Ёмкость ниши против планируемой выручки',
      value: capacityRatio,
      formattedValue: capacityRatio === null ? '—' : `${formatDecimal(capacityRatio)}×`,
      score: score(capacityRatio, metrics.capacityRatio.points),
      weight: metrics.capacityRatio.weight,
      advantageText: `Ниша вмещает ваш план с запасом ${formatDecimal(capacityRatio)}×`,
      weaknessText: `Свободной ёмкости ниши мало: всего ${formatDecimal(capacityRatio)}× от вашего плана`,
    },
    {
      key: 'brandPotential',
      label: 'Потенциал собственного бренда',
      value: barriers.brandPotential ?? null,
      formattedValue: `${formatDecimal(barriers.brandPotential ?? null, 0)} из 5`,
      score: score(barriers.brandPotential ?? null, metrics.brandPotential.points),
      weight: metrics.brandPotential.weight,
      advantageText: 'Высокий потенциал построить в нише собственный бренд',
      weaknessText: 'Слабый потенциал бренда: товар обезличенный',
    },
    {
      key: 'copyDifficulty',
      label: 'Сложность копирования товара',
      value: barriers.copyDifficulty ?? null,
      formattedValue: `${formatDecimal(barriers.copyDifficulty ?? null, 0)} из 5`,
      score: score(barriers.copyDifficulty ?? null, metrics.copyDifficulty.points),
      weight: metrics.copyDifficulty.weight,
      advantageText: 'Товар сложно скопировать — позиция защищена после запуска',
      weaknessText: 'Товар легко скопировать — преимущество будет недолгим',
    },
    {
      key: 'productLinePotential',
      label: 'Возможность наборов и линейки',
      value: lineCount,
      formattedValue: `${lineCount} из 2`,
      score: score(lineCount, metrics.productLinePotential.points),
      weight: metrics.productLinePotential.weight,
      advantageText: 'Есть куда расширяться: наборы и линейка сопутствующих товаров',
      weaknessText: 'Нет очевидного расширения в наборы или линейку',
    },
    {
      key: 'barrierProtection',
      label: 'Барьеры как защита позиции',
      value: barrierProtection,
      formattedValue: `${formatDecimal(barrierProtection)} из 5`,
      score: score(barrierProtection, metrics.barrierProtection.points),
      weight: metrics.barrierProtection.weight,
      advantageText: 'Порог входа отсекает случайных конкурентов',
      weaknessText: 'Низкий порог входа: конкуренты зайдут так же легко, как и вы',
    },
  ]

  return {
    key: 'scalability',
    label: 'Масштабируемость',
    score: clamp(weightedAverage(subScores)),
    weight: profile.categoryWeights.scalability,
    subScores,
    modifiers: [],
  }
}

/**
 * Штраф за барьеры входа, вычитаемый из итогового балла.
 * Барьеры работают двояко: как защита они внутри масштабируемости,
 * как препятствие — здесь.
 */
export function computeEntryBarrierPenalty(
  barriers: Readonly<Record<BarrierKey, number>>,
  profile: ScoringProfile,
): number {
  const config = profile.entryBarrier
  if (!config.enabled) return 0

  const values = ENTRY_BARRIER_KEYS.map((key) => barriers[key] ?? 0).filter((value) =>
    Number.isFinite(value),
  )
  if (values.length === 0) return 0

  const average = values.reduce((sum, value) => sum + value, 0) / values.length
  return score(average, config.points) ?? 0
}
