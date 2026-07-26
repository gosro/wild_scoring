import type { ControlPoint } from '../types/profile'

/**
 * Делит a на b, возвращая null при нулевом, пустом или нечисловом знаменателе.
 * Ни Infinity, ни NaN не должны доходить до интерфейса.
 */
export function safeDivide(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return null
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  if (b === 0) return null

  const result = a / b
  return Number.isFinite(result) ? result : null
}

/** Ограничивает значение диапазоном [min, max]. */
export function clamp(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

/**
 * Переводит значение показателя в балл 0–100 по контрольным точкам.
 *
 * Между точками — линейная интерполяция. За краями — плато, а не
 * экстраполяция: значение ниже первой точки даёт балл первой точки,
 * выше последней — балл последней.
 *
 * Убывающая последовательность баллов задаёт инверсию: у доли ТОП-10
 * точки идут 20 → 100, 90 → 0, и функция работает без отдельного флага.
 *
 * Возвращает null, если значение не задано или точек меньше двух.
 */
export function score(value: number | null, points: readonly ControlPoint[]): number | null {
  if (value === null || !Number.isFinite(value)) return null
  if (points.length === 0) return null

  const sorted = [...points].sort((a, b) => a.value - b.value)

  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (first === undefined || last === undefined) return null

  if (sorted.length === 1) return clamp(first.score)
  if (value <= first.value) return clamp(first.score)
  if (value >= last.value) return clamp(last.score)

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const lower = sorted[i]
    const upper = sorted[i + 1]
    if (lower === undefined || upper === undefined) continue
    if (value < lower.value || value > upper.value) continue

    const span = upper.value - lower.value
    if (span === 0) return clamp(upper.score)

    const ratio = (value - lower.value) / span
    return clamp(lower.score + ratio * (upper.score - lower.score))
  }

  return clamp(last.score)
}

/**
 * Обратный ход по контрольным точкам: какое значение показателя даёт
 * заданный балл. Нужен для секции «что изменить для перехода на
 * следующий цвет» — она считается численно, а не словами.
 *
 * Работает и с возрастающими, и с убывающими последовательностями баллов.
 * Возвращает null, если такой балл недостижим на заданных точках.
 */
export function inverseScore(
  targetScore: number,
  points: readonly ControlPoint[],
): number | null {
  if (!Number.isFinite(targetScore) || points.length < 2) return null

  const sorted = [...points].sort((a, b) => a.value - b.value)

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const lower = sorted[i]
    const upper = sorted[i + 1]
    if (lower === undefined || upper === undefined) continue

    const lo = Math.min(lower.score, upper.score)
    const hi = Math.max(lower.score, upper.score)
    if (targetScore < lo || targetScore > hi) continue

    const scoreSpan = upper.score - lower.score
    if (scoreSpan === 0) return lower.value

    const ratio = (targetScore - lower.score) / scoreSpan
    return lower.value + ratio * (upper.value - lower.value)
  }

  return null
}

/**
 * Считает взвешенную сумму баллов подпоказателей.
 *
 * Подпоказатели с null-баллом исключаются, а веса оставшихся
 * нормализуются — так пустое необязательное поле не тянет оценку вниз.
 * Возвращает 0, если ни одного балла нет.
 */
export function weightedAverage(
  entries: readonly { readonly score: number | null; readonly weight: number }[],
): number {
  const usable = entries.filter(
    (entry): entry is { score: number; weight: number } =>
      entry.score !== null && Number.isFinite(entry.score) && entry.weight > 0,
  )

  if (usable.length === 0) return 0

  const totalWeight = usable.reduce((sum, entry) => sum + entry.weight, 0)
  if (totalWeight === 0) return 0

  const weightedSum = usable.reduce((sum, entry) => sum + entry.score * entry.weight, 0)
  return clamp(weightedSum / totalWeight)
}
