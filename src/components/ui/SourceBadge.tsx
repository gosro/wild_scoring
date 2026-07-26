/** Источник значения поля. */
export type FieldSource = 'mpstats' | 'manual' | 'computed'

const LABELS: Readonly<Record<FieldSource, string>> = {
  mpstats: 'MPSTATS',
  manual: 'ВРУЧНУЮ',
  computed: 'РАСЧЁТ',
}

// Бейджи серые: цвет в интерфейсе зарезервирован под результат.
const STYLES: Readonly<Record<FieldSource, string>> = {
  mpstats: 'bg-slate-200/80 text-slate-700',
  manual: 'bg-slate-100 text-slate-500',
  computed: 'bg-slate-800/8 text-slate-500 ring-1 ring-slate-300',
}

interface SourceBadgeProps {
  readonly source: FieldSource
}

export function SourceBadge({ source }: SourceBadgeProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded px-1.5 py-px text-[10px] font-semibold tracking-wide ${STYLES[source]}`}
    >
      {LABELS[source]}
    </span>
  )
}
