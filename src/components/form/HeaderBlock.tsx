import type { FulfilmentScheme, ScoringInput, TaxSystem } from '../../types/model'
import { Card, SelectField, TextField } from '../ui/fields'

const TAX_OPTIONS: readonly { value: TaxSystem; label: string }[] = [
  { value: 'usn6', label: 'УСН 6% — с выручки' },
  { value: 'usn15', label: 'УСН 15% — с прибыли' },
  { value: 'osno', label: 'ОСНО — с прибыли' },
  { value: 'npd', label: 'НПД 4% — с выручки' },
]

const SCHEME_OPTIONS: readonly { value: FulfilmentScheme; label: string }[] = [
  { value: 'FBO', label: 'FBO — поставка на склад WB' },
  { value: 'FBS', label: 'FBS — со своего склада' },
]

interface HeaderBlockProps {
  readonly input: ScoringInput
  readonly errors: Readonly<Record<string, string>>
  readonly onChange: (patch: Partial<ScoringInput>) => void
  readonly onTaxSystemChange: (system: TaxSystem) => void
}

export function HeaderBlock({ input, errors, onChange, onTaxSystemChange }: HeaderBlockProps) {
  return (
    <Card title="Товар и период" subtitle="Что оцениваем и по какой выгрузке MPSTATS">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Название товара"
          value={input.productName}
          onChange={(value) => onChange({ productName: value })}
          source="manual"
          required
          error={errors.productName}
          placeholder="Органайзер для хранения вещей"
        />

        <TextField
          label="Категория"
          value={input.category}
          onChange={(value) => onChange({ category: value })}
          source="mpstats"
          required
          error={errors.category}
          placeholder="Дом / Хранение вещей / Органайзеры"
          hint="Полный путь категории, как в MPSTATS"
        />

        <TextField
          label="Период выгрузки: с"
          type="date"
          value={input.periodFrom}
          onChange={(value) => onChange({ periodFrom: value })}
          source="manual"
          required
        />

        <TextField
          label="Период выгрузки: по"
          type="date"
          value={input.periodTo}
          onChange={(value) => onChange({ periodTo: value })}
          source="manual"
          required
          error={errors.periodTo}
          hint="Обычно последние 30 дней"
        />

        <SelectField
          label="Схема работы"
          value={input.scheme}
          onChange={(value) => onChange({ scheme: value })}
          options={SCHEME_OPTIONS}
          source="manual"
          hint="При FBS хранение на складе WB не считается"
        />

        <SelectField
          label="Система налогообложения"
          value={input.taxSystem}
          onChange={onTaxSystemChange}
          options={TAX_OPTIONS}
          source="manual"
          hint="Подставляет ставку налога в блок экономики"
        />
      </div>
    </Card>
  )
}
