import { formatCount, formatDecimal, formatMoney, formatPercent } from '../../lib/format'
import type { EconomicsInput, FulfilmentScheme, UnitEconomics } from '../../types/model'
import { ComputedField } from '../ui/ComputedField'
import { NumberField } from '../ui/NumberField'
import { Card } from '../ui/fields'

interface EconomicsBlockProps {
  readonly value: EconomicsInput
  readonly economics: UnitEconomics
  readonly scheme: FulfilmentScheme
  readonly errors: Readonly<Record<string, string>>
  readonly onChange: (patch: Partial<EconomicsInput>) => void
}

export function EconomicsBlock({
  value,
  economics,
  scheme,
  errors,
  onChange,
}: EconomicsBlockProps) {
  const shipments = economics.shipmentsPerSale

  return (
    <Card
      title="Блок 3. Юнит-экономика"
      subtitle="Всё приводится к одной фактически выкупленной единице"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField
          label="Планируемая цена продажи"
          unit="₽"
          path="economics.sellingPrice"
          value={value.sellingPrice}
          onChange={(next) => onChange({ sellingPrice: next })}
          source="manual"
          error={errors['economics.sellingPrice']}
          hint="Цена, которую видит покупатель. Ориентир — медианная цена из Блока 1"
        />

        <NumberField
          label="Закупочная цена за единицу"
          unit="₽"
          path="economics.purchaseCost"
          value={value.purchaseCost}
          onChange={(next) => onChange({ purchaseCost: next })}
          source="manual"
          error={errors['economics.purchaseCost']}
          hint="Цена поставщика без доставки"
        />

        <NumberField
          label="Доставка до склада WB за единицу"
          unit="₽"
          path="economics.deliveryToWarehouse"
          value={value.deliveryToWarehouse}
          onChange={(next) => onChange({ deliveryToWarehouse: next })}
          source="manual"
          error={errors['economics.deliveryToWarehouse']}
          hint="Стоимость всей партии, делённая на её размер: фрахт, таможня, брокер"
        />

        <NumberField
          label="Упаковка за единицу"
          unit="₽"
          path="economics.packaging"
          value={value.packaging}
          onChange={(next) => onChange({ packaging: next })}
          source="manual"
          error={errors['economics.packaging']}
          hint="Пакет, вкладыш, этикетка, работа фасовщика"
        />

        <NumberField
          label="Комиссия Wildberries"
          unit="%"
          path="economics.wbCommissionPercent"
          value={value.wbCommissionPercent}
          onChange={(next) => onChange({ wbCommissionPercent: next })}
          source="mpstats"
          error={errors['economics.wbCommissionPercent']}
          hint="Из тарифов WB для вашей категории и схемы"
        />

        <NumberField
          label="Логистика WB за одну отправку"
          unit="₽"
          path="economics.wbLogisticsPerShipment"
          value={value.wbLogisticsPerShipment}
          onChange={(next) => onChange({ wbLogisticsPerShipment: next })}
          source="manual"
          error={errors['economics.wbLogisticsPerShipment']}
          hint="Тариф по объёму товара. Начисляется на каждую отправку, включая невыкупы"
        />

        <NumberField
          label="Обратная логистика за невыкуп"
          unit="₽"
          path="economics.reverseLogisticsPerReturn"
          value={value.reverseLogisticsPerReturn}
          onChange={(next) => onChange({ reverseLogisticsPerReturn: next })}
          source="manual"
          error={errors['economics.reverseLogisticsPerReturn']}
          hint="Тариф возврата WB, обычно 50–70 ₽. Платится за каждый невыкуп"
        />

        <NumberField
          label="Процент выкупа"
          unit="%"
          path="economics.buyoutPercent"
          value={value.buyoutPercent}
          onChange={(next) => onChange({ buyoutPercent: next })}
          source="mpstats"
          error={errors['economics.buyoutPercent']}
          hint="Одежда и обувь: 30–45%. Товары для дома: 85–95%"
        />

        {scheme === 'FBO' && (
          <NumberField
            label="Хранение за единицу в месяц"
            unit="₽"
            path="economics.storagePerUnit"
            value={value.storagePerUnit}
            onChange={(next) => onChange({ storagePerUnit: next })}
            source="manual"
            error={errors['economics.storagePerUnit']}
            hint="Только для FBO. При FBS не учитывается"
          />
        )}

        <NumberField
          label="Планируемые продажи в месяц"
          unit="шт"
          path="economics.plannedMonthlySales"
          value={value.plannedMonthlySales}
          onChange={(next) => onChange({ plannedMonthlySales: next })}
          source="manual"
          error={errors['economics.plannedMonthlySales']}
          hint="Реалистичный план выкупленных единиц. Ориентир — «продажи на карточку» из Блока 1"
        />

        <NumberField
          label="Рекламный бюджет в месяц"
          unit="₽"
          path="economics.monthlyAdBudget"
          value={value.monthlyAdBudget}
          onChange={(next) => onChange({ monthlyAdBudget: next })}
          source="manual"
          error={errors['economics.monthlyAdBudget']}
          hint="Общий бюджет за месяц, не на единицу — на единицу поделится само"
        />

        <NumberField
          label="Процент брака и несортицы"
          unit="%"
          path="economics.defectPercent"
          value={value.defectPercent}
          onChange={(next) => onChange({ defectPercent: next })}
          source="manual"
          error={errors['economics.defectPercent']}
          hint="Доля партии, непригодная к продаже. Обычно 1–5%"
        />

        <NumberField
          label="Ставка налога"
          unit="%"
          path="economics.taxPercent"
          value={value.taxPercent}
          onChange={(next) => onChange({ taxPercent: next })}
          source="manual"
          error={errors['economics.taxPercent']}
          hint="Подставляется из системы налогообложения, можно поправить"
        />

        <NumberField
          label="Прочие расходы на единицу"
          unit="₽"
          path="economics.otherCostsPerUnit"
          value={value.otherCostsPerUnit}
          onChange={(next) => onChange({ otherCostsPerUnit: next })}
          source="manual"
          error={errors['economics.otherCostsPerUnit']}
          hint="Сертификация и фотосъёмка в пересчёте на партию, маркировка «Честный знак»"
        />

        <NumberField
          label="Стартовый бюджет закупки"
          unit="₽"
          path="economics.startingBudget"
          value={value.startingBudget}
          onChange={(next) => onChange({ startingBudget: next })}
          source="manual"
          error={errors['economics.startingBudget']}
          hint="Сколько денег вкладывается в первую партию. Нужно для ROI"
        />
      </div>

      <div className="mt-6 border-t border-border-soft pt-5">
        <h3 className="mb-4 text-sm font-semibold text-ink-muted">Считается автоматически</h3>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ComputedField
            label="Отправок на одну продажу"
            value={shipments === null ? '—' : `${formatDecimal(shipments, 2)}`}
            hint="Логистика платится за каждую, включая невыкупы"
          />
          <ComputedField
            label="Себестоимость товара с браком"
            value={formatMoney(economics.goodsCostPerSale)}
          />
          <ComputedField
            label="Логистика на продажу"
            value={formatMoney(economics.wbLogisticsPerSale)}
            hint="С учётом обратной логистики за невыкупы"
          />
          <ComputedField label="Комиссия WB" value={formatMoney(economics.commissionPerSale)} />
          <ComputedField label="Налог" value={formatMoney(economics.taxPerSale)} />
          <ComputedField
            label="Реклама на единицу"
            value={formatMoney(economics.adPerSale)}
            hint="Бюджет, делённый на план продаж"
          />
          <ComputedField
            label="Прибыль с единицы"
            value={formatMoney(economics.netProfitPerUnit)}
          />
          <ComputedField label="Маржинальность" value={formatPercent(economics.marginPercent)} />
          <ComputedField label="ROI за месяц" value={formatPercent(economics.roiPercent)} />
          <ComputedField
            label="Прибыль за месяц"
            value={formatMoney(economics.monthlyProfit)}
          />
          <ComputedField
            label="Точка безубыточности"
            value={
              economics.breakEvenUnits === null
                ? 'Недостижима'
                : `${formatCount(economics.breakEvenUnits)} шт`
            }
            hint="Сколько единиц покрывают рекламный бюджет"
          />
          <ComputedField
            label="Минимальная цена"
            value={formatMoney(economics.minViablePrice)}
            hint="Цена, при которой прибыль равна нулю"
          />
        </div>
      </div>
    </Card>
  )
}
