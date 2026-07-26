import type {
  AppliedModifier,
  CategoryScore,
  CompetitionDerived,
  CompetitionInput,
  MarketDerived,
  SubScore,
} from '../../types/model'
import type { ScoringProfile } from '../../types/profile'
import { formatCount, formatDecimal, formatPercent } from '../format'
import { clamp, score, weightedAverage } from '../interpolate'

const QUALITY_LABELS: Readonly<Record<number, string>> = {
  1: 'слабые',
  2: 'ниже среднего',
  3: 'средние',
  4: 'сильные',
  5: 'профессиональные',
}

function qualityLabel(value: number | null): string {
  if (value === null) return '—'
  return QUALITY_LABELS[Math.round(value)] ?? String(value)
}

/**
 * Оценка конкуренции и проходимости. Высокий балл означает благоприятные
 * условия для входа, то есть низкую или преодолимую конкуренцию.
 *
 * Инверсия у доли ТОП-10, отзывов, возраста карточек и качества
 * конкурентов задана порядком баллов в контрольных точках профиля.
 */
export function scoreCompetition(
  competition: CompetitionInput,
  competitionDerived: CompetitionDerived,
  marketDerived: MarketDerived,
  profile: ScoringProfile,
): CategoryScore {
  const config = profile.competition
  const metrics = config.metrics

  const subScores: readonly SubScore[] = [
    {
      key: 'newcomerRevenueShare',
      label: 'Доля выручки у новинок младше 3 месяцев',
      value: competition.newcomerRevenueShare,
      formattedValue: formatPercent(competition.newcomerRevenueShare),
      score: score(competition.newcomerRevenueShare, metrics.newcomerRevenueShare.points),
      weight: metrics.newcomerRevenueShare.weight,
      advantageText: `Высокая проходимость: новинки младше 3 месяцев берут ${formatPercent(competition.newcomerRevenueShare)} выручки ниши`,
      weaknessText: `Ниша плохо пускает новых игроков: новинки берут только ${formatPercent(competition.newcomerRevenueShare)} выручки`,
    },
    {
      key: 'top10Share',
      label: 'Доля выручки ТОП-10 продавцов',
      value: competition.top10Share,
      formattedValue: formatPercent(competition.top10Share),
      score: score(competition.top10Share, metrics.top10Share.points),
      weight: metrics.top10Share.weight,
      advantageText: `Спрос не сконцентрирован: ТОП-10 занимает ${formatPercent(competition.top10Share)} выручки`,
      weaknessText: `Высокая концентрация: ТОП-10 продавцов занимает ${formatPercent(competition.top10Share)} выручки`,
    },
    {
      key: 'medianReviewsTop20',
      label: 'Медианное число отзывов в ТОП-20',
      value: competition.medianReviewsTop20,
      formattedValue: `${formatCount(competition.medianReviewsTop20)} отзывов`,
      score: score(competition.medianReviewsTop20, metrics.medianReviewsTop20.points),
      weight: metrics.medianReviewsTop20.weight,
      advantageText: `Низкий порог по отзывам: у лидеров медиана ${formatCount(competition.medianReviewsTop20)} отзывов`,
      weaknessText: `Большой отрыв по отзывам: у лидеров медиана ${formatCount(competition.medianReviewsTop20)} отзывов`,
    },
    {
      key: 'medianCardAgeTop20',
      label: 'Медианный возраст карточек ТОП-20',
      value: competition.medianCardAgeTop20,
      formattedValue: `${formatDecimal(competition.medianCardAgeTop20)} мес`,
      score: score(competition.medianCardAgeTop20, metrics.medianCardAgeTop20.points),
      weight: metrics.medianCardAgeTop20.weight,
      advantageText: `Лидеры молодые: медианный возраст карточек ТОП-20 ${formatDecimal(competition.medianCardAgeTop20)} мес`,
      weaknessText: `Лидеры давно закрепились: медианный возраст карточек ТОП-20 ${formatDecimal(competition.medianCardAgeTop20)} мес`,
    },
    {
      key: 'competitorCardQuality',
      label: 'Качество карточек конкурентов',
      value: competition.competitorCardQuality,
      formattedValue: `${formatDecimal(competition.competitorCardQuality, 0)} из 5 (${qualityLabel(competition.competitorCardQuality)})`,
      score: score(competition.competitorCardQuality, metrics.competitorCardQuality.points),
      weight: metrics.competitorCardQuality.weight,
      advantageText: `Карточки конкурентов ${qualityLabel(competition.competitorCardQuality)} — есть чем перебить контентом`,
      weaknessText: `Карточки конкурентов ${qualityLabel(competition.competitorCardQuality)} — контентом выделиться сложно`,
    },
    {
      key: 'cardsPerSeller',
      label: 'Карточек на продавца',
      value: marketDerived.cardsPerSeller,
      formattedValue: formatDecimal(marketDerived.cardsPerSeller),
      score: score(marketDerived.cardsPerSeller, metrics.cardsPerSeller.points),
      weight: metrics.cardsPerSeller.weight,
      advantageText: `Ниша не засыпана SKU: ${formatDecimal(marketDerived.cardsPerSeller)} карточек на продавца`,
      weaknessText: `Ниша насыщена ассортиментом: ${formatDecimal(marketDerived.cardsPerSeller)} карточек на продавца`,
    },
  ]

  const base = weightedAverage(subScores)
  const modifiers = collectModifiers(competition, competitionDerived, profile)
  const total = modifiers.reduce((sum, modifier) => sum + modifier.delta, base)

  return {
    key: 'competition',
    label: 'Конкуренция',
    score: clamp(total),
    weight: profile.categoryWeights.competition,
    subScores,
    modifiers,
  }
}

