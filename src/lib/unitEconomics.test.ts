import { describe, expect, it } from 'vitest'
import { computeUnitEconomics } from './unitEconomics'
import type { EconomicsInput } from '../types/model'

/** Базовый набор: выкуп 100%, брака нет, налог УСН 6%, без рекламы. */
const base: EconomicsInput = {
  sellingPrice: 1000,
  purchaseCost: 300,
  deliveryToWarehouse: 30,
  packaging: 10,
  wbCommissionPercent: 20,
  wbLogisticsPerShipment: 60,
  reverseLogisticsPerReturn: 50,
  storagePerUnit: 5,
  buyoutPercent: 100,
  plannedMonthlySales: 100,
  monthlyAdBudget: 0,
  defectPercent: 0,
  taxPercent: 6,
  otherCostsPerUnit: 0,
  startingBudget: 100_000,
}

describe('computeUnitEconomics — базовый расчёт', () => {
  it('при выкупе 100% логистика берётся один раз, возвратов нет', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')

    expect(result.shipmentsPerSale).toBe(1)
    expect(result.returnsPerSale).toBe(0)
    expect(result.wbLogisticsPerSale).toBe(60)
  })

  it('считает прибыль как цена минус все расходы', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')

    // Товар 340, логистика 60, хранение 5, комиссия 200, налог 60 = 665
    expect(result.goodsCostPerSale).toBe(340)
    expect(result.commissionPerSale).toBe(200)
    expect(result.taxPerSale).toBe(60)
    expect(result.costsBeforeTax).toBe(605)
    expect(result.netProfitPerUnit).toBe(335)
  })

  it('считает маржу от цены, а не от цены с учётом выкупа', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')

    expect(result.marginPercent).toBeCloseTo(33.5, 6)
  })

  it('считает наценку к себестоимости товара', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')

    // (1000 − 340) / 340 = 194.1%
    expect(result.markupPercent).toBeCloseTo(194.117647, 4)
  })

  it('считает прогноз прибыли и ROI от стартового бюджета', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')

    expect(result.monthlyProfit).toBe(33_500)
    expect(result.roiPercent).toBeCloseTo(33.5, 6)
  })
})

describe('computeUnitEconomics — невыкуп', () => {
  it('при выкупе 40% логистика умножается на 2.5 отправки', () => {
    const result = computeUnitEconomics({ ...base, buyoutPercent: 40 }, 'FBO', 'usn6')

    expect(result.shipmentsPerSale).toBeCloseTo(2.5, 6)
    expect(result.returnsPerSale).toBeCloseTo(1.5, 6)
    // 60 × 2.5 + 50 × 1.5 = 150 + 75 = 225
    expect(result.wbLogisticsPerSale).toBeCloseTo(225, 6)
  })

  it('комиссия и налог при невыкупе не растут — платятся только с продаж', () => {
    const result = computeUnitEconomics({ ...base, buyoutPercent: 35 }, 'FBO', 'usn6')

    expect(result.commissionPerSale).toBe(200)
    expect(result.taxPerSale).toBe(60)
  })

  it('низкий выкуп режет прибыль через логистику', () => {
    const full = computeUnitEconomics(base, 'FBO', 'usn6')
    const low = computeUnitEconomics({ ...base, buyoutPercent: 40 }, 'FBO', 'usn6')

    expect(full.netProfitPerUnit).toBe(335)
    // Разница = 225 − 60 = 165
    expect(low.netProfitPerUnit).toBeCloseTo(170, 6)
  })
})

describe('computeUnitEconomics — брак', () => {
  it('затраты негодных единиц перекладываются на годные', () => {
    const result = computeUnitEconomics({ ...base, defectPercent: 5 }, 'FBO', 'usn6')

    // 340 × 100/95 = 357.89
    expect(result.goodsCostPerSale).toBeCloseTo(357.894737, 4)
  })

  it('брак 0% не меняет себестоимость', () => {
    const result = computeUnitEconomics({ ...base, defectPercent: 0 }, 'FBO', 'usn6')

    expect(result.goodsCostPerSale).toBe(340)
  })
})

describe('computeUnitEconomics — налоговые режимы', () => {
  it('УСН 6% берёт налог с выручки', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')

    expect(result.taxPerSale).toBe(60)
  })

  it('УСН 15% берёт налог с разницы выручки и расходов', () => {
    const result = computeUnitEconomics({ ...base, taxPercent: 15 }, 'FBO', 'usn15')

    // Расходы без налога 605, база 395, налог 59.25
    expect(result.taxPerSale).toBeCloseTo(59.25, 6)
  })

  it('УСН 15% при убытке даёт нулевой налог, а не отрицательный', () => {
    const result = computeUnitEconomics(
      { ...base, sellingPrice: 400, taxPercent: 15 },
      'FBO',
      'usn15',
    )

    expect(result.taxPerSale).toBe(0)
  })
})

describe('computeUnitEconomics — схема FBO/FBS', () => {
  it('FBS исключает хранение WB из расчёта', () => {
    const fbo = computeUnitEconomics(base, 'FBO', 'usn6')
    const fbs = computeUnitEconomics(base, 'FBS', 'usn6')

    expect(fbo.storagePerSale).toBe(5)
    expect(fbs.storagePerSale).toBe(0)
    expect(fbs.netProfitPerUnit).toBe(340)
  })
})

