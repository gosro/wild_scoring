import type { Verdict } from '../../types/model'
import { Card } from '../ui/fields'

interface VerdictPanelProps {
  readonly verdict: Verdict
}

export function VerdictPanel({ verdict }: VerdictPanelProps) {
  return (
    <Card title="Заключение" subtitle="Формируется по правилам из введённых данных">
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed text-ink">{verdict.recommendation}</p>

        {verdict.profileNote !== null && (
          <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-ink-muted">
            {verdict.profileNote}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <Section title="Главные преимущества" items={verdict.advantages} tone="good" />
          <Section title="Главные слабые места" items={verdict.weaknesses} tone="bad" />
        </div>

        {verdict.stopFactors.length > 0 && (
          <Section title="Сработавшие стоп-факторы" items={verdict.stopFactors} tone="bad" />
        )}

        {verdict.disabledStopFactors.length > 0 && (
          <p className="text-xs text-ink-muted">{verdict.disabledStopFactors.join('. ')}</p>
        )}

        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">Что сильнее всего снизило оценку</h3>
          <ul className="flex flex-col gap-1">
            {verdict.biggestLosses.map((loss) => (
              <li key={loss.key} className="text-sm leading-snug text-ink-muted">
                <span className="font-medium text-ink">{loss.label}:</span> потеряно{' '}
                {loss.lostPoints.toFixed(1)} балла из {loss.maxPoints.toFixed(0)} возможных
              </li>
            ))}
          </ul>
        </div>

        {(verdict.nextColorNote !== null || verdict.nextColorSteps.length > 0) && (
          <div className="rounded-lg border border-border-soft bg-surface-muted p-4">
            <h3 className="text-sm font-semibold text-ink">
              Что изменить для перехода на следующий цвет
            </h3>

            {verdict.nextColorNote !== null && (
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                {verdict.nextColorNote}
              </p>
            )}

            {verdict.nextColorSteps.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {verdict.nextColorSteps.map((step) => (
                  <li key={step.text} className="flex gap-2.5 text-sm leading-snug text-ink">
                    <span className="mt-px shrink-0 rounded bg-white px-1.5 py-0.5 text-xs font-semibold tabular-nums text-ink-muted">
                      +{step.gain.toFixed(1)}
                    </span>
                    <span>{step.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="rounded-lg border-l-2 border-slate-800 bg-surface-muted py-3 pr-4 pl-4">
          <h3 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Рекомендуемый следующий шаг
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink">{verdict.nextStep}</p>
        </div>
      </div>
    </Card>
  )
}

interface SectionProps {
  readonly title: string
  readonly items: readonly string[]
  readonly tone: 'good' | 'bad'
}

function Section({ title, items, tone }: SectionProps) {
  const marker = tone === 'good' ? 'text-good' : 'text-bad'

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-ink">{title}</h3>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm leading-snug text-ink-muted">
            <span className={`shrink-0 font-bold ${marker}`}>{tone === 'good' ? '+' : '−'}</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
