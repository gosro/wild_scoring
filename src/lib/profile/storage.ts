import type { ScoringProfile } from '../../types/profile'
import { DEFAULT_PROFILE } from './defaultProfile'
import { parseProfile, type ProfileParseResult } from './schema'

const PROFILES_KEY = 'wb-scoring:profiles'
const ACTIVE_PROFILE_KEY = 'wb-scoring:active-profile'

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export interface LoadProfilesResult {
  readonly profiles: readonly ScoringProfile[]
  readonly issues: readonly string[]
}

/**
 * Загружает пользовательские профили. Встроенный дефолтный профиль
 * всегда первый и всегда доступен для отката.
 */
export function loadProfiles(): LoadProfilesResult {
  const raw = readJson(PROFILES_KEY)
  const issues: string[] = []

  if (!Array.isArray(raw)) {
    return { profiles: [DEFAULT_PROFILE], issues }
  }

  const parsed: ScoringProfile[] = []
  for (const item of raw) {
    const result = parseProfile(item)

    if (result.fellBackToDefault) {
      issues.push(result.error ?? 'Профиль не удалось прочитать, он пропущен')
      continue
    }

    if (result.repairedFields.length > 0) {
      issues.push(
        `В профиле «${result.profile.name}» восстановлено полей: ${result.repairedFields.length}`,
      )
    }

    if (result.profile.id === DEFAULT_PROFILE.id) continue

    parsed.push({ ...result.profile, builtIn: false })
  }

  return { profiles: [DEFAULT_PROFILE, ...parsed], issues }
}

/** Сохраняет только пользовательские профили: встроенный не хранится. */
export function saveProfiles(profiles: readonly ScoringProfile[]): boolean {
  const custom = profiles.filter((profile) => !profile.builtIn)
  return writeJson(PROFILES_KEY, custom)
}

export function loadActiveProfileId(): string {
  const raw = readJson(ACTIVE_PROFILE_KEY)
  return typeof raw === 'string' && raw !== '' ? raw : DEFAULT_PROFILE.id
}

export function saveActiveProfileId(id: string): boolean {
  return writeJson(ACTIVE_PROFILE_KEY, id)
}

/** Читает профиль из содержимого JSON-файла. */
export function importProfileFromJson(text: string): ProfileParseResult {
  try {
    const raw = JSON.parse(text) as unknown
    const result = parseProfile(raw)
    return {
      ...result,
      profile: { ...result.profile, builtIn: false, id: makeProfileId(result.profile.name) },
    }
  } catch {
    return {
      profile: DEFAULT_PROFILE,
      repairedFields: [],
      fellBackToDefault: true,
      error: 'Файл не является корректным JSON',
    }
  }
}

/** Готовит содержимое файла для экспорта профиля. */
export function exportProfileToJson(profile: ScoringProfile): string {
  return JSON.stringify(profile, null, 2)
}

/**
 * Идентификатор профиля из его названия. Счётчик добавляется вызывающей
 * стороной при коллизии — Date.now() здесь не используется намеренно,
 * чтобы одинаковый импорт давал одинаковый результат.
 */
export function makeProfileId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-zа-я0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')

  return slug === '' ? 'profile' : slug
}

/** Возвращает свободный идентификатор, добавляя суффикс при коллизии. */
export function uniqueProfileId(
  base: string,
  existing: readonly ScoringProfile[],
): string {
  const taken = new Set(existing.map((profile) => profile.id))
  if (!taken.has(base)) return base

  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base}-${index}`
    if (!taken.has(candidate)) return candidate
  }

  return `${base}-new`
}