function collectModifiers(
  competition: CompetitionInput,
  derived: CompetitionDerived,
  profile: ScoringProfile,
): readonly AppliedModifier[] {
  const config = profile.competition
  const applied: AppliedModifier[] = []

  const rating = competition.medianRatingTop20
  if (rating !== null) {
    if (config.weakLeaderRating.enabled && rating <= config.weakLeaderRating.threshold) {
      applied.push({
        key: 'weakLeaderRating',
        label: `Рейтинг лидеров ${formatDecimal(rating, 2)} — качество можно перебить`,
        delta: config.weakLeaderRating.delta,
      })
    } else if (
      config.strongLeaderRating.enabled &&
      rating >= config.strongLeaderRating.threshold
    ) {
      applied.push({
        key: 'strongLeaderRating',
        label: `Рейтинг лидеров ${formatDecimal(rating, 2)} — конкуренты сильны по качеству`,
        delta: config.strongLeaderRating.delta,
      })
    }
  }

  const inflow = derived.sellerInflowPercent
  if (config.sellerInflow.enabled && inflow !== null && inflow >= config.sellerInflow.threshold) {
    applied.push({
      key: 'sellerInflow',
      label: `Приток новых продавцов ${formatPercent(inflow)} в месяц — вероятен демпинг`,
      delta: config.sellerInflow.delta,
    })
  }

  // Незаполненное поле рекламы не применяет модификатор и не перераспределяет веса.
  const adSaturation = competition.adSaturation
  if (adSaturation !== null) {
    if (config.highAdSaturation.enabled && adSaturation >= config.highAdSaturation.threshold) {
      applied.push({
        key: 'highAdSaturation',
        label: `Реклама у ${formatPercent(adSaturation)} карточек ТОП — вход только через выкуп ставок`,
        delta: config.highAdSaturation.delta,
      })
    } else if (
      config.lowAdSaturation.enabled &&
      adSaturation <= config.lowAdSaturation.threshold
    ) {
      applied.push({
        key: 'lowAdSaturation',
        label: `Реклама только у ${formatPercent(adSaturation)} карточек ТОП — ставки недорогие`,
        delta: config.lowAdSaturation.delta,
      })
    }
  }

  return applied
}
