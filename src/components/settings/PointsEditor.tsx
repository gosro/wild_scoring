import { validateControlPoints } from '../../lib/profile/normalize'
import type { ControlPoint } from '../../types/profile'
import { PointsChart } from './PointsChart'

interface PointsEditorProps {
  readonly label: string
  readonly hint?: string
  readonly weight: number | null
  readonly points: readonly ControlPoint[]
  readonly onWeightChange?: (weight: number) => void
  readonly onPointsChange: (points: readonly ControlPoint[]) => void
  readonly changed?: boolean
}

const MAX_POINTS = 8
const MIN_POINTS = 2

/**
 * Редактор контрольных точек одного подпоказателя.
 * Инверсия задаётся убывающей последовательностью баллов —
 * отдельного флажка нет намеренно, иначе он рассинхронизируется с таблицей.
 */
export function PointsEditor({
  label,
  hint,
  weight,
  points,
  onWeightChange,
  onPointsChange,
  changed,
}: PointsEditorProps) {
  const issue = validateControlPoints(points)
  const isFalling = detectFalling(points)

  const updatePoint = (index: number, patch: Partial<ControlPoint>): void => {
    onPointsChange(
      points.map((point, currentIndex) =>
        currentIndex === index ? { ...point, ...patch } : point,
      ),
    )
  }

  const addPoint = (): void => {
    if (points.length >= MAX_POINTS) return

    const last = points[points.length - 1]
    const previous = points[points.length - 2]
    if (last === undefined) return

    const valueStep = previous === undefined ? 10 : Math.abs(last.value - previous.value)

    onPointsChange([
      ...points,
      { value: last.value + valueStep, score: isFalling ? 0 : 100 },
    ])
  }

  const removePoint = (index: number): void => {
    if (points.length <= MIN_POINTS) return
    onPointsChange(points.filter((_, currentIndex) => currentIndex !== index))
  }

  return (
    <div
      className={`rounded-lg border p-4 ${
        changed === true ? 'border-slate-400 bg-slate-50/60' : 'border-border-soft bg-white'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="flex items-center gap-1.5 text-sm font-medium text-ink">
            {changed === true && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500"
                title="Изменено относительно значений по умолчанию"
              />
            )}
            {label}
          </h4>
          {hint !== undefined && (
            <p className="mt-0.5 text-xs leading-snug text-ink-faint">{hint}</p>
          )}
          <p className="mt-1 text-[11px] text-ink-faint">
            {isFalling ? 'Инверсия: больше значение — меньше балл' : 'Больше значение — больше балл'}
          </p>
        </div>

        {weight !== null && onWeightChange !== undefined && (
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-ink-muted">
            Вес
            <input
              type="number"
              value={weight}
              min={0}
              max={100}
              step={1}
              onChange={(event) => {
                const parsed = Number(event.target.value)
                onWeightChange(Number.isFinite(parsed) ? parsed : 0)
              }}
              className="h-8 w-16 rounded border border-border-soft px-2 text-xs tabular-nums outline-none focus:border-slate-400"
            />
            %
          </label>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-ink-faint">
                <th className="pb-1 font-medium">Значение</th>
                <th className="pb-1 font-medium">Балл</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {points.map((point, index) => (
                // Индекс в ключе оправдан: строки различаются только позицией,
                // а значения меняются во время правки.
                <tr key={index}>
                  <td className="py-0.5 pr-1.5">
                    <input
                      type="number"
                      value={point.value}
                      step="any"
                      onChange={(event) => {
                        const parsed = Number(event.target.value)
                        updatePoint(index, { value: Number.isFinite(parsed) ? parsed : 0 })
                      }}
                      className="h-8 w-full rounded border border-border-soft px-2 text-right tabular-nums outline-none focus:border-slate-400"
                    />
                  </td>
                  <td className="py-0.5 pr-1.5">
                    <input
                      type="number"
                      value={point.score}
                      min={0}
                      max={100}
                      step={1}
                      onChange={(event) => {
                        const parsed = Number(event.target.value)
                        updatePoint(index, { score: Number.isFinite(parsed) ? parsed : 0 })
                      }}
                      className="h-8 w-full rounded border border-border-soft px-2 text-right tabular-nums outline-none focus:border-slate-400"
                    />
                  </td>
                  <td className="py-0.5">
                    <button
                      type="button"
                      onClick={() => removePoint(index)}
                      disabled={points.length <= MIN_POINTS}
                      aria-label="Удалить точку"
                      className="h-8 w-8 rounded text-ink-faint transition hover:bg-slate-100 hover:text-bad disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <button
            type="button"
            onClick={addPoint}
            disabled={points.length >= MAX_POINTS}
            className="mt-1.5 h-7 rounded border border-dashed border-border-soft px-2.5 text-xs text-ink-muted transition hover:border-slate-400 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            + Точка
          </button>
        </div>

        <div className="shrink-0 sm:w-40">
          <PointsChart points={points} />
        </div>
      </div>

      {issue !== null && (
        <p className="mt-2 rounded bg-bad-soft px-2 py-1 text-xs text-bad">{issue.message}</p>
      )}
    </div>
  )
}

function detectFalling(points: readonly ControlPoint[]): boolean {
  const sorted = [...points].sort((a, b) => a.value - b.value)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (first === undefined || last === undefined) return false
  return last.score < first.score
}
