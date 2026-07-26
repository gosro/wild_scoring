import { BARRIER_LABELS, ENTRY_BARRIER_KEYS } from '../../lib/scoring/scalability'
import type { BarrierKey } from '../../types/model'
import { Card, ScaleField } from '../ui/fields'

interface BarrierMeta {
  readonly lowLabel: string
  readonly highLabel: string
  readonly hint: string
}

const META: Readonly<Record<BarrierKey, BarrierMeta>> = {
  supplierSearch: {
    lowLabel: 'поставщик найден',
    highLabel: 'искать долго',
    hint: 'Минус для входа',
  },
  production: {
    lowLabel: 'готовый товар',
    highLabel: 'нужна разработка',
    hint: 'Минус для входа',
  },
  certification: {
    lowLabel: 'не требуется',
    highLabel: 'сложная процедура',
    hint: 'Минус для входа',
  },
  startingCapital: {
    lowLabel: 'по силам',
    highLabel: 'на пределе',
    hint: 'Относительно ваших возможностей. Минус для входа',
  },
  copyDifficulty: {
    lowLabel: 'скопируют за месяц',
    highLabel: 'скопировать сложно',
    hint: 'Плюс: защищает позицию после запуска',
  },
  brandPotential: {
    lowLabel: 'обезличенный товар',
    highLabel: 'можно строить бренд',
    hint: 'Плюс: оценивается как потенциал',
  },
}

const PROTECTIVE_KEYS: readonly BarrierKey[] = ['copyDifficulty', 'brandPotential']

interface BarrierBlockProps {
  readonly value: Readonly<Record<BarrierKey, number>>
  readonly onChange: (patch: Partial<Record<BarrierKey, number>>) => void
}

export function BarrierBlock({ value, onChange }: BarrierBlockProps) {
  return (
    <Card
      title="Блок 6. Барьер входа"
      subtitle="Барьеры учитываются двояко: как препятствие при входе и как защита после запуска"
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-5">
          <h3 className="text-sm font-semibold text-ink-muted">
            Препятствия — 5 означает «плохо для входа»
          </h3>

          {ENTRY_BARRIER_KEYS.map((key) => (
            <ScaleField
              key={key}
              label={BARRIER_LABELS[key]}
              value={value[key] ?? 3}
              onChange={(next) => onChange({ [key]: next })}
              lowLabel={META[key].lowLabel}
              highLabel={META[key].highLabel}
              hint={META[key].hint}
            />
          ))}
        </div>

        <div className="flex flex-col gap-5">
          <h3 className="text-sm font-semibold text-ink-muted">
            Защита — 5 означает «хорошо для удержания позиции»
          </h3>

          {PROTECTIVE_KEYS.map((key) => (
            <ScaleField
              key={key}
              label={BARRIER_LABELS[key]}
              value={value[key] ?? 3}
              onChange={(next) => onChange({ [key]: next })}
              lowLabel={META[key].lowLabel}
              highLabel={META[key].highLabel}
              hint={META[key].hint}
            />
          ))}
        </div>
      </div>
    </Card>
  )
}
