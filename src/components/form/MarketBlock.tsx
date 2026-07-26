import { formatCount, formatDecimal, formatMoney, formatPercent } from '../../lib/format'
import type { MarketDerived, MarketInput } from '../../types/model'
import { ComputedField } from '../ui/ComputedField'
import { NumberField } from '../ui/NumberField'
import { Card } from '../ui/fields'

interface MarketBlockProps {
  readonly value: MarketInput
  readonly derived: MarketDerived
  readonly errors: Readonly<Record<string, string>>
  readonly onChange: (patch: Partial<MarketInput>) => void
}

export function MarketBlock({ value, derived, errors, onChange }: MarketBlockProps) {
  return (
    <Card
      title="Блок 1. Рынок ниши"
      subtitle="Все значения — из отчёта «Категории» в MPSTATS за выбранный период"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField
          label="Оборот ниши за период"
          unit="₽"
          path="market.nicheRevenue"
          value={value.nicheRevenue}
          onChange={(next) => onChange({ nicheRevenue: next })}
          source="mpstats"
          error={errors['market.nicheRevenue']}
          hint="Категории → «Выручка»"
        />

        <NumberField
          label="Продажи ниши за период"
          unit="шт"
          path="market.nicheSales"
          value={value.nicheSales}
          onChange={(next) => onChange({ nicheSales: next })}
          source="mpstats"
          error={errors['market.nicheSales']}
          hint="Категории → «Продажи», в штуках"
        />

        <NumberField
          label="Рост ниши за 12 месяцев"
          unit="%"
          path="market.growth12m"
          value={value.growth12m}
          onChange={(next) => onChange({ growth12m: next })}
          source="mpstats"
          error={errors['market.growth12m']}
          hint="Выручка за 30 дней против того же периода год назад. Допускает минус"
        />

        <NumberField
          label="Медианная цена в нише"
          unit="₽"
          path="market.medianPrice"
          value={value.medianPrice}
          onChange={(next) => onChange({ medianPrice: next })}
          source="mpstats"
          error={errors['market.medianPrice']}
          hint="Медиана, а не средняя: средняя искажена премиальными SKU"
        />

        <NumberField
          label="Активных продавцов"
          unit="шт"
          path="market.activeSellers"
          value={value.activeSellers}
          onChange={(next) => onChange({ activeSellers: next })}
          source="mpstats"
          error={errors['market.activeSellers']}
          hint="Продавцы, у которых были продажи"
        />

        <NumberField
          label="Всего карточек в нише"
          unit="шт"
          path="market.totalCards"
          value={value.totalCards}
          onChange={(next) => onChange({ totalCards: next })}
          source="mpstats"
          error={errors['market.totalCards']}
          hint="Категории → «Товары», всего SKU"
        />

        <NumberField
          label="Карточек с продажами"
          unit="шт"
          path="market.cardsWithSales"
          value={value.cardsWithSales}
          onChange={(next) => onChange({ cardsWithSales: next })}
          source="mpstats"
          error={errors['market.cardsWithSales']}
          hint="Категории → «Товары с продажами»"
        />

        <NumberField
          label="Упущенная выручка ниши"
          unit="₽"
          path="market.lostRevenue"
          value={value.lostRevenue}
          onChange={(next) => onChange({ lostRevenue: next })}
          source="mpstats"
          error={errors['market.lostRevenue']}
          hint="Out-of-stock. Косвенный признак неудовлетворённого спроса"
        />
      </div>

      <div className="mt-6 border-t border-border-soft pt-5">
        <h3 className="mb-4 text-sm font-semibold text-ink-muted">Считается автоматически</h3>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ComputedField
            label="Оборот на продавца"
            value={`${formatMoney(derived.revenuePerSeller)}`}
          />
          <ComputedField
            label="Оборот на карточку"
            value={`${formatMoney(derived.revenuePerCard)}`}
            hint="Считается по карточкам с продажами"
          />
          <ComputedField
            label="Продажи на карточку"
            value={`${formatCount(derived.salesPerCard)} шт`}
            hint="Ориентир для плана продаж"
          />
          <ComputedField label="Средний чек ниши" value={formatMoney(derived.averageCheck)} />
          <ComputedField
            label="Доля карточек с продажами"
            value={formatPercent(derived.cardsWithSalesShare)}
          />
          <ComputedField label="Карточек на продавца" value={formatDecimal(derived.cardsPerSeller)} />
          <ComputedField
            label="Ёмкость на нового игрока"
            value={formatMoney(derived.capacityForNewcomer)}
            hint="Оборот вне ТОП-20 — требует заполнения Блока 2"
          />
          <ComputedField
            label="Доля упущенной выручки"
            value={formatPercent(derived.lostRevenueShare)}
          />
        </div>
      </div>
    </Card>
  )
}
