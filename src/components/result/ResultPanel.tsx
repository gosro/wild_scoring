import { formatCount, formatMoney, formatPercent, formatScore } from '../../lib/format'
import { TRAFFIC_LIGHT_LABELS, TRAFFIC_LIGHT_TEXTS } from '../../lib/scoring'
import type { ScoringResult, TrafficLight } from '../../types/model'
import { Card } from '../ui/fields'
import { VerdictPanel } from './VerdictPanel'

const LIGHT_STYLES: Readonly<Record<TrafficLight, string>> = {
  green: 'border-good/30 bg-good-soft',
  yellow: 'border-warn/35 bg-warn-soft',
  red: 'border-bad/30 bg-bad-soft',
}

const LIGHT_TEXT: Readonly<Record<TrafficLight, string>> = {
  green: 'text-good',
  yellow: 'text-warn',
  red: 'text-bad',
}

const LIGHT_BAR: Readonly<Record<TrafficLight, string>> = {
  green: 'bg-good',
  yellow: 'bg-warn',
  red: 'bg-bad',
}

/** Цвет полосы оценки по тем же порогам, что и светофор. */
function barColor(score: number, greenFrom: number, yellowFrom: number): string {
  if (score >= greenFrom) return LIGHT_BAR.green
  if (score >= yellowFrom) return LIGHT_BAR.yellow
  return LIGHT_BAR.red
}

interface ResultPanelProps {
  readonly result: ScoringResult
  readonly greenFrom: number
  readonly yellowFrom: number
}

