import {
  PROFILE_SCHEMA_VERSION,
  type ControlPoint,
  type ScoringProfile,
} from '../../types/profile'
import { DEFAULT_PROFILE } from './defaultProfile'

export interface ProfileParseResult {
  readonly profile: ScoringProfile
  /** Список подставленных из дефолта полей — показывается пользователю. */
  readonly repairedFields: readonly string[]
  readonly fellBackToDefault: boolean
  readonly error: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function parsePoints(value: unknown): readonly ControlPoint[] | null {
  if (!Array.isArray(value) || value.length < 2) return null

  const points: ControlPoint[] = []
  for (const item of value) {
    if (!isRecord(item)) return null
    if (!isFiniteNumber(item.value) || !isFiniteNumber(item.score)) return null
    points.push({ value: item.value, score: item.score })
  }

  return points
}

/**
 * Восстанавливает профиль из произвольных данных: localStorage или
 * импортированного JSON. Недостающие и битые поля берутся из дефолта,
 * а не приводят к молчаливой поломке расчёта.
 */
export function parseProfile(raw: unknown): ProfileParseResult {
  if (!isRecord(raw)) {
    return {
      profile: DEFAULT_PROFILE,
      repairedFields: [],
      fellBackToDefault: true,
      error: 'Файл профиля не содержит объекта настроек',
    }
  }

  const version = raw.schemaVersion
  if (isFiniteNumber(version) && version > PROFILE_SCHEMA_VERSION) {
    return {
      profile: DEFAULT_PROFILE,
      repairedFields: [],
      fellBackToDefault: true,
      error: `Профиль создан в более новой версии приложения (схема ${version}, поддерживается ${PROFILE_SCHEMA_VERSION}). Сбросьте настройки или обновите приложение.`,
    }
  }

  const repaired: string[] = []

  const profile: ScoringProfile = {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    id: typeof raw.id === 'string' && raw.id !== '' ? raw.id : DEFAULT_PROFILE.id,
    name: typeof raw.name === 'string' && raw.name.trim() !== '' ? raw.name : 'Импортированный',
    // Импортированный профиль никогда не встроенный: его можно править и удалять.
    builtIn: raw.id === DEFAULT_PROFILE.id,
    categoryWeights: mergeNumberRecord(
      raw.categoryWeights,
      DEFAULT_PROFILE.categoryWeights,
      'categoryWeights',
      repaired,
    ),
    market: {
      metrics: mergeMetrics(
        isRecord(raw.market) ? raw.market.metrics : undefined,
        DEFAULT_PROFILE.market.metrics,
        'market.metrics',
        repaired,
      ),
      lostRevenueBonus: mergeDualModifier(
        isRecord(raw.market) ? raw.market.lostRevenueBonus : undefined,
        DEFAULT_PROFILE.market.lostRevenueBonus,
        'market.lostRevenueBonus',
        repaired,
      ),
    },
    competition: {
      metrics: mergeMetrics(
        isRecord(raw.competition) ? raw.competition.metrics : undefined,
        DEFAULT_PROFILE.competition.metrics,
        'competition.metrics',
        repaired,
      ),
      weakLeaderRating: mergeModifier(
        isRecord(raw.competition) ? raw.competition.weakLeaderRating : undefined,
        DEFAULT_PROFILE.competition.weakLeaderRating,
        'competition.weakLeaderRating',
        repaired,
      ),
      strongLeaderRating: mergeModifier(
        isRecord(raw.competition) ? raw.competition.strongLeaderRating : undefined,
        DEFAULT_PROFILE.competition.strongLeaderRating,
        'competition.strongLeaderRating',
        repaired,
      ),
      sellerInflow: mergeModifier(
        isRecord(raw.competition) ? raw.competition.sellerInflow : undefined,
        DEFAULT_PROFILE.competition.sellerInflow,
        'competition.sellerInflow',
        repaired,
      ),
      highAdSaturation: mergeModifier(
        isRecord(raw.competition) ? raw.competition.highAdSaturation : undefined,
        DEFAULT_PROFILE.competition.highAdSaturation,
        'competition.highAdSaturation',
        repaired,
      ),
      lowAdSaturation: mergeModifier(
        isRecord(raw.competition) ? raw.competition.lowAdSaturation : undefined,
        DEFAULT_PROFILE.competition.lowAdSaturation,
        'competition.lowAdSaturation',
        repaired,
      ),
    },
    economy: {
      metrics: mergeMetrics(
        isRecord(raw.economy) ? raw.economy.metrics : undefined,
        DEFAULT_PROFILE.economy.metrics,
        'economy.metrics',
        repaired,
      ),
      breakEvenAbovePlan: mergeModifier(
        isRecord(raw.economy) ? raw.economy.breakEvenAbovePlan : undefined,
        DEFAULT_PROFILE.economy.breakEvenAbovePlan,
        'economy.breakEvenAbovePlan',
        repaired,
      ),
      pricePremium: mergeModifier(
        isRecord(raw.economy) ? raw.economy.pricePremium : undefined,
        DEFAULT_PROFILE.economy.pricePremium,
        'economy.pricePremium',
        repaired,
      ),
      priceDumping: mergeModifier(
        isRecord(raw.economy) ? raw.economy.priceDumping : undefined,
        DEFAULT_PROFILE.economy.priceDumping,
        'economy.priceDumping',
        repaired,
      ),
    },
    risk: {
      multipliers: mergeNumberRecord(
        isRecord(raw.risk) ? raw.risk.multipliers : undefined,
        DEFAULT_PROFILE.risk.multipliers,
        'risk.multipliers',
        repaired,
      ),
      defectPenalty: mergeDualModifier(
        isRecord(raw.risk) ? raw.risk.defectPenalty : undefined,
        DEFAULT_PROFILE.risk.defectPenalty,
        'risk.defectPenalty',
        repaired,
      ),
    },
    improvement: {
      noDifferentiatorPenalty: mergeModifier(
        isRecord(raw.improvement) ? raw.improvement.noDifferentiatorPenalty : undefined,
        DEFAULT_PROFILE.improvement.noDifferentiatorPenalty,
        'improvement.noDifferentiatorPenalty',
        repaired,
      ),
    },
    scalability: {
      metrics: mergeMetrics(
        isRecord(raw.scalability) ? raw.scalability.metrics : undefined,
        DEFAULT_PROFILE.scalability.metrics,
        'scalability.metrics',
        repaired,
      ),
    },
    entryBarrier: mergeEntryBarrier(raw.entryBarrier, repaired),
    stopFactors: mergeStopFactors(raw.stopFactors, repaired),
    trafficLight: mergeTrafficLight(raw.trafficLight, repaired),
  }

  return { profile, repairedFields: repaired, fellBackToDefault: false, error: null }
}

function mergeNumberRecord<K extends string>(
  raw: unknown,
  fallback: Readonly<Record<K, number>>,
  path: string,
  repaired: string[],
): Record<K, number> {
  const source = isRecord(raw) ? raw : {}
  const keys = Object.keys(fallback) as K[]

  return Object.fromEntries(
    keys.map((key) => {
      const value = source[key]
      if (isFiniteNumber(value)) return [key, value]
      repaired.push(`${path}.${key}`)
      return [key, fallback[key]]
    }),
  ) as Record<K, number>
}

function mergeMetrics<K extends string>(
  raw: unknown,
  fallback: Readonly<Record<K, { weight: number; points: readonly ControlPoint[] }>>,
  path: string,
  repaired: string[],
): Record<K, { weight: number; points: readonly ControlPoint[] }> {
  const source = isRecord(raw) ? raw : {}
  const keys = Object.keys(fallback) as K[]

  return Object.fromEntries(
    keys.map((key) => {
      const entry = source[key]
      const fallbackEntry = fallback[key]

      if (!isRecord(entry)) {
        repaired.push(`${path}.${key}`)
        return [key, fallbackEntry]
      }

      const points = parsePoints(entry.points)
      const weight = isFiniteNumber(entry.weight) ? entry.weight : null

      if (points === null) repaired.push(`${path}.${key}.points`)
      if (weight === null) repaired.push(`${path}.${key}.weight`)

      return [
        key,
        {
          weight: weight ?? fallbackEntry.weight,
          points: points ?? fallbackEntry.points,
        },
      ]
    }),
  ) as Record<K, { weight: number; points: readonly ControlPoint[] }>
}

function mergeModifier(
  raw: unknown,
  fallback: { enabled: boolean; threshold: number; delta: number },
  path: string,
  repaired: string[],
): { enabled: boolean; threshold: number; delta: number } {
  if (!isRecord(raw)) {
    repaired.push(path)
    return fallback
  }

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    threshold: isFiniteNumber(raw.threshold) ? raw.threshold : fallback.threshold,
    delta: isFiniteNumber(raw.delta) ? raw.delta : fallback.delta,
  }
}

