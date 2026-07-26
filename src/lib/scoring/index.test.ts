import { describe, expect, it } from 'vitest'
import { computeScoring } from './index'
import { DEFAULT_PROFILE } from '../profile/defaultProfile'
import { RISK_LABELS } from './risk'
import { SAMPLE_INPUT } from '../sampleInput'
import type { ScoringInput } from '../../types/model'
import type { ScoringProfile } from '../../types/profile'

const profile = DEFAULT_PROFILE

describe('computeScoring — демонстрационный набор', () => {
  it('даёт жёлтый результат', () => {
    const result = computeScoring(SAMPLE_INPUT, profile)

    expect(result.light).toBe('yellow')
    expect(result.finalScore).toBeGreaterThanOrEqual(profile.trafficLight.yellowFrom)
    expect(result.finalScore).toBeLessThan(profile.trafficLight.greenFrom)
  })

  it('воспроизводится точно при повторном расчёте', () => {
    const first = computeScoring(SAMPLE_INPUT, profile)
    const second = computeScoring(SAMPLE_INPUT, profile)

    expect(second.finalScore).toBe(first.finalScore)
    expect(second.verdict.recommendation).toBe(first.verdict.recommendation)
  })

  it('не срабатывает ни один стоп-фактор', () => {
    const result = computeScoring(SAMPLE_INPUT, profile)

    expect(result.stopFactors).toHaveLength(0)
  })

  it('считает все шесть оценок в диапазоне 0–100', () => {
    const result = computeScoring(SAMPLE_INPUT, profile)

    expect(result.categories).toHaveLength(6)
    for (const category of result.categories) {
      expect(category.score).toBeGreaterThanOrEqual(0)
      expect(category.score).toBeLessThanOrEqual(100)
    }
  })

  it('формирует заключение со всеми секциями', () => {
    const { verdict } = computeScoring(SAMPLE_INPUT, profile)

    expect(verdict.recommendation).toContain('из 100')
    expect(verdict.advantages).toHaveLength(3)
    expect(verdict.weaknesses.length).toBeGreaterThan(0)
    expect(verdict.biggestLosses).toHaveLength(3)
    expect(verdict.nextStep).not.toBe('')
  })

  it('считает численные шаги для перехода в зелёную зону', () => {
    const { verdict } = computeScoring(SAMPLE_INPUT, profile)

    expect(verdict.nextColorGap).not.toBeNull()
    expect(verdict.nextColorSteps.length).toBeGreaterThan(0)
    for (const step of verdict.nextColorSteps) {
      expect(step.gain).toBeGreaterThan(0)
    }
  })
})