export function ResultPanel({ result, greenFrom, yellowFrom }: ResultPanelProps) {
  const { light, finalScore, economics, input } = result

  return (
    <div className="flex flex-col gap-4">
      <section
        className={`print-avoid-break rounded-xl border-2 p-6 sm:p-8 ${LIGHT_STYLES[light]}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Результат анализа
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
              {input.productName.trim() === '' ? 'Без названия' : input.productName}
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              {input.category} · {input.scheme}
              {input.periodFrom !== '' && ` · ${input.periodFrom} — ${input.periodTo}`}
            </p>
          </div>

          <div className="flex shrink-0 items-baseline gap-2">
            <span className={`text-5xl font-bold tabular-nums ${LIGHT_TEXT[light]}`}>
              {formatScore(finalScore)}
            </span>
            <span className="text-lg text-ink-faint">/ 100</span>
          </div>
        </div>

        <p className={`mt-4 text-sm font-semibold ${LIGHT_TEXT[light]}`}>
          {TRAFFIC_LIGHT_LABELS[light]}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-ink">{TRAFFIC_LIGHT_TEXTS[light]}</p>

        {result.lightCappedByWeakBlock && (
          <p className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-xs leading-snug text-ink-muted">
            Балл достаточен для зелёной зоны, но одна из частных оценок ниже порога — один
            провальный блок нельзя компенсировать остальными.
          </p>
        )}

        {result.stopFactors.length > 0 && (
          <div className="mt-5 rounded-lg border border-bad/25 bg-white/80 p-4">
            <h3 className="text-sm font-semibold text-bad">
              Сработавшие стоп-факторы: {result.stopFactors.length}
            </h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {result.stopFactors.map((factor) => (
                <li key={factor.key} className="flex gap-2 text-sm leading-snug text-ink">
                  <span className="shrink-0 font-semibold text-bad">№{factor.id}</span>
                  <span>{factor.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.weightsWereNormalized && (
          <p className="mt-3 text-xs text-ink-muted">
            Сумма весов в профиле не равна 100% — балл посчитан по нормализованным весам.
          </p>
        )}
      </section>

      <Card title="Экономика единицы" subtitle="На одну фактически выкупленную единицу">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Metric label="Прибыль с единицы" value={formatMoney(economics.netProfitPerUnit)} />
          <Metric label="Маржинальность" value={formatPercent(economics.marginPercent)} />
          <Metric label="Наценка" value={formatPercent(economics.markupPercent)} />
          <Metric label="ROI за месяц" value={formatPercent(economics.roiPercent)} />
          <Metric label="Прибыль за месяц" value={formatMoney(economics.monthlyProfit)} />
          <Metric
            label="Точка безубыточности"
            value={
              economics.breakEvenUnits === null
                ? 'Недостижима'
                : `${formatCount(economics.breakEvenUnits)} шт`
            }
          />
          <Metric label="Минимальная цена" value={formatMoney(economics.minViablePrice)} />
          <Metric label="Запас по цене" value={formatPercent(economics.priceHeadroomPercent)} />
        </div>

        {economics.costBreakdown.length > 0 && (
          <div className="mt-6 border-t border-border-soft pt-5">
            <h3 className="mb-3 text-sm font-semibold text-ink-muted">
              Из чего складывается цена {formatMoney(economics.revenuePerSale)}
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <tbody>
                  {economics.costBreakdown.map((row) => {
                    const isProfit = row.key === 'profit'
                    const isNegative = row.amount < 0

                    return (
                      <tr
                        key={row.key}
                        className={`border-b border-border-soft last:border-b-0 ${
                          isProfit ? 'font-semibold' : ''
                        }`}
                      >
                        <td className="py-1.5 pr-3 text-ink">{row.label}</td>
                        <td
                          className={`py-1.5 pr-3 text-right tabular-nums ${
                            isProfit && !isNegative
                              ? 'text-good'
                              : isNegative
                                ? 'text-bad'
                                : 'text-ink'
                          }`}
                        >
                          {formatMoney(row.amount)}
                        </td>
                        <td className="w-32 py-1.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  isProfit && !isNegative ? 'bg-good' : 'bg-slate-400'
                                }`}
                                style={{
                                  width: `${Math.min(100, Math.abs(row.shareOfPrice ?? 0))}%`,
                                }}
                              />
                            </div>
                            <span className="w-12 shrink-0 text-right text-xs tabular-nums text-ink-faint">
                              {formatPercent(row.shareOfPrice, 0)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <Card title="Шесть оценок" subtitle="Каждая от 0 до 100, больше — лучше для входа">
        <div className="flex flex-col gap-4">
          {result.categories.map((category) => (
            <div key={category.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-ink">
                  {category.label}
                  <span className="ml-1.5 text-xs font-normal text-ink-faint">
                    вес {formatPercent(category.weight, 0)}
                  </span>
                </span>
                <span className="text-sm font-semibold tabular-nums text-ink">
                  {formatScore(category.score)}
                </span>
              </div>

              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${barColor(
                    category.score,
                    greenFrom,
                    yellowFrom,
                  )}`}
                  style={{ width: `${category.score}%` }}
                />
              </div>

              {category.modifiers.length > 0 && (
                <ul className="mt-1.5 flex flex-col gap-0.5">
                  {category.modifiers.map((modifier) => (
                    <li key={modifier.key} className="text-xs leading-snug text-ink-faint">
                      <span
                        className={
                          modifier.delta >= 0 ? 'font-medium text-good' : 'font-medium text-bad'
                        }
                      >
                        {modifier.delta >= 0 ? '+' : '−'}
                        {Math.abs(modifier.delta).toFixed(1)}
                      </span>{' '}
                      {modifier.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          {result.entryBarrierPenalty > 0 && (
            <div className="border-t border-border-soft pt-3 text-sm text-ink-muted">
              Штраф за барьеры входа:{' '}
              <span className="font-semibold text-bad">
                −{result.entryBarrierPenalty.toFixed(1)}
              </span>{' '}
              балла к итогу
            </div>
          )}
        </div>
      </Card>

      <VerdictPanel verdict={result.verdict} />
    </div>
  )
}

interface MetricProps {
  readonly label: string
  readonly value: string
}

function Metric({ label, value }: MetricProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs leading-snug text-ink-muted">{label}</span>
      <span className="text-lg font-semibold tabular-nums text-ink">{value}</span>
    </div>
  )
}