function mergeDualModifier(
  raw: unknown,
  fallback: {
    enabled: boolean
    threshold: number
    delta: number
    threshold2: number
    delta2: number
  },
  path: string,
  repaired: string[],
): typeof fallback {
  if (!isRecord(raw)) {
    repaired.push(path)
    return fallback
  }

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    threshold: isFiniteNumber(raw.threshold) ? raw.threshold : fallback.threshold,
    delta: isFiniteNumber(raw.delta) ? raw.delta : fallback.delta,
    threshold2: isFiniteNumber(raw.threshold2) ? raw.threshold2 : fallback.threshold2,
    delta2: isFiniteNumber(raw.delta2) ? raw.delta2 : fallback.delta2,
  }
}

function mergeEntryBarrier(
  raw: unknown,
  repaired: string[],
): ScoringProfile['entryBarrier'] {
  const fallback = DEFAULT_PROFILE.entryBarrier
  if (!isRecord(raw)) {
    repaired.push('entryBarrier')
    return fallback
  }

  const points = parsePoints(raw.points)
  if (points === null) repaired.push('entryBarrier.points')

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    points: points ?? fallback.points,
  }
}

function mergeStopFactors(raw: unknown, repaired: string[]): ScoringProfile['stopFactors'] {
  const fallback = DEFAULT_PROFILE.stopFactors
  const source = isRecord(raw) ? raw : {}
  const keys = Object.keys(fallback) as (keyof typeof fallback)[]

  return Object.fromEntries(
    keys.map((key) => {
      const entry = source[key]
      const fallbackEntry = fallback[key]

      if (!isRecord(entry)) {
        repaired.push(`stopFactors.${key}`)
        return [key, fallbackEntry]
      }

      return [
        key,
        {
          enabled: typeof entry.enabled === 'boolean' ? entry.enabled : fallbackEntry.enabled,
          threshold: isFiniteNumber(entry.threshold) ? entry.threshold : fallbackEntry.threshold,
        },
      ]
    }),
  ) as ScoringProfile['stopFactors']
}

function mergeTrafficLight(raw: unknown, repaired: string[]): ScoringProfile['trafficLight'] {
  const fallback = DEFAULT_PROFILE.trafficLight
  if (!isRecord(raw)) {
    repaired.push('trafficLight')
    return fallback
  }

  const greenFrom = isFiniteNumber(raw.greenFrom) ? raw.greenFrom : fallback.greenFrom
  const yellowFrom = isFiniteNumber(raw.yellowFrom) ? raw.yellowFrom : fallback.yellowFrom

  // Граница зелёного обязана быть строго выше границы жёлтого.
  if (greenFrom <= yellowFrom) {
    repaired.push('trafficLight')
    return {
      greenFrom: fallback.greenFrom,
      yellowFrom: fallback.yellowFrom,
      weakBlockThreshold: isFiniteNumber(raw.weakBlockThreshold)
        ? raw.weakBlockThreshold
        : fallback.weakBlockThreshold,
    }
  }

  return {
    greenFrom,
    yellowFrom,
    weakBlockThreshold: isFiniteNumber(raw.weakBlockThreshold)
      ? raw.weakBlockThreshold
      : fallback.weakBlockThreshold,
  }
}