describe('computeScoring — качество заключения', () => {
  const riskLabels = Object.values(RISK_LABELS)

  it('не выдаёт отсутствие риска за преимущество ниши', () => {
    // «Риск блокировки: отсутствует» даёт 100 баллов, но преимуществом не является.
    const noRisks: ScoringInput = {
      ...SAMPLE_INPUT,
      risks: {
        returns: 'none',
        qualityControl: 'none',
        seasonality: 'none',
        cardBlock: 'none',
        dimensions: 'none',
        fragility: 'none',
        labelling: 'none',
        certification: 'none',
        supplierLock: 'none',
        copycat: 'none',
      },
    }

    const { verdict } = computeScoring(noRisks, profile)

    for (const advantage of verdict.advantages) {
      const mentionsRisk = riskLabels.some((label) => advantage.startsWith(label))
      expect(mentionsRisk).toBe(false)
    }
  })

  it('не заполняет слабые места одними рисками', () => {
    // При слабой конкуренции и высоких рисках в списке должно быть
    // хотя бы одно замечание не про риск.
    const mixed: ScoringInput = {
      ...SAMPLE_INPUT,
      competition: { ...SAMPLE_INPUT.competition, top10Share: 78, top20Share: 90 },
      risks: {
        returns: 'high',
        qualityControl: 'high',
        seasonality: 'high',
        cardBlock: 'high',
        dimensions: 'high',
        fragility: 'high',
        labelling: 'high',
        certification: 'high',
        supplierLock: 'high',
        copycat: 'high',
      },
    }

    const { verdict } = computeScoring(mixed, profile)
    const nonRisk = verdict.weaknesses.filter(
      (weakness) => !riskLabels.some((label) => weakness.startsWith(label)),
    )

    expect(verdict.weaknesses).toHaveLength(3)
    expect(nonRisk.length).toBeGreaterThan(0)
  })

  it('подставляет фактический порог из профиля в текст стоп-фактора', () => {
    const custom: ScoringProfile = {
      ...profile,
      stopFactors: { ...profile.stopFactors, lowMargin: { enabled: true, threshold: 25 } },
    }

    const result = computeScoring(SAMPLE_INPUT, custom)
    const marginFactor = result.stopFactors.find((factor) => factor.key === 'lowMargin')

    // Маржа набора 23,1% — ниже кастомного порога 25%, но выше дефолтного 15%.
    expect(marginFactor).toBeDefined()
    expect(marginFactor?.text).toContain('25%')
    expect(marginFactor?.text).not.toContain('15%')
  })

  it('помечает расчёт по пользовательскому профилю', () => {
    const custom: ScoringProfile = {
      ...profile,
      id: 'clothes',
      name: 'Одежда',
      builtIn: false,
    }

    const withCustom = computeScoring(SAMPLE_INPUT, custom)
    const withDefault = computeScoring(SAMPLE_INPUT, profile)

    expect(withCustom.verdict.profileNote).toContain('Одежда')
    expect(withDefault.verdict.profileNote).toBeNull()
  })

  it('при большом разрыве до следующего цвета не предлагает точечных правок', () => {
    const hopeless: ScoringInput = {
      ...SAMPLE_INPUT,
      market: {
        ...SAMPLE_INPUT.market,
        nicheRevenue: 1_100_000,
        nicheSales: 900,
        growth12m: -28,
        cardsWithSales: 60,
        totalCards: 900,
        lostRevenue: 0,
      },
      competition: {
        ...SAMPLE_INPUT.competition,
        top10Share: 82,
        top20Share: 94,
        newcomerRevenueShare: 2.5,
        medianReviewsTop20: 5_000,
        medianCardAgeTop20: 38,
        competitorCardQuality: 5,
        medianRatingTop20: 4.9,
      },
      // Слабый потенциал улучшения и высокие барьеры добивают балл
      // до безнадёжного разрыва, не задевая стоп-факторы.
      improvements: {
        design: false,
        material: false,
        bundleContents: false,
        packaging: false,
        instruction: false,
        gift: false,
        premiumVersion: false,
        budgetVersion: false,
        colors: false,
        sizes: false,
        sets: false,
        productLine: false,
      },
      barriers: {
        supplierSearch: 5,
        production: 5,
        certification: 5,
        startingCapital: 5,
        copyDifficulty: 1,
        brandPotential: 1,
      },
    }

    const result = computeScoring(hopeless, profile)

    // Стоп-факторов быть не должно — проверяется именно разрыв по баллу.
    expect(result.stopFactors).toHaveLength(0)
    expect(result.verdict.nextColorGap).toBeGreaterThan(20)
    expect(result.verdict.nextColorSteps).toHaveLength(0)
    expect(result.verdict.nextColorNote).toContain('Разрыв слишком велик')
  })

  it('при сработавшем стоп-факторе не предлагает добор баллов', () => {
    const stopped: ScoringInput = {
      ...SAMPLE_INPUT,
      economics: { ...SAMPLE_INPUT.economics, buyoutPercent: 25 },
    }

    const { verdict } = computeScoring(stopped, profile)

    expect(verdict.nextColorSteps).toHaveLength(0)
    expect(verdict.nextColorNote).toContain('стоп-фактор')
  })
})

