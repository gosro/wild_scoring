import { describe, expect, it } from 'vitest'
import { clamp, inverseScore, safeDivide, score, weightedAverage } from './interpolate'
import type { ControlPoint } from '../types/profile'

const rising: readonly ControlPoint[] = [
  { value: 0, score: 0 },
  { value: 10, score: 20 },
  { value: 15, score: 40 },
  { value: 20, score: 60 },
  { value: 30, score: 85 },
  { value: 40, score: 100 },
]

/** Инверсия задана порядком баллов, без отдельного флага. */
const falling: readonly ControlPoint[] = [
  { value: 20, score: 100 },
  { value: 50, score: 65 },
  { value: 90, score: 0 },
]

describe('safeDivide', () => {
  it('делит обычные числа', () => {
    expect(safeDivide(10, 4)).toBe(2.5)
  })

  it('возвращает null при нулевом знаменателе', () => {
    expect(safeDivide(10, 0)).toBeNull()
  })

  it('возвращает null при null в любом аргументе', () => {
    expect(safeDivide(null, 5)).toBeNull()
    expect(safeDivide(5, null)).toBeNull()
  })

  it('возвращает null при нечисловых значениях', () => {
    expect(safeDivide(Number.NaN, 5)).toBeNull()
    expect(safeDivide(5, Number.POSITIVE_INFINITY)).toBeNull()
  })

  it('никогда не возвращает Infinity', () => {
    const result = safeDivide(1, Number.MIN_VALUE)
    expect(result === null || Number.isFinite(result)).toBe(true)
  })
})

describe('clamp', () => {
  it('ограничивает диапазоном по умолчанию 0–100', () => {
    expect(clamp(150)).toBe(100)
    expect(clamp(-20)).toBe(0)
    expect(clamp(55)).toBe(55)
  })

  it('нечисловое значение приводит к минимуму', () => {
    expect(clamp(Number.NaN)).toBe(0)
  })
})

describe('score — интерполяция', () => {
  it('точное попадание в контрольную точку даёт её балл', () => {
    expect(score(15, rising)).toBe(40)
    expect(score(30, rising)).toBe(85)
  })

  it('между точками считает линейно', () => {
    // Между 15 → 40 и 20 → 60, середина 17.5 → 50
    expect(score(17.5, rising)).toBeCloseTo(50, 6)
  })

  it('ниже первой точки даёт плато, а не экстраполяцию', () => {
    expect(score(-100, rising)).toBe(0)
  })

  it('выше последней точки даёт плато, а не экстраполяцию', () => {
    expect(score(1000, rising)).toBe(100)
    expect(score(40, rising)).toBe(100)
  })

  it('работает с убывающей последовательностью баллов', () => {
    expect(score(20, falling)).toBe(100)
    expect(score(50, falling)).toBe(65)
    expect(score(90, falling)).toBe(0)
    // Между 50 → 65 и 90 → 0: 70 это половина, балл 32.5
    expect(score(70, falling)).toBeCloseTo(32.5, 6)
  })

  it('за краями убывающей последовательности тоже плато', () => {
    expect(score(5, falling)).toBe(100)
    expect(score(200, falling)).toBe(0)
  })

  it('не зависит от порядка точек во входном массиве', () => {
    const shuffled: readonly ControlPoint[] = [
      { value: 30, score: 85 },
      { value: 0, score: 0 },
      { value: 40, score: 100 },
      { value: 15, score: 40 },
      { value: 10, score: 20 },
      { value: 20, score: 60 },
    ]
    expect(score(17.5, shuffled)).toBeCloseTo(score(17.5, rising) ?? 0, 6)
  })

  it('возвращает null при null-значении', () => {
    expect(score(null, rising)).toBeNull()
  })

  it('возвращает null при пустом наборе точек', () => {
    expect(score(10, [])).toBeNull()
  })

  it('единственная точка даёт свой балл на любом значении', () => {
    const single: readonly ControlPoint[] = [{ value: 5, score: 42 }]
    expect(score(-100, single)).toBe(42)
    expect(score(100, single)).toBe(42)
  })

  it('обрезает баллы вне 0–100, заданные в профиле по ошибке', () => {
    const broken: readonly ControlPoint[] = [
      { value: 0, score: -50 },
      { value: 10, score: 150 },
    ]
    expect(score(0, broken)).toBe(0)
    expect(score(10, broken)).toBe(100)
  })
})

describe('inverseScore — обратный ход', () => {
  it('находит значение, дающее заданный балл', () => {
    expect(inverseScore(40, rising)).toBeCloseTo(15, 6)
    expect(inverseScore(50, rising)).toBeCloseTo(17.5, 6)
  })

  it('согласован с прямым расчётом', () => {
    const target = 72
    const value = inverseScore(target, rising)
    expect(value).not.toBeNull()
    expect(score(value, rising)).toBeCloseTo(target, 6)
  })

  it('работает с убывающей последовательностью', () => {
    const value = inverseScore(32.5, falling)
    expect(value).toBeCloseTo(70, 6)
  })

  it('возвращает null для недостижимого балла', () => {
    const narrow: readonly ControlPoint[] = [
      { value: 0, score: 10 },
      { value: 10, score: 20 },
    ]
    expect(inverseScore(90, narrow)).toBeNull()
  })

  it('возвращает null при менее чем двух точках', () => {
    expect(inverseScore(50, [{ value: 1, score: 50 }])).toBeNull()
  })
})

describe('weightedAverage', () => {
  it('считает взвешенное среднее', () => {
    const result = weightedAverage([
      { score: 100, weight: 50 },
      { score: 0, weight: 50 },
    ])
    expect(result).toBe(50)
  })

  it('исключает null-баллы и нормализует веса остальных', () => {
    // Пустое необязательное поле не должно тянуть оценку вниз.
    const result = weightedAverage([
      { score: 80, weight: 50 },
      { score: null, weight: 50 },
    ])
    expect(result).toBe(80)
  })

  it('игнорирует нулевые веса', () => {
    const result = weightedAverage([
      { score: 90, weight: 100 },
      { score: 10, weight: 0 },
    ])
    expect(result).toBe(90)
  })

  it('возвращает 0, если ни одного балла нет', () => {
    expect(weightedAverage([{ score: null, weight: 50 }])).toBe(0)
    expect(weightedAverage([])).toBe(0)
  })

  it('веса не обязаны давать в сумме 100', () => {
    const result = weightedAverage([
      { score: 100, weight: 3 },
      { score: 0, weight: 1 },
    ])
    expect(result).toBe(75)
  })
})