describe('computeUnitEconomics — точка безубыточности', () => {
  it('считает, сколько единиц покрывают рекламный бюджет', () => {
    const result = computeUnitEconomics({ ...base, monthlyAdBudget: 30_000 }, 'FBO', 'usn6')

    // Вклад = 1000 − (340 + 60 + 5 + 200 + 0 + 60) = 335
    expect(result.contributionPerUnit).toBeCloseTo(335, 6)
    expect(result.breakEvenUnits).toBe(Math.ceil(30_000 / 335))
  })

  it('возвращает null, если вклад единицы неположителен', () => {
    const result = computeUnitEconomics(
      { ...base, sellingPrice: 400, monthlyAdBudget: 30_000 },
      'FBO',
      'usn6',
    )

    expect(result.contributionPerUnit).toBeLessThanOrEqual(0)
    expect(result.breakEvenUnits).toBeNull()
  })
})

describe('computeUnitEconomics — минимальная цена', () => {
  it('при минимальной цене прибыль равна нулю', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')
    expect(result.minViablePrice).not.toBeNull()

    const atMin = computeUnitEconomics(
      { ...base, sellingPrice: result.minViablePrice },
      'FBO',
      'usn6',
    )

    expect(atMin.netProfitPerUnit).toBeCloseTo(0, 6)
  })

  it('учитывает рекламу в минимальной цене', () => {
    const withoutAd = computeUnitEconomics(base, 'FBO', 'usn6')
    const withAd = computeUnitEconomics({ ...base, monthlyAdBudget: 20_000 }, 'FBO', 'usn6')

    expect(withAd.minViablePrice).toBeGreaterThan(withoutAd.minViablePrice ?? 0)
  })

  it('возвращает null, если комиссия и налог съедают всю цену', () => {
    const result = computeUnitEconomics(
      { ...base, wbCommissionPercent: 95, taxPercent: 6 },
      'FBO',
      'usn6',
    )

    expect(result.minViablePrice).toBeNull()
  })

  it('считает запас по цене как долю от цены продажи', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')
    expect(result.minViablePrice).not.toBeNull()

    const expected = ((1000 - (result.minViablePrice ?? 0)) / 1000) * 100
    expect(result.priceHeadroomPercent).toBeCloseTo(expected, 6)
  })
})

describe('computeUnitEconomics — защита от деления на ноль', () => {
  it('нулевой выкуп возвращает пустой результат, а не Infinity', () => {
    const result = computeUnitEconomics({ ...base, buyoutPercent: 0 }, 'FBO', 'usn6')

    expect(result.netProfitPerUnit).toBeNull()
    expect(result.shipmentsPerSale).toBeNull()
  })

  it('брак 100% возвращает пустой результат', () => {
    const result = computeUnitEconomics({ ...base, defectPercent: 100 }, 'FBO', 'usn6')

    expect(result.netProfitPerUnit).toBeNull()
  })

  it('нулевой план продаж не ломает расчёт рекламы на единицу', () => {
    const result = computeUnitEconomics(
      { ...base, plannedMonthlySales: 0, monthlyAdBudget: 10_000 },
      'FBO',
      'usn6',
    )

    expect(result.adPerSale).toBe(0)
    expect(Number.isFinite(result.netProfitPerUnit ?? NaN)).toBe(true)
  })

  it('нулевой стартовый бюджет даёт null в ROI, а не Infinity', () => {
    const result = computeUnitEconomics({ ...base, startingBudget: 0 }, 'FBO', 'usn6')

    expect(result.roiPercent).toBeNull()
    expect(result.capitalTurnsPerMonth).toBeNull()
  })

  it('нулевая цена возвращает пустой результат', () => {
    const result = computeUnitEconomics({ ...base, sellingPrice: 0 }, 'FBO', 'usn6')

    expect(result.netProfitPerUnit).toBeNull()
  })

  it('незаполненная закупочная цена возвращает пустой результат', () => {
    const result = computeUnitEconomics({ ...base, purchaseCost: null }, 'FBO', 'usn6')

    expect(result.netProfitPerUnit).toBeNull()
  })

  it('незаполненное хранение считается нулём, а не ломает расчёт', () => {
    const result = computeUnitEconomics({ ...base, storagePerUnit: null }, 'FBO', 'usn6')

    expect(result.storagePerSale).toBe(0)
    expect(result.netProfitPerUnit).toBe(340)
  })
})

describe('computeUnitEconomics — разложение стоимости', () => {
  it('сумма расходов и прибыли равна цене продажи', () => {
    const result = computeUnitEconomics(
      { ...base, buyoutPercent: 45, defectPercent: 3, monthlyAdBudget: 25_000 },
      'FBO',
      'usn6',
    )

    const total = result.costBreakdown.reduce((sum, row) => sum + row.amount, 0)
    expect(total).toBeCloseTo(1000, 6)
  })

  it('доли от цены в сумме дают 100%', () => {
    const result = computeUnitEconomics(base, 'FBO', 'usn6')

    const totalShare = result.costBreakdown.reduce((sum, row) => sum + (row.shareOfPrice ?? 0), 0)
    expect(totalShare).toBeCloseTo(100, 6)
  })
})