describe('computeScoring — влияние профиля', () => {
  it('изменение порога маржи меняет итоговый балл', () => {
    // Ловит функции, забывшие читать порог из профиля.
    const strict: ScoringProfile = {
      ...profile,
      economy: {
        ...profile.economy,
        metrics: {
          ...profile.economy.metrics,
          marginPercent: {
            ...profile.economy.metrics.marginPercent,
            points: [
              { value: 0, score: 0 },
              { value: 60, score: 50 },
              { value: 90, score: 100 },
            ],
          },
        },
      },
    }

    const base = computeScoring(SAMPLE_INPUT, profile)
    const withStrict = computeScoring(SAMPLE_INPUT, strict)

    expect(withStrict.finalScore).not.toBe(base.finalScore)
    expect(withStrict.finalScore).toBeLessThan(base.finalScore)
  })

  it('изменение весов категорий меняет итоговый балл', () => {
    const economyOnly: ScoringProfile = {
      ...profile,
      categoryWeights: {
        economy: 100,
        competition: 0,
        market: 0,
        risk: 0,
        improvement: 0,
        scalability: 0,
      },
    }

    const base = computeScoring(SAMPLE_INPUT, profile)
    const shifted = computeScoring(SAMPLE_INPUT, economyOnly)
    const economy = shifted.categories.find((category) => category.key === 'economy')

    expect(shifted.finalScore).not.toBe(base.finalScore)
    expect(economy).toBeDefined()
    expect(shifted.rawScore).toBeCloseTo(economy?.score ?? 0, 6)
  })

  it('изменение границ светофора меняет цвет без изменения балла', () => {
    const lenient: ScoringProfile = {
      ...profile,
      trafficLight: { ...profile.trafficLight, greenFrom: 50, yellowFrom: 30 },
    }

    const base = computeScoring(SAMPLE_INPUT, profile)
    const relaxed = computeScoring(SAMPLE_INPUT, lenient)

    expect(relaxed.finalScore).toBeCloseTo(base.finalScore, 6)
    expect(base.light).toBe('yellow')
    expect(relaxed.light).toBe('green')
  })

  it('отключение стоп-фактора убирает его из сработавших', () => {
    const lowMarginInput: ScoringInput = {
      ...SAMPLE_INPUT,
      economics: { ...SAMPLE_INPUT.economics, sellingPrice: 620 },
    }

    const withFactor = computeScoring(lowMarginInput, profile)
    expect(withFactor.stopFactors.some((factor) => factor.key === 'lowMargin')).toBe(true)

    const disabled: ScoringProfile = {
      ...profile,
      stopFactors: {
        ...profile.stopFactors,
        lowMargin: { enabled: false, threshold: 15 },
      },
    }

    const without = computeScoring(lowMarginInput, disabled)
    expect(without.stopFactors.some((factor) => factor.key === 'lowMargin')).toBe(false)
    expect(without.disabledStopFactorIds).toContain(2)
    expect(without.verdict.disabledStopFactors[0]).toContain('№2')
  })

  it('отключение штрафа за барьеры повышает итог', () => {
    const noBarrier: ScoringProfile = {
      ...profile,
      entryBarrier: { ...profile.entryBarrier, enabled: false },
    }

    const base = computeScoring(SAMPLE_INPUT, profile)
    const without = computeScoring(SAMPLE_INPUT, noBarrier)

    expect(base.entryBarrierPenalty).toBeGreaterThan(0)
    expect(without.entryBarrierPenalty).toBe(0)
    expect(without.finalScore).toBeGreaterThan(base.finalScore)
  })

  it('изменение множителя риска меняет оценку рисков', () => {
    const harsh: ScoringProfile = {
      ...profile,
      risk: {
        ...profile.risk,
        multipliers: { ...profile.risk.multipliers, copycat: 10 },
      },
    }

    const base = computeScoring(SAMPLE_INPUT, profile)
    const withHarsh = computeScoring(SAMPLE_INPUT, harsh)

    const baseRisk = base.categories.find((category) => category.key === 'risk')?.score ?? 0
    const harshRisk = withHarsh.categories.find((category) => category.key === 'risk')?.score ?? 0

    // Риск копирования в наборе высокий, поэтому рост множителя роняет оценку.
    expect(harshRisk).toBeLessThan(baseRisk)
  })

  it('несумма весов нормализуется и помечается флагом', () => {
    const doubled: ScoringProfile = {
      ...profile,
      categoryWeights: {
        economy: 60,
        competition: 50,
        market: 40,
        risk: 20,
        improvement: 16,
        scalability: 14,
      },
    }

    const base = computeScoring(SAMPLE_INPUT, profile)
    const scaled = computeScoring(SAMPLE_INPUT, doubled)

    // Все веса удвоены — пропорции те же, значит и балл тот же.
    expect(scaled.finalScore).toBeCloseTo(base.finalScore, 6)
    expect(scaled.weightsWereNormalized).toBe(true)
    expect(base.weightsWereNormalized).toBe(false)
  })
})

