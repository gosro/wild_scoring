import type { ControlPoint } from '../../types/profile'

interface PointsChartProps {
  readonly points: readonly ControlPoint[]
}

const WIDTH = 160
const HEIGHT = 90
const PADDING = 6

/**
 * Мини-график отображения значения в баллы. Показывает противоречивые
 * точки наглядно: ломаная сразу выдаёт немонотонную последовательность.
 */
export function PointsChart({ points }: PointsChartProps) {
  const sorted = [...points].sort((a, b) => a.value - b.value)
  if (sorted.length < 2) return null

  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (first === undefined || last === undefined) return null

  const minValue = first.value
  const maxValue = last.value
  const valueSpan = maxValue - minValue

  const innerWidth = WIDTH - PADDING * 2
  const innerHeight = HEIGHT - PADDING * 2

  const toX = (value: number): number =>
    valueSpan === 0 ? PADDING : PADDING + ((value - minValue) / valueSpan) * innerWidth

  // Балл 100 сверху, 0 снизу.
  const toY = (score: number): number =>
    PADDING + innerHeight - (Math.max(0, Math.min(100, score)) / 100) * innerHeight

  const path = sorted
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${toX(point.value)} ${toY(point.score)}`)
    .join(' ')

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto w-full rounded border border-border-soft bg-slate-50"
      role="img"
      aria-label="График перевода значения показателя в баллы"
    >
      {[0, 50, 100].map((level) => (
        <line
          key={level}
          x1={PADDING}
          y1={toY(level)}
          x2={WIDTH - PADDING}
          y2={toY(level)}
          stroke="currentColor"
          strokeWidth={0.5}
          className="text-slate-300"
        />
      ))}

      <path d={path} fill="none" stroke="currentColor" strokeWidth={1.5} className="text-slate-700" />

      {sorted.map((point, index) => (
        <circle
          key={index}
          cx={toX(point.value)}
          cy={toY(point.score)}
          r={2.2}
          fill="currentColor"
          className="text-slate-800"
        />
      ))}
    </svg>
  )
}
