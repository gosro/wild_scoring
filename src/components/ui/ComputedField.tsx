import { SourceBadge } from './SourceBadge'

interface ComputedFieldProps {
  readonly label: string
  readonly value: string
  readonly hint?: string
}

/**
 * Производная величина. Ввод запрещён: если показатель выводится
 * из других полей, он не должен быть полем ввода.
 */
export function ComputedField({ label, value, hint }: ComputedFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">
        <span className="font-medium">{label}</span>
        <SourceBadge source="computed" />
      </span>

      <output className="flex h-10 items-center justify-end rounded-lg border border-dashed border-border-soft bg-slate-50 px-3 text-sm font-medium tabular-nums text-ink">
        {value}
      </output>

      {hint !== undefined && <p className="text-xs leading-snug text-ink-faint">{hint}</p>}
    </div>
  )
}
