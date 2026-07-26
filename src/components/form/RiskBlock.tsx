import { RISK_LABELS, RISK_LEVEL_LABELS } from '../../lib/scoring/risk'
import type { RiskKey, RiskLevel } from '../../types/model'
import { Card } from '../ui/fields'

const LEVELS: readonly RiskLevel[] = ['none', 'low', 'medium', 'high']

/** Подсказки к рискам: что именно учитывать при выборе уровня. */
const RISK_HINTS: Readonly<Record<RiskKey, string>> = {
  returns: 'Размерные товары, оттенки цвета, «не подошло»',
  qualityControl: 'Нужна ли поштучная проверка партии',
  seasonality: 'Отсутствует — спрос ровный; высокий — пик в 1–2 месяца года',
  cardBlock: 'Реплики, бренд-риски, спорный контент, категория 18+',
  dimensions: 'Влияет на тариф логистики и хранения',
  fragility: 'Стекло, керамика, электроника без ударопрочной упаковки',
  labelling: '«Честный знак»: одежда, обувь, парфюм, БАДы, шины',
  certification: 'Нужен ли СГР, декларация ТР ТС, отказное письмо',
  supplierLock: 'Есть ли альтернативные поставщики того же артикула',
  copycat: 'Насколько легко скопировать товар и отобрать спрос',
}

/** Порядок вывода: сначала самые критичные по умолчанию. */
const RISK_ORDER: readonly RiskKey[] = [
  'returns',
  'qualityControl',
  'seasonality',
  'cardBlock',
  'dimensions',
  'fragility',
  'labelling',
  'certification',
  'supplierLock',
  'copycat',
]

interface RiskBlockProps {
  readonly value: Readonly<Record<RiskKey, RiskLevel>>
  readonly onChange: (patch: Partial<Record<RiskKey, RiskLevel>>) => void
}

export function RiskBlock({ value, onChange }: RiskBlockProps) {
  return (
    <Card
      title="Блок 4. Товарные риски"
      subtitle="Чем выше риски, тем ниже итоговая оценка"
    >
      <div className="flex flex-col gap-3">
        {RISK_ORDER.map((key) => (
          <div
            key={key}
            className="flex flex-col gap-2 border-b border-border-soft pb-3 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <div className="flex flex-col">
              <span className="text-sm text-ink">{RISK_LABELS[key]}</span>
              <span className="text-xs leading-snug text-ink-faint">{RISK_HINTS[key]}</span>
            </div>

            {/* Сетка вместо flex: на узких экранах кнопки делят ширину, а не выходят за край. */}
            <div
              className="grid shrink-0 grid-cols-4 gap-1 sm:flex"
              role="group"
              aria-label={RISK_LABELS[key]}
            >
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={value[key] === level}
                  onClick={() => onChange({ [key]: level })}
                  className={`h-8 rounded-lg border px-1 text-[11px] font-medium transition sm:px-2.5 sm:text-xs
                    ${
                      value[key] === level
                        ? 'border-slate-800 bg-slate-800 text-white'
                        : 'border-border-soft bg-white text-ink-muted hover:border-slate-400 hover:text-ink'
                    }`}
                >
                  {RISK_LEVEL_LABELS[level]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}
