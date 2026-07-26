import type { CategoryKey } from '../../types/model'
import type { ControlPoint } from '../../types/profile'

const CATEGORY_KEYS: readonly CategoryKey[] = [
  'market',
  'competition',
  'economy',
  'risk',
  'improvement',
  'scalability',
]

export interface WeightSum {
  readonly total: number
  readonly isNormalized: boolean
}

/** Сумма весов шести оценок и признак равенства 100%. */
export function categoryWeightSum(
  weights: Readonly<Record<CategoryKey, number>>,
): WeightSum {
  const total = CATEGORY_KEYS.reduce((sum, key) => sum + (weights[key] ?? 0), 0)
  return { total, isNormalized: Math.abs(total - 100) < 0.01 }
}

/**
 * Приводит набор весов к сумме 100%, сохраняя пропорции.
 * При нулевой сумме распределяет вес равномерно.
 */
export function normalizeWeights<K extends string>(
  weights: Readonly<Record<K, number>>,
): Record<K, number> {
  const keys = Object.keys(weights) as K[]
  const total = keys.reduce((sum, key) => sum + (weights[key] ?? 0), 0)

  if (keys.length === 0) return {} as Record<K, number>

  if (total <= 0) {
    const equal = 100 / keys.length
    return Object.fromEntries(keys.map((key) => [key, equal])) as Record<K, number>
  }

  return Object.fromEntries(
    keys.map((key) => [key, ((weights[key] ?? 0) / total) * 100]),
  ) as Record<K, number>
}

/** Сортирует контрольные точки по возрастанию значения. Баллы не сортируются. */
export function sortControlPoints(points: readonly ControlPoint[]): readonly ControlPoint[] {
  return [...points].sort((a, b) => a.value - b.value)
}

/**
 * Проверяет, что набор точек пригоден к расчёту: минимум две точки,
 * значения различны, баллы монотонны.
 */
export interface PointsIssue {
  readonly kind: 'tooFew' | 'duplicateValue' | 'nonMonotonic'
  readonly message: string
}

export function validateControlPoints(points: readonly ControlPoint[]): PointsIssue | null {
  if (points.length < 2) {
    return { kind: 'tooFew', message: 'Нужно минимум две контрольные точки' }
  }

  const sorted = sortControlPoints(points)

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const current = sorted[i]
    const next = sorted[i + 1]
    if (current === undefined || next === undefined) continue
    if (current.value === next.value) {
      return {
        kind: 'duplicateValue',
        message: `Два порога с одинаковым значением ${current.value}`,
      }
    }
  }

  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (first === undefined || last === undefined) return null

  const isRising = last.score >= first.score
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const current = sorted[i]
    const next = sorted[i + 1]
    if (current === undefined || next === undefined) continue

    const goesUp = next.score >= current.score
    if (goesUp !== isRising && next.score !== current.score) {
      return {
        kind: 'nonMonotonic',
        message: 'Баллы меняют направление: последовательность должна только расти или только убывать',
      }
    }
  }

  return null
}