describe('computeScoring — светофор', () => {
  it('стоп-фактор даёт красный независимо от балла', () => {
    const badBuyout: ScoringInput = {
      ...SAMPLE_INPUT,
      economics: { ...SAMPLE_INPUT.economics, buyoutPercent: 25 },
    }

    const result = computeScoring(badBuyout, profile)

    expect(result.light).toBe('red')
    expect(result.stopFactors.some((factor) => factor.key === 'lowBuyout')).toBe(true)
  })

  it('провальная частная оценка запрещает зелёный', () => {
    // Ниша монополизирована ровно до порога стоп-фактора, но не выше.
    const weakCompetition: ScoringInput = {
      ...SAMPLE_INPUT,
      competition: {
        ...SAMPLE_INPUT.competition,
        top10Share: 84,
        top20Share: 95,
        newcomerRevenueShare: 2.5,
        medianReviewsTop20: 6_000,
        medianCardAgeTop20: 40,
        competitorCardQuality: 5,
        medianRatingTop20: 4.9,
      },
    }

    const lenient: ScoringProfile = {
      ...profile,
      trafficLight: { ...profile.trafficLight, greenFrom: 30, yellowFrom: 10 },
    }

    const result = computeScoring(weakCompetition, lenient)
    const competition = result.categories.find((category) => category.key === 'competition')

    expect(result.stopFactors).toHaveLength(0)
    expect(competition?.score).toBeLessThan(profile.trafficLight.weakBlockThreshold)
    expect(result.light).toBe('yellow')
    expect(result.lightCappedByWeakBlock).toBe(true)
  })

  it('нулевой порог провального блока отключает правило', () => {
    const weakCompetition: ScoringInput = {
      ...SAMPLE_INPUT,
      competition: {
        ...SAMPLE_INPUT.competition,
        top10Share: 84,
        top20Share: 95,
        newcomerRevenueShare: 2.5,
        medianReviewsTop20: 6_000,
        medianCardAgeTop20: 40,
        competitorCardQuality: 5,
        medianRatingTop20: 4.9,
      },
    }

    const noRule: ScoringProfile = {
      ...profile,
      trafficLight: { greenFrom: 30, yellowFrom: 10, weakBlockThreshold: 0 },
    }

    const result = computeScoring(weakCompetition, noRule)

    expect(result.light).toBe('green')
    expect(result.lightCappedByWeakBlock).toBe(false)
  })
})

describe('computeScoring — устойчивость к пустому вводу', () => {
  it('не падает на полностью пустых числовых полях', () => {
    const empty: ScoringInput = {
      ...SAMPLE_INPUT,
      market: {
        nicheRevenue: null,
        nicheSales: null,
        growth12m: null,
        activeSellers: null,
        totalCards: null,
        cardsWithSales: null,
        lostRevenue: null,
        medianPrice: null,
      },
      competition: {
        top10Share: null,
        top20Share: null,
        medianReviewsTop20: null,
        medianRatingTop20: null,
        newSellers30d: null,
        newcomerRevenueShare: null,
        medianCardAgeTop20: null,
        adSaturation: null,
        competitorCardQuality: null,
      },
      economics: {
        sellingPrice: null,
        purchaseCost: null,
        deliveryToWarehouse: null,
        packaging: null,
        wbCommissionPercent: null,
        wbLogisticsPerShipment: null,
        reverseLogisticsPerReturn: null,
        storagePerUnit: null,
        buyoutPercent: null,
        plannedMonthlySales: null,
        monthlyAdBudget: null,
        defectPercent: null,
        taxPercent: null,
        otherCostsPerUnit: null,
        startingBudget: null,
      },
    }

    const result = computeScoring(empty, profile)

    expect(Number.isFinite(result.finalScore)).toBe(true)
    expect(result.finalScore).toBeGreaterThanOrEqual(0)
    expect(result.finalScore).toBeLessThanOrEqual(100)
  })

  it('незаполненная реклама в ТОП не применяет модификатор', () => {
    const withoutAd: ScoringInput = {
      ...SAMPLE_INPUT,
      competition: { ...SAMPLE_INPUT.competition, adSaturation: null },
    }

    const result = computeScoring(withoutAd, profile)
    const competition = result.categories.find((category) => category.key === 'competition')
    const adModifiers = competition?.modifiers.filter((modifier) =>
      modifier.key.includes('AdSaturation'),
    )

    expect(adModifiers).toHaveLength(0)
  })
})
