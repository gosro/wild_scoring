import { DEFAULT_PROFILE } from '../../lib/profile/defaultProfile'
import { IMPROVEMENT_LABELS } from '../../lib/scoring/improvement'
import { RISK_LABELS } from '../../lib/scoring/risk'
import { STOP_FACTOR_ORDER, STOP_FACTOR_TITLES } from '../../lib/stopFactors'
import type { CategoryKey, RiskKey } from '../../types/model'
import type {
  CompetitionMetricKey,
  ControlPoint,
  EconomyMetricKey,
  MarketMetricKey,
  ScalabilityMetricKey,
  ScoringProfile,
  StopFactorKey,
} from '../../types/profile'
import { Button, Card } from '../ui/fields'
import { DualModifierEditor, ModifierEditor, NumberCell } from './ModifierEditor'
import { PointsEditor } from './PointsEditor'
import { WeightEditor } from './WeightEditor'

const CATEGORY_LABELS: Readonly<Record<CategoryKey, string>> = {
  market: 'Рынок',
  competition: 'Конкуренция',
  economy: 'Экономика',
  risk: 'Риски',
  improvement: 'Потенциал улучшения',
  scalability: 'Масштабируемость',
}

const MARKET_LABELS: Readonly<Record<MarketMetricKey, string>> = {
  nicheRevenue: 'Оборот ниши, ₽/мес',
  growth12m: 'Рост ниши за 12 месяцев, %',
  revenuePerCard: 'Оборот на карточку, ₽/мес',
  salesPerCard: 'Продажи на карточку, шт/мес',
  cardsWithSalesShare: 'Доля карточек с продажами, %',
}

const COMPETITION_LABELS: Readonly<Record<CompetitionMetricKey, string>> = {
  newcomerRevenueShare: 'Доля выручки у новинок младше 3 мес, %',
  top10Share: 'Доля ТОП-10, %',
  medianReviewsTop20: 'Медианное число отзывов ТОП-20',
  medianCardAgeTop20: 'Медианный возраст карточек ТОП-20, мес',
  competitorCardQuality: 'Качество карточек конкурентов, 1–5',
  cardsPerSeller: 'Карточек на продавца',
}

const ECONOMY_LABELS: Readonly<Record<EconomyMetricKey, string>> = {
  marginPercent: 'Маржинальность, %',
  roiPercent: 'ROI за месяц, %',
  netProfitPerUnit: 'Прибыль с единицы, ₽',
  monthlyProfit: 'Прибыль за месяц, ₽',
  priceHeadroomPercent: 'Запас по цене, %',
}

const SCALABILITY_LABELS: Readonly<Record<ScalabilityMetricKey, string>> = {
  capacityRatio: 'Ёмкость ниши против плана, отношение',
  brandPotential: 'Потенциал бренда, 1–5',
  copyDifficulty: 'Сложность копирования, 1–5',
  productLinePotential: 'Наборы и линейка, 0–2',
  barrierProtection: 'Барьеры как защита, 1–5',
}

interface SettingsPanelProps {
  readonly profile: ScoringProfile
  readonly onChange: (profile: ScoringProfile) => void
  readonly onClose: () => void
  readonly onResetToDefault: () => void
}

/**
 * Редактор порогов. Все числа из Частей 5 и 6 настраиваются здесь,
 * без правки кода. Дефолтный профиль только для чтения — от него
 * всегда можно откатиться.
 */
