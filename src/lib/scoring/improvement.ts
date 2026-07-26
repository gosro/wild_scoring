import type {
  AppliedModifier,
  CategoryScore,
  ImprovementKey,
  SubScore,
} from '../../types/model'
import type { ScoringProfile } from '../../types/profile'
import { clamp } from '../interpolate'

export const IMPROVEMENT_LABELS: Readonly<Record<ImprovementKey, string>> = {
  design: 'Улучшить дизайн',
  material: 'Улучшить материал',
  bundleContents: 'Расширить комплектацию',
  packaging: 'Улучшить упаковку',
  instruction: 'Добавить понятную инструкцию',
  gift: 'Добавить подарок или бонус',
  premiumVersion: 'Выпустить премиальную версию',
  budgetVersion: 'Выпустить бюджетную версию',
  colors: 'Выпустить разные цвета',
  sizes: 'Выпустить разные размеры',
  sets: 'Собрать наборы',
  productLine: 'Запустить линейку сопутствующих товаров',
}

/**
 * Оценка потенциала улучшения: доля отмеченных возможностей минус
 * штраф за отсутствие понятного отличия от ТОП-10.
 *
 * Отличие вынесено в отдельный штраф, а не в один из 12 пунктов,
 * потому что без визуально считываемого отличия вход в занятую нишу
 * не работает независимо от прочих улучшений.
 */
export function scoreImprovement(
  improvements: Readonly<Record<ImprovementKey, boolean>>,
  hasClearDifferentiator: boolean,
  profile: ScoringProfile,
): CategoryScore {
  const keys = Object.keys(IMPROVEMENT_LABELS) as ImprovementKey[]
  const yesCount = keys.filter((key) => improvements[key] === true).length
  const base = keys.length > 0 ? (yesCount / keys.length) * 100 : 0

  const subScores: readonly SubScore[] = [
    {
      key: 'improvementCount',
      label: 'Отмеченных возможностей улучшения',
      value: yesCount,
      formattedValue: `${yesCount} из ${keys.length}`,
      score: base,
      weight: 100,
      advantageText: `Товар можно улучшить по ${yesCount} направлениям из ${keys.length}`,
      weaknessText: `Возможностей улучшить товар мало: ${yesCount} из ${keys.length}`,
    },
    {
      key: 'differentiator',
      label: 'Понятное отличие от ТОП-10',
      value: hasClearDifferentiator ? 1 : 0,
      formattedValue: hasClearDifferentiator ? 'есть' : 'нет',
      score: hasClearDifferentiator ? 100 : 0,
      // Вес 0: в средний балл не входит, влияет отдельным штрафом ниже.
      weight: 0,
      advantageText: 'Есть понятное отличие от ТОП-10, которое видно на первом фото',
      weaknessText: 'Нет понятного отличия от ТОП-10 — покупателю не за что выбрать вас',
    },
  ]

  const modifiers = collectModifiers(hasClearDifferentiator, profile)
  const total = modifiers.reduce((sum, modifier) => sum + modifier.delta, base)

  return {
    key: 'improvement',
    label: 'Потенциал улучшения',
    score: clamp(total),
    weight: profile.categoryWeights.improvement,
    subScores,
    modifiers,
  }
}

function collectModifiers(
  hasClearDifferentiator: boolean,
  profile: ScoringProfile,
): readonly AppliedModifier[] {
  const penalty = profile.improvement.noDifferentiatorPenalty

  if (!penalty.enabled || hasClearDifferentiator) return []

  return [
    {
      key: 'noDifferentiator',
      label: 'Нет понятного отличия от ТОП-10 для первого фото',
      delta: penalty.delta,
    },
  ]
}
