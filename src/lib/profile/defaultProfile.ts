import { PROFILE_SCHEMA_VERSION, type ScoringProfile } from '../../types/profile'

/**
 * Единственное место в проекте, где пороги записаны литералами.
 * Вся расчётная логика читает их из переданного профиля, а не отсюда.
 *
 * Значения — общие ориентиры по маркетплейсу. Для конкретной категории
 * (одежда, товары для дома, электроника) их следует настроить в
 * интерфейсе и сохранить как отдельный профиль.
 */
export const DEFAULT_PROFILE: ScoringProfile = {
  schemaVersion: PROFILE_SCHEMA_VERSION,
  id: 'default',
  name: 'По умолчанию',
  builtIn: true,

  categoryWeights: {
    economy: 30,
    competition: 25,
    market: 20,
    risk: 10,
    improvement: 8,
    scalability: 7,
  },

  market: {
    metrics: {
      nicheRevenue: {
        weight: 25,
        points: [
          { value: 1_000_000, score: 0 },
          { value: 5_000_000, score: 40 },
          { value: 20_000_000, score: 70 },
          { value: 50_000_000, score: 90 },
          { value: 150_000_000, score: 100 },
        ],
      },
      growth12m: {
        weight: 25,
        points: [
          { value: -30, score: 0 },
          { value: -10, score: 20 },
          { value: 0, score: 40 },
          { value: 20, score: 65 },
          { value: 50, score: 85 },
          { value: 100, score: 100 },
        ],
      },
      revenuePerCard: {
        weight: 20,
        points: [
          { value: 10_000, score: 0 },
          { value: 30_000, score: 40 },
          { value: 80_000, score: 70 },
          { value: 200_000, score: 90 },
          { value: 500_000, score: 100 },
        ],
      },
      salesPerCard: {
        weight: 15,
        points: [
          { value: 2, score: 0 },
          { value: 10, score: 40 },
          { value: 30, score: 70 },
          { value: 80, score: 90 },
          { value: 200, score: 100 },
        ],
      },
      cardsWithSalesShare: {
        weight: 15,
        points: [
          { value: 10, score: 0 },
          { value: 25, score: 35 },
          { value: 40, score: 60 },
          { value: 60, score: 85 },
          { value: 80, score: 100 },
        ],
      },
    },
    lostRevenueBonus: {
      enabled: true,
      threshold: 15,
      delta: 5,
      threshold2: 30,
      delta2: 8,
    },
  },

  competition: {
    metrics: {
      newcomerRevenueShare: {
        weight: 30,
        points: [
          { value: 2, score: 0 },
          { value: 5, score: 30 },
          { value: 10, score: 55 },
          { value: 15, score: 75 },
          { value: 25, score: 95 },
          { value: 40, score: 100 },
        ],
      },
      // Инверсия задана порядком баллов: больше доля ТОП-10 — меньше балл.
      top10Share: {
        weight: 25,
        points: [
          { value: 20, score: 100 },
          { value: 35, score: 85 },
          { value: 50, score: 65 },
          { value: 65, score: 40 },
          { value: 80, score: 15 },
          { value: 90, score: 0 },
        ],
      },
      medianReviewsTop20: {
        weight: 20,
        points: [
          { value: 20, score: 100 },
          { value: 100, score: 80 },
          { value: 400, score: 55 },
          { value: 1_000, score: 30 },
          { value: 3_000, score: 10 },
          { value: 8_000, score: 0 },
        ],
      },
      medianCardAgeTop20: {
        weight: 10,
        points: [
          { value: 3, score: 100 },
          { value: 8, score: 75 },
          { value: 15, score: 50 },
          { value: 24, score: 25 },
          { value: 36, score: 5 },
          { value: 48, score: 0 },
        ],
      },
      competitorCardQuality: {
        weight: 10,
        points: [
          { value: 1, score: 100 },
          { value: 2, score: 80 },
          { value: 3, score: 55 },
          { value: 4, score: 25 },
          { value: 5, score: 5 },
        ],
      },
      cardsPerSeller: {
        weight: 5,
        points: [
          { value: 1, score: 100 },
          { value: 3, score: 70 },
          { value: 6, score: 45 },
          { value: 12, score: 20 },
          { value: 25, score: 0 },
        ],
      },
    },
    weakLeaderRating: { enabled: true, threshold: 4.3, delta: 8 },
    strongLeaderRating: { enabled: true, threshold: 4.8, delta: -5 },
    sellerInflow: { enabled: true, threshold: 15, delta: -5 },
    highAdSaturation: { enabled: true, threshold: 80, delta: -8 },
    lowAdSaturation: { enabled: true, threshold: 30, delta: 5 },
  },

  economy: {
    metrics: {
      marginPercent: {
        weight: 35,
        points: [
          { value: 0, score: 0 },
          { value: 10, score: 20 },
          { value: 15, score: 40 },
          { value: 20, score: 60 },
          { value: 30, score: 85 },
          { value: 40, score: 100 },
        ],
      },
      roiPercent: {
        weight: 25,
        points: [
          { value: 0, score: 0 },
          { value: 10, score: 25 },
          { value: 20, score: 45 },
          { value: 35, score: 70 },
          { value: 50, score: 88 },
          { value: 80, score: 100 },
        ],
      },
      netProfitPerUnit: {
        weight: 20,
        points: [
          { value: 0, score: 0 },
          { value: 50, score: 25 },
          { value: 150, score: 50 },
          { value: 300, score: 75 },
          { value: 600, score: 92 },
          { value: 1_200, score: 100 },
        ],
      },
      monthlyProfit: {
        weight: 10,
        points: [
          { value: 0, score: 0 },
          { value: 30_000, score: 30 },
          { value: 100_000, score: 60 },
          { value: 300_000, score: 85 },
          { value: 800_000, score: 100 },
        ],
      },
      priceHeadroomPercent: {
        weight: 10,
        points: [
          { value: 0, score: 0 },
          { value: 10, score: 35 },
          { value: 20, score: 60 },
          { value: 35, score: 85 },
          { value: 50, score: 100 },
        ],
      },
    },
    breakEvenAbovePlan: { enabled: true, threshold: 0, delta: -20 },
    pricePremium: { enabled: true, threshold: 30, delta: -10 },
    priceDumping: { enabled: true, threshold: 25, delta: -8 },
  },

  risk: {
    multipliers: {
      returns: 3.0,
      qualityControl: 2.5,
      seasonality: 2.0,
      cardBlock: 2.0,
      dimensions: 1.8,
      fragility: 1.5,
      labelling: 1.5,
      certification: 1.5,
      supplierLock: 1.2,
      copycat: 1.0,
    },
    defectPenalty: {
      enabled: true,
      threshold: 5,
      delta: -10,
      threshold2: 10,
      delta2: -20,
    },
  },

  improvement: {
    noDifferentiatorPenalty: { enabled: true, threshold: 0, delta: -20 },
  },

  scalability: {
    metrics: {
      capacityRatio: {
        weight: 30,
        points: [
          { value: 3, score: 0 },
          { value: 10, score: 40 },
          { value: 30, score: 70 },
          { value: 100, score: 90 },
          { value: 300, score: 100 },
        ],
      },
      brandPotential: {
        weight: 25,
        points: [
          { value: 1, score: 0 },
          { value: 2, score: 25 },
          { value: 3, score: 50 },
          { value: 4, score: 78 },
          { value: 5, score: 100 },
        ],
      },
      copyDifficulty: {
        weight: 20,
        points: [
          { value: 1, score: 10 },
          { value: 2, score: 35 },
          { value: 3, score: 55 },
          { value: 4, score: 80 },
          { value: 5, score: 100 },
        ],
      },
      productLinePotential: {
        weight: 15,
        points: [
          { value: 0, score: 0 },
          { value: 1, score: 55 },
          { value: 2, score: 100 },
        ],
      },
      barrierProtection: {
        weight: 10,
        points: [
          { value: 1, score: 20 },
          { value: 2, score: 45 },
          { value: 3, score: 65 },
          { value: 4, score: 85 },
          { value: 5, score: 100 },
        ],
      },
    },
  },

  entryBarrier: {
    enabled: true,
    points: [
      { value: 1, score: 0 },
      { value: 2, score: 2 },
      { value: 3, score: 5 },
      { value: 4, score: 9 },
      { value: 5, score: 14 },
    ],
  },

  stopFactors: {
    nonPositiveProfit: { enabled: true, threshold: 0 },
    lowMargin: { enabled: true, threshold: 15 },
    lowRoi: { enabled: true, threshold: 20 },
    breakEvenAbovePlan: { enabled: true, threshold: 0 },
    top10Monopoly: { enabled: true, threshold: 85 },
    noNewcomers: { enabled: true, threshold: 2 },
    lowBuyout: { enabled: true, threshold: 30 },
    returnsPlusDefects: { enabled: true, threshold: 5 },
    priceBelowViable: { enabled: true, threshold: 0 },
    budgetTooSmall: { enabled: true, threshold: 0 },
  },

  trafficLight: {
    greenFrom: 75,
    yellowFrom: 55,
    weakBlockThreshold: 25,
  },
}
