import type { ScoringInput, ScoringResult } from '../types/model'
import { EMPTY_INPUT } from './sampleInput'

const DRAFT_KEY = 'wb-scoring:draft'
const SAVED_KEY = 'wb-scoring:saved'

/** Сохранённый расчёт: ввод, профиль и итог на момент сохранения. */
export interface SavedCalculation {
  readonly id: string
  readonly productName: string
  readonly category: string
  readonly savedAt: string
  readonly profileName: string
  readonly finalScore: number
  readonly light: string
  readonly input: ScoringInput
}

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

/**
 * Восстанавливает черновик, дополняя недостающие поля пустыми.
 * Так добавление нового поля в форму не ломает старый черновик.
 */
export function loadDraft(): ScoringInput | null {
  const raw = readJson(DRAFT_KEY)
  if (typeof raw !== 'object' || raw === null) return null

  const draft = raw as Partial<ScoringInput>

  return {
    ...EMPTY_INPUT,
    ...draft,
    market: { ...EMPTY_INPUT.market, ...(draft.market ?? {}) },
    competition: { ...EMPTY_INPUT.competition, ...(draft.competition ?? {}) },
    economics: { ...EMPTY_INPUT.economics, ...(draft.economics ?? {}) },
    risks: { ...EMPTY_INPUT.risks, ...(draft.risks ?? {}) },
    improvements: { ...EMPTY_INPUT.improvements, ...(draft.improvements ?? {}) },
    barriers: { ...EMPTY_INPUT.barriers, ...(draft.barriers ?? {}) },
  }
}

export function saveDraft(input: ScoringInput): boolean {
  return writeJson(DRAFT_KEY, input)
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    // Отсутствие доступа к localStorage не должно ломать работу формы.
  }
}

export function loadSaved(): readonly SavedCalculation[] {
  const raw = readJson(SAVED_KEY)
  if (!Array.isArray(raw)) return []

  return raw.filter((item): item is SavedCalculation => {
    if (typeof item !== 'object' || item === null) return false
    const candidate = item as Partial<SavedCalculation>
    return typeof candidate.id === 'string' && typeof candidate.input === 'object'
  })
}

/**
 * Добавляет расчёт в список сохранённых. Идентификатор и время
 * передаются извне: расчётный слой не обращается к текущему времени.
 */
export function appendSaved(
  existing: readonly SavedCalculation[],
  result: ScoringResult,
  savedAt: string,
  id: string,
): readonly SavedCalculation[] {
  const entry: SavedCalculation = {
    id,
    productName: result.input.productName,
    category: result.input.category,
    savedAt,
    profileName: result.profileName,
    finalScore: result.finalScore,
    light: result.light,
    input: result.input,
  }

  return [entry, ...existing]
}

export function persistSaved(items: readonly SavedCalculation[]): boolean {
  return writeJson(SAVED_KEY, items)
}

const CSV_SEPARATOR = ';'

function csvCell(value: string | number | null): string {
  if (value === null) return ''
  const text = typeof value === 'number' ? String(value) : value
  if (text.includes(CSV_SEPARATOR) || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/**
 * Выгружает расчёт одной строкой: все поля ввода и все результаты.
 * Профиль порогов обязательно в строке — балл без него бессмыслен.
 */
export function buildCsv(result: ScoringResult): string {
  const { input, economics, categories, marketDerived } = result

  const scoreOf = (key: string): number | null =>
    categories.find((category) => category.key === key)?.score ?? null

  const columns: readonly (readonly [string, string | number | null])[] = [
    ['Товар', input.productName],
    ['Категория', input.category],
    ['Период с', input.periodFrom],
    ['Период по', input.periodTo],
    ['Схема', input.scheme],
    ['Профиль порогов', result.profileName],

    ['Итоговый балл', round(result.finalScore)],
    ['Статус', result.light],
    ['Стоп-факторы', result.stopFactors.map((factor) => factor.id).join(',')],

    ['Оценка рынка', round(scoreOf('market'))],
    ['Оценка конкуренции', round(scoreOf('competition'))],
    ['Оценка экономики', round(scoreOf('economy'))],
    ['Оценка рисков', round(scoreOf('risk'))],
    ['Оценка потенциала', round(scoreOf('improvement'))],
    ['Оценка масштабируемости', round(scoreOf('scalability'))],
    ['Штраф за барьеры', round(result.entryBarrierPenalty)],

    ['Оборот ниши', input.market.nicheRevenue],
    ['Продажи ниши', input.market.nicheSales],
    ['Рост 12 мес, %', input.market.growth12m],
    ['Активных продавцов', input.market.activeSellers],
    ['Всего карточек', input.market.totalCards],
    ['Карточек с продажами', input.market.cardsWithSales],
    ['Упущенная выручка', input.market.lostRevenue],
    ['Медианная цена', input.market.medianPrice],
    ['Оборот на карточку', round(marketDerived.revenuePerCard)],
    ['Продажи на карточку', round(marketDerived.salesPerCard)],

    ['Доля ТОП-10, %', input.competition.top10Share],
    ['Доля ТОП-20, %', input.competition.top20Share],
    ['Отзывов в ТОП-20', input.competition.medianReviewsTop20],
    ['Рейтинг ТОП-20', input.competition.medianRatingTop20],
    ['Новых продавцов 30д', input.competition.newSellers30d],
    ['Доля новинок, %', input.competition.newcomerRevenueShare],
    ['Возраст карточек ТОП-20, мес', input.competition.medianCardAgeTop20],
    ['Реклама в ТОП, %', input.competition.adSaturation],
    ['Качество карточек 1-5', input.competition.competitorCardQuality],

    ['Цена продажи', input.economics.sellingPrice],
    ['Закупка', input.economics.purchaseCost],
    ['Доставка до склада', input.economics.deliveryToWarehouse],
    ['Упаковка', input.economics.packaging],
    ['Комиссия WB, %', input.economics.wbCommissionPercent],
    ['Логистика WB', input.economics.wbLogisticsPerShipment],
    ['Обратная логистика', input.economics.reverseLogisticsPerReturn],
    ['Хранение', input.economics.storagePerUnit],
    ['Выкуп, %', input.economics.buyoutPercent],
    ['План продаж, шт', input.economics.plannedMonthlySales],
    ['Рекламный бюджет', input.economics.monthlyAdBudget],
    ['Брак, %', input.economics.defectPercent],
    ['Налог, %', input.economics.taxPercent],
    ['Прочие расходы', input.economics.otherCostsPerUnit],
    ['Стартовый бюджет', input.economics.startingBudget],

    ['Прибыль с единицы', round(economics.netProfitPerUnit)],
    ['Маржинальность, %', round(economics.marginPercent)],
    ['Наценка, %', round(economics.markupPercent)],
    ['ROI, %', round(economics.roiPercent)],
    ['Прибыль за месяц', round(economics.monthlyProfit)],
    ['Точка безубыточности, шт', economics.breakEvenUnits],
    ['Минимальная цена', round(economics.minViablePrice)],
    ['Запас по цене, %', round(economics.priceHeadroomPercent)],
  ]

  const header = columns.map(([label]) => csvCell(label)).join(CSV_SEPARATOR)
  const row = columns.map(([, value]) => csvCell(value)).join(CSV_SEPARATOR)

  // BOM нужен, чтобы Excel открыл файл в UTF-8 без искажения кириллицы.
  return `﻿${header}\n${row}\n`
}

function round(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null
  return Math.round(value * 100) / 100
}

/** Скачивает текстовый файл через временную ссылку. */
export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}
