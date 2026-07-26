const RUB = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const RUB_PRECISE = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

/** Округление только на выводе — в расчётах значения не округляются. */
export function formatMoney(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${RUB.format(Math.round(value))} ₽`
}

export function formatMoneyPrecise(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${RUB_PRECISE.format(value)} ₽`
}

export function formatPercent(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${value.toFixed(digits).replace('.', ',')}%`
}

export function formatCount(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return RUB.format(Math.round(value))
}

export function formatDecimal(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return value.toFixed(digits).replace('.', ',')
}

export function formatScore(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return String(Math.round(value))
}

/** Округление вверх до десятков — для размера тестовой партии. */
export function roundUpToTen(value: number): number {
  return Math.ceil(value / 10) * 10
}
