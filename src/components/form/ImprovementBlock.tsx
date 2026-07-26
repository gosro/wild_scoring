import { IMPROVEMENT_LABELS } from '../../lib/scoring/improvement'
import type { ImprovementKey } from '../../types/model'
import { Card, ToggleField } from '../ui/fields'

const ORDER: readonly ImprovementKey[] = [
  'design',
  'material',
  'bundleContents',
  'packaging',
  'instruction',
  'gift',
  'premiumVersion',
  'budgetVersion',
  'colors',
  'sizes',
  'sets',
  'productLine',
]

interface ImprovementBlockProps {
  readonly value: Readonly<Record<ImprovementKey, boolean>>
  readonly hasClearDifferentiator: boolean
  readonly onChange: (patch: Partial<Record<ImprovementKey, boolean>>) => void
  readonly onDifferentiatorChange: (value: boolean) => void
}

export function ImprovementBlock({
  value,
  hasClearDifferentiator,
  onChange,
  onDifferentiatorChange,
}: ImprovementBlockProps) {
  return (
    <Card
      title="Блок 5. Потенциал улучшения товара"
      subtitle="«Да» — только если улучшение реально выполнимо и заметно покупателю"
    >
      <div className="flex flex-col">
        {ORDER.map((key) => (
          <ToggleField
            key={key}
            label={IMPROVEMENT_LABELS[key]}
            value={value[key] === true}
            onChange={(next) => onChange({ [key]: next })}
          />
        ))}
      </div>

      <div className="mt-5 rounded-lg border border-border-soft bg-surface-muted p-4">
        <ToggleField
          label="Есть понятное отличие от текущего ТОП-10?"
          value={hasClearDifferentiator}
          onChange={onDifferentiatorChange}
          hint="Такое, которое можно вынести на первое фото. Без него вход в занятую нишу не работает"
        />
      </div>
    </Card>
  )
}
