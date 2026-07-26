import type {
  CompetitionDerived,
  CompetitionInput,
  MarketDerived,
  MarketInput,
} from '../types/model'
import { safeDivide } from './interpolate'

/**
 * Производные величины Блока 1. Ни одна из них не вводится руками:
 * если показатель выводится из других полей, он не должен быть полем ввода.
 */
export function computeMarketDerived(market: MarketInput): MarketDerived {
  const cardsWithSalesRatio = safeDivide(market.cardsWithSales, market.totalCards)
  const lostRevenueRatio = safeDivide(market.lostRevenue, market.nicheRevenue)

  return {
    revenuePerSeller: safeDivide(market.nicheRevenue, market.activeSellers),
    revenuePerCard: safeDivide(market.nicheRevenue, market.cardsWithSales),
    salesPerCard: safeDivide(market.nicheSales, market.cardsWithSales),
    averageCheck: safeDivide(market.nicheRevenue, market.nicheSales),
    cardsWithSalesShare: cardsWithSalesRatio === null ? null : cardsWithSalesRatio * 100,
    cardsPerSeller: safeDivide(market.totalCards, market.activeSellers),
    capacityForNewcomer: null,
    lostRevenueShare: lostRevenueRatio === null ? null : lostRevenueRatio * 100,
  }
}

/**
 * Ёмкость на нового игрока считается отдельно, потому что ей нужна
 * доля ТОП-20 из Блока 2.
 */
export function computeCapacityForNewcomer(
  market: MarketInput,
  competition: CompetitionInput,
): number | null {
  const revenue = market.nicheRevenue
  const top20 = competition.top20Share

  if (revenue === null || top20 === null) return null
  if (!Number.isFinite(revenue) || !Number.isFinite(top20)) return null

  return (revenue * Math.max(0, 100 - top20)) / 100
}

/** Производные величины Блока 2. */
export function computeCompetitionDerived(
  competition: CompetitionInput,
  market: MarketInput,
): CompetitionDerived {
  const top10 = competition.top10Share
  const top20 = competition.top20Share

  const top20WithoutTop10 =
    top10 === null || top20 === null ? null : Math.max(0, top20 - top10)

  const inflowRatio = safeDivide(competition.newSellers30d, market.activeSellers)

  return {
    top20WithoutTop10,
    sellerInflowPercent: inflowRatio === null ? null : inflowRatio * 100,
  }
}
