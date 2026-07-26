import type { ScoringInput } from '../types/model'

export interface FieldError {
  readonly field: string
  readonly message: string
}

/** Диапазон допустимых значений одного числового поля. */
export interface FieldRange {
  readonly min: number
  readonly max: number
  readonly required: boolean
  readonly integer?: boolean
}

const PERCENT: FieldRange = { min: 0, max: 100, required: true }
const PERCENT_OPTIONAL: FieldRange = { min: 0, max: 100, required: false }
const MONEY: FieldRange = { min: 0, max: 100_000_000, required: true }
const MONEY_OPTIONAL: FieldRange = { min: 0, max: 100_000_000, required: false }
const COUNT: FieldRange = { min: 0, max: 100_000_000, required: true, integer: true }
const SCALE_1_5: FieldRange = { min: 1, max: 5, required: true, integer: true }

/**
 * Диапазоны и обязательность всех числовых полей.
 * Один источник правды и для валидации, и для атрибутов input.
 */
export const FIELD_RANGES: Readonly<Record<string, FieldRange>> = {
  'market.nicheRevenue': { min: 0, max: 100_000_000_000, required: true },
  'market.nicheSales': COUNT,
  'market.growth12m': { min: -100, max: 1_000, required: true },
  'market.activeSellers': COUNT,
  'market.totalCards': COUNT,
  'market.cardsWithSales': COUNT,
  'market.lostRevenue': { min: 0, max: 100_000_000_000, required: false },
  'market.medianPrice': MONEY,

  'competition.top10Share': PERCENT,
  'competition.top20Share': PERCENT,
  'competition.medianReviewsTop20': COUNT,
  'competition.medianRatingTop20': { min: 0, max: 5, required: true },
  'competition.newSellers30d': COUNT,
  'competition.newcomerRevenueShare': PERCENT,
  'competition.medianCardAgeTop20': { min: 0, max: 240, required: true },
  'competition.adSaturation': PERCENT_OPTIONAL,
  'competition.competitorCardQuality': SCALE_1_5,

  'economics.sellingPrice': { min: 1, max: 10_000_000, required: true },
  'economics.purchaseCost': MONEY,
  'economics.deliveryToWarehouse': MONEY,
  'economics.packaging': MONEY,
  'economics.wbCommissionPercent': PERCENT,
  'economics.wbLogisticsPerShipment': MONEY,
  'economics.reverseLogisticsPerReturn': MONEY,
  'economics.storagePerUnit': MONEY_OPTIONAL,
  'economics.buyoutPercent': { min: 1, max: 100, required: true },
  'economics.plannedMonthlySales': { min: 1, max: 10_000_000, required: true, integer: true },
  'economics.monthlyAdBudget': MONEY,
  'economics.defectPercent': { min: 0, max: 99, required: true },
  'economics.taxPercent': PERCENT,
  'economics.otherCostsPerUnit': MONEY_OPTIONAL,
  'economics.startingBudget': { min: 1, max: 1_000_000_000, required: true },

  'barriers.supplierSearch': SCALE_1_5,
  'barriers.production': SCALE_1_5,
  'barriers.certification': SCALE_1_5,
  'barriers.startingCapital': SCALE_1_5,
  'barriers.copyDifficulty': SCALE_1_5,
  'barriers.brandPotential': SCALE_1_5,
}

function readField(input: ScoringInput, path: string): number | null {
  const [group, key] = path.split('.')
  if (group === undefined || key === undefined) return null

  const groups: Readonly<Record<string, Record<string, unknown>>> = {
    market: input.market as unknown as Record<string, unknown>,
    competition: input.competition as unknown as Record<string, unknown>,
    economics: input.economics as unknown as Record<string, unknown>,
    barriers: input.barriers as unknown as Record<string, unknown>,
  }

  const value = groups[group]?.[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Проверяет одно поле по диапазону. Возвращает текст ошибки или null. */
export function validateField(path: string, value: number | null): string | null {
  const range = FIELD_RANGES[path]
  if (range === undefined) return null

  if (value === null) {
    return range.required ? 'Обязательное поле' : null
  }

  if (!Number.isFinite(value)) return 'Введите число'
  if (value < range.min) return `Не может быть меньше ${range.min}`
  if (value > range.max) return `Не может быть больше ${range.max}`
  if (range.integer === true && !Number.isInteger(value)) return 'Только целое число'

  return null
}

/** Валидация всей формы: диапазоны, обязательность и кросс-проверки. */
export function validateInput(input: ScoringInput): readonly FieldError[] {
  const errors: FieldError[] = []

  if (input.productName.trim() === '') {
    errors.push({ field: 'productName', message: 'Укажите название товара' })
  }

  if (input.category.trim() === '') {
    errors.push({ field: 'category', message: 'Укажите категорию' })
  }

  for (const path of Object.keys(FIELD_RANGES)) {
    const message = validateField(path, readField(input, path))
    if (message !== null) errors.push({ field: path, message })
  }

  errors.push(...crossChecks(input))

  return errors
}

/**
 * Кросс-проверки. Без них можно ввести взаимно противоречивые данные
 * и получить бессмысленный, но внешне правдоподобный балл.
 */
function crossChecks(input: ScoringInput): readonly FieldError[] {
  const errors: FieldError[] = []
  const { market, competition } = input

  if (
    market.cardsWithSales !== null &&
    market.totalCards !== null &&
    market.cardsWithSales > market.totalCards
  ) {
    errors.push({
      field: 'market.cardsWithSales',
      message: 'Не может быть больше общего числа карточек',
    })
  }

  if (
    market.activeSellers !== null &&
    market.cardsWithSales !== null &&
    market.activeSellers > market.cardsWithSales
  ) {
    errors.push({
      field: 'market.activeSellers',
      message: 'Продавцов не может быть больше, чем карточек с продажами',
    })
  }

  if (
    competition.top20Share !== null &&
    competition.top10Share !== null &&
    competition.top20Share < competition.top10Share
  ) {
    errors.push({
      field: 'competition.top20Share',
      message: 'Доля ТОП-20 не может быть меньше доли ТОП-10',
    })
  }

  if (
    competition.newSellers30d !== null &&
    market.activeSellers !== null &&
    competition.newSellers30d > market.activeSellers
  ) {
    errors.push({
      field: 'competition.newSellers30d',
      message: 'Новых продавцов не может быть больше, чем всех активных',
    })
  }

  if (input.periodFrom !== '' && input.periodTo !== '' && input.periodFrom > input.periodTo) {
    errors.push({ field: 'periodTo', message: 'Дата конца раньше даты начала' })
  }

  return errors
}

/** Ошибки в виде словаря по полю — для отображения под инпутом. */
export function errorMap(errors: readonly FieldError[]): Readonly<Record<string, string>> {
  const map: Record<string, string> = {}
  for (const error of errors) {
    if (map[error.field] === undefined) map[error.field] = error.message
  }
  return map
}
