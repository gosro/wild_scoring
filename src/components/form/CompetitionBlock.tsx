import { formatDecimal, formatPercent } from '../../lib/format'
import type { CompetitionDerived, CompetitionInput } from '../../types/model'
import { ComputedField } from '../ui/ComputedField'
import { NumberField } from '../ui/NumberField'
import { Card, ScaleField } from '../ui/fields'

interface CompetitionBlockProps {
  readonly value: CompetitionInput
  readonly derived: CompetitionDerived
  readonly errors: Readonly<Record<string, string>>
  readonly onChange: (patch: Partial<CompetitionInput>) => void
}

export function CompetitionBlock({
  value,
  derived,
  errors,
  onChange,
}: CompetitionBlockProps) {
  return (
    <Card
      title="Блок 2. Конкуренция и проходимость"
      subtitle="Насколько ниша пускает новых игроков"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField
          label="Доля выручки у новинок младше 3 месяцев"
          unit="%"
          path="competition.newcomerRevenueShare"
          value={value.newcomerRevenueShare}
          onChange={(next) => onChange({ newcomerRevenueShare: next })}
          source="mpstats"
          error={errors['competition.newcomerRevenueShare']}
          hint="Главный индикатор проходимости: если новинки берут 15% и больше, ниша пускает новых"
        />

        <NumberField
          label="Доля выручки ТОП-10 продавцов"
          unit="%"
          path="competition.top10Share"
          value={value.top10Share}
          onChange={(next) => onChange({ top10Share: next })}
          source="mpstats"
          error={errors['competition.top10Share']}
          hint="Продавцы по убыванию выручки, сумма доли первых 10"
        />

        <NumberField
          label="Доля выручки ТОП-20 продавцов"
          unit="%"
          path="competition.top20Share"
          value={value.top20Share}
          onChange={(next) => onChange({ top20Share: next })}
          source="mpstats"
          error={errors['competition.top20Share']}
          hint="Не может быть меньше доли ТОП-10"
        />

        <NumberField
          label="Медианное число отзывов в ТОП-20"
          unit="шт"
          path="competition.medianReviewsTop20"
          value={value.medianReviewsTop20}
          onChange={(next) => onChange({ medianReviewsTop20: next })}
          source="mpstats"
          error={errors['competition.medianReviewsTop20']}
          hint="Товары по убыванию выручки, медиана отзывов первых 20"
        />

        <NumberField
          label="Медианный рейтинг ТОП-20"
          unit="из 5"
          path="competition.medianRatingTop20"
          value={value.medianRatingTop20}
          onChange={(next) => onChange({ medianRatingTop20: next })}
          source="mpstats"
          error={errors['competition.medianRatingTop20']}
          step={0.1}
          hint="Рейтинг ниже 4,3 — качество лидеров можно перебить"
        />

        <NumberField
          label="Медианный возраст карточек ТОП-20"
          unit="мес"
          path="competition.medianCardAgeTop20"
          value={value.medianCardAgeTop20}
          onChange={(next) => onChange({ medianCardAgeTop20: next })}
          source="mpstats"
          error={errors['competition.medianCardAgeTop20']}
          hint="Медиана «дней на сайте», делённая на 30"
        />

        <NumberField
          label="Новых продавцов за 30 дней"
          unit="шт"
          path="competition.newSellers30d"
          value={value.newSellers30d}
          onChange={(next) => onChange({ newSellers30d: next })}
          source="mpstats"
          error={errors['competition.newSellers30d']}
        />

        <NumberField
          label="Доля рекламируемых SKU в ТОП"
          unit="%"
          path="competition.adSaturation"
          value={value.adSaturation}
          onChange={(next) => onChange({ adSaturation: next })}
          source="mpstats"
          error={errors['competition.adSaturation']}
          hint="Необязательное. Если данных нет — оставьте пустым, показатель исключится из оценки"
        />
      </div>

      <div className="mt-5">
        <ScaleField
          label="Качество карточек конкурентов"
          value={value.competitorCardQuality ?? 3}
          onChange={(next) => onChange({ competitorCardQuality: next })}
          lowLabel="слабые фото, нет инфографики"
          highLabel="профессиональная съёмка, видео, 3D"
          hint="Оценивается глазами по карточкам из ТОП-20. 3 — средний уровень, есть инфографика"
        />
      </div>

      <div className="mt-6 border-t border-border-soft pt-5">
        <h3 className="mb-4 text-sm font-semibold text-ink-muted">Считается автоматически</h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <ComputedField
            label="Доля ТОП-20 без ТОП-10"
            value={formatPercent(derived.top20WithoutTop10)}
            hint="Сколько берут места с 11 по 20"
          />
          <ComputedField
            label="Приток новых продавцов"
            value={formatPercent(derived.sellerInflowPercent)}
            hint={`${formatDecimal(derived.sellerInflowPercent)}% в месяц. Свыше 15% — вероятен демпинг`}
          />
        </div>
      </div>
    </Card>
  )
}
