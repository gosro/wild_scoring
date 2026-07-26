import { normalizeWeights } from '../../lib/profile/normalize'
import { Button } from '../ui/fields'

interface WeightEditorProps<K extends string> {
  readonly title: string
  readonly hint?: string
  readonly labels: Readonly<Record<K, string>>
  readonly weights: Readonly<Record<K, number>>
  readonly onChange: (weights: Record<K, number>) => void
}

/** Редактор набора весов с контролем суммы и кнопкой нормализации. */
export function WeightEditor<K extends string>({
  title,
  hint,
  labels,
  weights,
  onChange,
}: WeightEditorProps<K>) {
  const keys = Object.keys(labels) as K[]
  const total = keys.reduce((sum, key) => sum + (weights[key] ?? 0), 0)
  const isBalanced = Math.abs(total - 100) < 0.01

  return (
    <div className="rounded-lg border border-border-soft bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h4 className="text-sm font-medium text-ink">{title}</h4>
          {hint !== undefined && <p className="mt-0.5 text-xs text-ink-faint">{hint}</p>}
        </div>

        <span
          className={`text-xs font-semibold tabular-nums ${
            isBalanced ? 'text-ink-muted' : 'text-bad'
          }`}
        >
          Сумма: {total.toFixed(1)}%
        </span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {keys.map((key) => (
          <label key={key} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate text-ink-muted">{labels[key]}</span>
            <span className="flex shrink-0 items-center gap-1">
              <input
                type="number"
                value={weights[key] ?? 0}
                min={0}
                max={100}
                step={1}
                onChange={(event) => {
                  const parsed = Number(event.target.value)
                  onChange({ ...weights, [key]: Number.isFinite(parsed) ? parsed : 0 })
                }}
                className="h-8 w-16 rounded border border-border-soft px-2 text-right text-xs tabular-nums outline-none focus:border-slate-400"
              />
              <span className="text-xs text-ink-faint">%</span>
            </span>
          </label>
        ))}
      </div>

      {!isBalanced && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-xs text-bad">
            Сумма не равна 100%. Балл будет посчитан по нормализованным весам.
          </p>
          <Button variant="secondary" onClick={() => onChange(normalizeWeights(weights))}>
            Нормализовать
          </Button>
        </div>
      )}
    </div>
  )
}
