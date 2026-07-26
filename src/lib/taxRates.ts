import type { TaxSystem } from '../types/model'

/** Ставка налога по системе налогообложения, %. */
export const TAX_RATES: Readonly<Record<TaxSystem, number>> = {
  usn6: 6,
  usn15: 15,
  osno: 20,
  npd: 4,
}