export function SettingsPanel({
  profile,
  onChange,
  onClose,
  onResetToDefault,
}: SettingsPanelProps) {
  const isReadOnly = profile.builtIn

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Настройки скоринга</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            Профиль «{profile.name}»
            {isReadOnly && ' — встроенный, только для чтения'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!isReadOnly && (
            <Button variant="secondary" onClick={onResetToDefault}>
              Сбросить к значениям по умолчанию
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Вернуться к расчёту
          </Button>
        </div>
      </div>

      {isReadOnly && (
        <p className="rounded-lg border border-warn/30 bg-warn-soft px-4 py-3 text-sm leading-snug text-ink">
          Это встроенный профиль. Чтобы менять пороги, создайте свой профиль кнопкой
          «Сохранить как новый профиль» в шапке — так к значениям по умолчанию всегда можно
          вернуться.
        </p>
      )}

      <fieldset disabled={isReadOnly} className="flex flex-col gap-4">
        <Card
          title="Веса шести оценок"
          subtitle="Определяют вклад каждой оценки в итоговый балл"
        >
          <WeightEditor
            title="Вклад в итоговый балл"
            labels={CATEGORY_LABELS}
            weights={profile.categoryWeights}
            onChange={(weights) => onChange({ ...profile, categoryWeights: weights })}
          />
        </Card>

        <Card title="Светофор" subtitle="Границы цветовых зон и правило провального блока">
          <div className="flex flex-wrap gap-3">
            <NumberCell
              label="Зелёный от"
              value={profile.trafficLight.greenFrom}
              onChange={(value) =>
                onChange({
                  ...profile,
                  trafficLight: { ...profile.trafficLight, greenFrom: value },
                })
              }
            />
            <NumberCell
              label="Жёлтый от"
              value={profile.trafficLight.yellowFrom}
              onChange={(value) =>
                onChange({
                  ...profile,
                  trafficLight: { ...profile.trafficLight, yellowFrom: value },
                })
              }
            />
            <NumberCell
              label="Провальный блок"
              value={profile.trafficLight.weakBlockThreshold}
              onChange={(value) =>
                onChange({
                  ...profile,
                  trafficLight: { ...profile.trafficLight, weakBlockThreshold: value },
                })
              }
            />
          </div>

          {profile.trafficLight.greenFrom <= profile.trafficLight.yellowFrom && (
            <p className="mt-3 rounded bg-bad-soft px-3 py-2 text-xs text-bad">
              Граница зелёного должна быть строго выше границы жёлтого.
            </p>
          )}

          <p className="mt-3 text-xs leading-snug text-ink-faint">
            Любая частная оценка ниже порога «провальный блок» запрещает зелёный статус.
            Значение 0 отключает правило.
          </p>
        </Card>

        <Card title="Рынок" subtitle="Контрольные точки и веса подпоказателей">
          <div className="flex flex-col gap-3">
            {(Object.keys(MARKET_LABELS) as MarketMetricKey[]).map((key) => (
              <PointsEditor
                key={key}
                label={MARKET_LABELS[key]}
                weight={profile.market.metrics[key].weight}
                points={profile.market.metrics[key].points}
                changed={isMetricChanged('market', key, profile)}
                onWeightChange={(weight) =>
                  onChange({
                    ...profile,
                    market: {
                      ...profile.market,
                      metrics: {
                        ...profile.market.metrics,
                        [key]: { ...profile.market.metrics[key], weight },
                      },
                    },
                  })
                }
                onPointsChange={(points) =>
                  onChange({
                    ...profile,
                    market: {
                      ...profile.market,
                      metrics: {
                        ...profile.market.metrics,
                        [key]: { ...profile.market.metrics[key], points },
                      },
                    },
                  })
                }
              />
            ))}

            <DualModifierEditor
              label="Бонус за упущенную выручку"
              hint="Высокий out-of-stock означает неудовлетворённый спрос"
              value={profile.market.lostRevenueBonus}
              onChange={(value) =>
                onChange({ ...profile, market: { ...profile.market, lostRevenueBonus: value } })
              }
            />
          </div>
        </Card>

        <Card title="Конкуренция" subtitle="Высокий балл означает благоприятные условия для входа">
          <div className="flex flex-col gap-3">
            {(Object.keys(COMPETITION_LABELS) as CompetitionMetricKey[]).map((key) => (
              <PointsEditor
                key={key}
                label={COMPETITION_LABELS[key]}
                weight={profile.competition.metrics[key].weight}
                points={profile.competition.metrics[key].points}
                changed={isMetricChanged('competition', key, profile)}
                onWeightChange={(weight) =>
                  onChange({
                    ...profile,
                    competition: {
                      ...profile.competition,
                      metrics: {
                        ...profile.competition.metrics,
                        [key]: { ...profile.competition.metrics[key], weight },
                      },
                    },
                  })
                }
                onPointsChange={(points) =>
                  onChange({
                    ...profile,
                    competition: {
                      ...profile.competition,
                      metrics: {
                        ...profile.competition.metrics,
                        [key]: { ...profile.competition.metrics[key], points },
                      },
                    },
                  })
                }
              />
            ))}

            <ModifierEditor
              label="Слабый рейтинг лидеров"
              hint="Рейтинг ТОП-20 не выше порога — качество можно перебить"
              thresholdLabel="Рейтинг ≤"
              value={profile.competition.weakLeaderRating}
              onChange={(value) =>
                onChange({
                  ...profile,
                  competition: { ...profile.competition, weakLeaderRating: value },
                })
              }
            />
            <ModifierEditor
              label="Сильный рейтинг лидеров"
              thresholdLabel="Рейтинг ≥"
              value={profile.competition.strongLeaderRating}
              onChange={(value) =>
                onChange({
                  ...profile,
                  competition: { ...profile.competition, strongLeaderRating: value },
                })
              }
            />
            <ModifierEditor
              label="Высокий приток продавцов"
              hint="Вероятен демпинг"
              thresholdLabel="Приток ≥ %"
              value={profile.competition.sellerInflow}
              onChange={(value) =>
                onChange({
                  ...profile,
                  competition: { ...profile.competition, sellerInflow: value },
                })
              }
            />
            <ModifierEditor
              label="Реклама у большинства карточек ТОП"
              thresholdLabel="Доля ≥ %"
              value={profile.competition.highAdSaturation}
              onChange={(value) =>
                onChange({
                  ...profile,
                  competition: { ...profile.competition, highAdSaturation: value },
                })
              }
            />
            <ModifierEditor
              label="Реклама у малой части ТОП"
              thresholdLabel="Доля ≤ %"
              value={profile.competition.lowAdSaturation}
              onChange={(value) =>
                onChange({
                  ...profile,
                  competition: { ...profile.competition, lowAdSaturation: value },
                })
              }
            />
          </div>
        </Card>

        <Card title="Экономика" subtitle="Самый весомый блок итогового балла">
          <div className="flex flex-col gap-3">
            {(Object.keys(ECONOMY_LABELS) as EconomyMetricKey[]).map((key) => (
              <PointsEditor
                key={key}
                label={ECONOMY_LABELS[key]}
                weight={profile.economy.metrics[key].weight}
                points={profile.economy.metrics[key].points}
                changed={isMetricChanged('economy', key, profile)}
                onWeightChange={(weight) =>
                  onChange({
                    ...profile,
                    economy: {
                      ...profile.economy,
                      metrics: {
                        ...profile.economy.metrics,
                        [key]: { ...profile.economy.metrics[key], weight },
                      },
                    },
                  })
                }
                onPointsChange={(points) =>
                  onChange({
                    ...profile,
                    economy: {
                      ...profile.economy,
                      metrics: {
                        ...profile.economy.metrics,
                        [key]: { ...profile.economy.metrics[key], points },
                      },
                    },
                  })
                }
              />
            ))}

            <ModifierEditor
              label="Точка безубыточности выше плана продаж"
              hint="Порог не используется: сравнение идёт с планом"
              value={profile.economy.breakEvenAbovePlan}
              onChange={(value) =>
                onChange({ ...profile, economy: { ...profile.economy, breakEvenAbovePlan: value } })
              }
            />
            <ModifierEditor
              label="Цена выше медианы ниши"
              thresholdLabel="Выше на %"
              value={profile.economy.pricePremium}
              onChange={(value) =>
                onChange({ ...profile, economy: { ...profile.economy, pricePremium: value } })
              }
            />
            <ModifierEditor
              label="Цена ниже медианы ниши"
              hint="Риск ценовой войны"
              thresholdLabel="Ниже на %"
              value={profile.economy.priceDumping}
              onChange={(value) =>
                onChange({ ...profile, economy: { ...profile.economy, priceDumping: value } })
              }
            />
          </div>
        </Card>

        <Card
          title="Риски"
          subtitle={`Множители критичности. Максимальный штраф: ${maxPenalty(profile).toFixed(1)}`}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(RISK_LABELS) as RiskKey[]).map((key) => (
              <label key={key} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate text-ink-muted">{RISK_LABELS[key]}</span>
                <input
                  type="number"
                  value={profile.risk.multipliers[key]}
                  min={0}
                  step={0.1}
                  onChange={(event) => {
                    const parsed = Number(event.target.value)
                    onChange({
                      ...profile,
                      risk: {
                        ...profile.risk,
                        multipliers: {
                          ...profile.risk.multipliers,
                          [key]: Number.isFinite(parsed) ? parsed : 0,
                        },
                      },
                    })
                  }}
                  className="h-8 w-16 shrink-0 rounded border border-border-soft px-2 text-right text-xs tabular-nums outline-none focus:border-slate-400"
                />
              </label>
            ))}
          </div>

          <div className="mt-3">
            <DualModifierEditor
              label="Штраф за процент брака"
              value={profile.risk.defectPenalty}
              onChange={(value) =>
                onChange({ ...profile, risk: { ...profile.risk, defectPenalty: value } })
              }
            />
          </div>
        </Card>

        <Card
          title="Потенциал улучшения"
          subtitle={`Считается как доля «Да» из ${Object.keys(IMPROVEMENT_LABELS).length} пунктов`}
        >
          <ModifierEditor
            label="Штраф за отсутствие отличия от ТОП-10"
            hint="Порог не используется: проверяется ответ «Нет»"
            value={profile.improvement.noDifferentiatorPenalty}
            onChange={(value) =>
              onChange({ ...profile, improvement: { noDifferentiatorPenalty: value } })
            }
          />
        </Card>

        <Card title="Масштабируемость" subtitle="Считается из данных других блоков">
          <div className="flex flex-col gap-3">
            {(Object.keys(SCALABILITY_LABELS) as ScalabilityMetricKey[]).map((key) => (
              <PointsEditor
                key={key}
                label={SCALABILITY_LABELS[key]}
                weight={profile.scalability.metrics[key].weight}
                points={profile.scalability.metrics[key].points}
                changed={isMetricChanged('scalability', key, profile)}
                onWeightChange={(weight) =>
                  onChange({
                    ...profile,
                    scalability: {
                      metrics: {
                        ...profile.scalability.metrics,
                        [key]: { ...profile.scalability.metrics[key], weight },
                      },
                    },
                  })
                }
                onPointsChange={(points) =>
                  onChange({
                    ...profile,
                    scalability: {
                      metrics: {
                        ...profile.scalability.metrics,
                        [key]: { ...profile.scalability.metrics[key], points },
                      },
                    },
                  })
                }
              />
            ))}
          </div>
        </Card>

        <Card
          title="Штраф за барьеры входа"
          subtitle="Средний балл барьеров переводится в штрафные баллы итога"
        >
          <label className="mb-3 flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={profile.entryBarrier.enabled}
              onChange={(event) =>
                onChange({
                  ...profile,
                  entryBarrier: { ...profile.entryBarrier, enabled: event.target.checked },
                })
              }
              className="h-4 w-4 accent-slate-800"
            />
            Штраф активен
          </label>

          <PointsEditor
            label="Средний барьер → штрафные баллы"
            hint="Столбец «Балл» здесь означает величину штрафа, а не оценку"
            weight={null}
            points={profile.entryBarrier.points}
            onPointsChange={(points) =>
              onChange({ ...profile, entryBarrier: { ...profile.entryBarrier, points } })
            }
          />
        </Card>

        <Card
          title="Стоп-факторы"
          subtitle="Порог и активность. Логика условий остаётся в коде"
        >
          <div className="flex flex-col gap-2">
            {STOP_FACTOR_ORDER.map(({ key, id }) => (
              <StopFactorRow
                key={key}
                id={id}
                factorKey={key}
                profile={profile}
                onChange={onChange}
              />
            ))}
          </div>

          <p className="mt-3 text-xs leading-snug text-ink-faint">
            Отключённые стоп-факторы перечисляются в результате отдельной строкой — чтобы
            нельзя было снять защиту и забыть об этом.
          </p>
        </Card>
      </fieldset>
    </div>
  )
}

interface StopFactorRowProps {
  readonly id: number
  readonly factorKey: StopFactorKey
  readonly profile: ScoringProfile
  readonly onChange: (profile: ScoringProfile) => void
}

/** Стоп-факторы, у которых порог не участвует в условии. */
const THRESHOLDLESS: readonly StopFactorKey[] = [
  'breakEvenAbovePlan',
  'priceBelowViable',
  'budgetTooSmall',
  'nonPositiveProfit',
]

function StopFactorRow({ id, factorKey, profile, onChange }: StopFactorRowProps) {
  const config = profile.stopFactors[factorKey]
  const hasThreshold = !THRESHOLDLESS.includes(factorKey)

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-soft bg-white p-3 ${
        config.enabled ? '' : 'opacity-60'
      }`}
    >
      <label className="flex min-w-0 flex-1 items-center gap-2">
        <input
          type="checkbox"
          checked={config.enabled}
          onChange={(event) =>
            onChange({
              ...profile,
              stopFactors: {
                ...profile.stopFactors,
                [factorKey]: { ...config, enabled: event.target.checked },
              },
            })
          }
          className="h-4 w-4 shrink-0 accent-slate-800"
        />
        <span className="min-w-0 text-sm text-ink">
          <span className="mr-1.5 text-ink-faint">№{id}</span>
          {STOP_FACTOR_TITLES[factorKey]}
        </span>
      </label>

      {hasThreshold ? (
        <NumberCell
          label="Порог"
          value={config.threshold}
          onChange={(value) =>
            onChange({
              ...profile,
              stopFactors: {
                ...profile.stopFactors,
                [factorKey]: { ...config, threshold: value },
              },
            })
          }
        />
      ) : (
        <span className="text-xs text-ink-faint">без порога</span>
      )}
    </div>
  )
}

function maxPenalty(profile: ScoringProfile): number {
  const total = Object.values(profile.risk.multipliers).reduce((sum, value) => sum + value, 0)
  return 3 * total
}

/** Отмечает подпоказатели, изменённые относительно дефолта. */
function isMetricChanged(
  section: 'market' | 'competition' | 'economy' | 'scalability',
  key: string,
  profile: ScoringProfile,
): boolean {
  const current = (
    profile[section] as { metrics: Record<string, { weight: number; points: readonly ControlPoint[] }> }
  ).metrics[key]

  const original = (
    DEFAULT_PROFILE[section] as {
      metrics: Record<string, { weight: number; points: readonly ControlPoint[] }>
    }
  ).metrics[key]

  if (current === undefined || original === undefined) return false
  if (current.weight !== original.weight) return true
  if (current.points.length !== original.points.length) return true

  return current.points.some((point, index) => {
    const originalPoint = original.points[index]
    if (originalPoint === undefined) return true
    return point.value !== originalPoint.value || point.score !== originalPoint.score
  })
}
