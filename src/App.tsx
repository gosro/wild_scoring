import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BarrierBlock } from './components/form/BarrierBlock'
import { CompetitionBlock } from './components/form/CompetitionBlock'
import { EconomicsBlock } from './components/form/EconomicsBlock'
import { HeaderBlock } from './components/form/HeaderBlock'
import { ImprovementBlock } from './components/form/ImprovementBlock'
import { MarketBlock } from './components/form/MarketBlock'
import { RiskBlock } from './components/form/RiskBlock'
import { ResultPanel } from './components/result/ResultPanel'
import { ProfileSelector } from './components/settings/ProfileSelector'
import { SettingsPanel } from './components/settings/SettingsPanel'
import { Button } from './components/ui/fields'
import { formatScore } from './lib/format'
import { DEFAULT_PROFILE } from './lib/profile/defaultProfile'
import {
  exportProfileToJson,
  importProfileFromJson,
  loadActiveProfileId,
  loadProfiles,
  makeProfileId,
  saveActiveProfileId,
  saveProfiles,
  uniqueProfileId,
} from './lib/profile/storage'
import { EMPTY_INPUT, SAMPLE_INPUT } from './lib/sampleInput'
import { TAX_RATES } from './lib/taxRates'
import { computeScoring } from './lib/scoring'
import {
  appendSaved,
  buildCsv,
  clearDraft,
  downloadTextFile,
  loadDraft,
  loadSaved,
  persistSaved,
  saveDraft,
  type SavedCalculation,
} from './lib/storage'
import { errorMap, validateInput } from './lib/validation'
import type { ScoringInput, TaxSystem, TrafficLight } from './types/model'
import type { ScoringProfile } from './types/profile'

const DRAFT_DEBOUNCE_MS = 500

const LIGHT_DOT: Readonly<Record<TrafficLight, string>> = {
  green: 'bg-good',
  yellow: 'bg-warn',
  red: 'bg-bad',
}

export default function App() {
  const [input, setInput] = useState<ScoringInput>(() => loadDraft() ?? EMPTY_INPUT)
  const [profiles, setProfiles] = useState<readonly ScoringProfile[]>(
    () => loadProfiles().profiles,
  )
  const [activeProfileId, setActiveProfileId] = useState<string>(() => loadActiveProfileId())
  const [saved, setSaved] = useState<readonly SavedCalculation[]>(() => loadSaved())
  const [view, setView] = useState<'form' | 'settings'>('form')
  const [hasCalculated, setHasCalculated] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const resultRef = useRef<HTMLDivElement>(null)

  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === activeProfileId) ?? DEFAULT_PROFILE,
    [profiles, activeProfileId],
  )

  const errors = useMemo(() => errorMap(validateInput(input)), [input])
  const isValid = Object.keys(errors).length === 0

  // Результат считается на каждое изменение: прилипающая строка показывает
  // балл живьём, но крупный блок появляется только после «Рассчитать».
  const result = useMemo(() => computeScoring(input, activeProfile), [input, activeProfile])

  // Черновик пишется с задержкой, чтобы не дёргать localStorage на каждый символ.
  useEffect(() => {
    const timer = setTimeout(() => {
      saveDraft(input)
    }, DRAFT_DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [input])

  useEffect(() => {
    saveActiveProfileId(activeProfileId)
  }, [activeProfileId])

  useEffect(() => {
    if (notice === null) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const patchInput = useCallback((patch: Partial<ScoringInput>) => {
    setInput((current) => ({ ...current, ...patch }))
  }, [])

  const handleTaxSystemChange = useCallback((system: TaxSystem) => {
    setInput((current) => ({
      ...current,
      taxSystem: system,
      economics: { ...current.economics, taxPercent: TAX_RATES[system] },
    }))
  }, [])

  const handleCalculate = (): void => {
    setHasCalculated(true)
    // Прокрутка после рендера результата.
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const handleClear = (): void => {
    setInput(EMPTY_INPUT)
    setHasCalculated(false)
    clearDraft()
    setNotice('Форма очищена')
  }

  const handleFillSample = (): void => {
    setInput(SAMPLE_INPUT)
    setHasCalculated(true)
    setNotice('Подставлен демонстрационный набор')
  }

  const handleProfileChange = (next: ScoringProfile): void => {
    setProfiles((current) => {
      const updated = current.map((profile) => (profile.id === next.id ? next : profile))
      saveProfiles(updated)
      return updated
    })
  }

  const handleProfileCreate = (name: string): void => {
    const id = uniqueProfileId(makeProfileId(name), profiles)
    const created: ScoringProfile = { ...activeProfile, id, name, builtIn: false }

    setProfiles((current) => {
      const updated = [...current, created]
      saveProfiles(updated)
      return updated
    })
    setActiveProfileId(id)
    setNotice(`Создан профиль «${name}»`)
  }

  const handleProfileRename = (name: string): void => {
    handleProfileChange({ ...activeProfile, name })
    setNotice('Профиль переименован')
  }

  const handleProfileDelete = (): void => {
    if (activeProfile.builtIn) return

    setProfiles((current) => {
      const updated = current.filter((profile) => profile.id !== activeProfile.id)
      saveProfiles(updated)
      return updated
    })
    setActiveProfileId(DEFAULT_PROFILE.id)
    setNotice('Профиль удалён, активен профиль по умолчанию')
  }

  const handleProfileReset = (): void => {
    handleProfileChange({
      ...DEFAULT_PROFILE,
      id: activeProfile.id,
      name: activeProfile.name,
      builtIn: false,
    })
    setNotice('Пороги профиля сброшены к значениям по умолчанию')
  }

  const handleProfileExport = (): void => {
    downloadTextFile(
      `wb-scoring-profile-${activeProfile.id}.json`,
      exportProfileToJson(activeProfile),
      'application/json',
    )
  }

  const handleProfileImport = (text: string): void => {
    const parsed = importProfileFromJson(text)

    if (parsed.fellBackToDefault) {
      setNotice(parsed.error ?? 'Профиль не удалось прочитать')
      return
    }

    const id = uniqueProfileId(parsed.profile.id, profiles)
    const imported: ScoringProfile = { ...parsed.profile, id, builtIn: false }

    setProfiles((current) => {
      const updated = [...current, imported]
      saveProfiles(updated)
      return updated
    })
    setActiveProfileId(id)

    setNotice(
      parsed.repairedFields.length > 0
        ? `Профиль импортирован, восстановлено полей: ${parsed.repairedFields.length}`
        : 'Профиль импортирован',
    )
  }

  const handleSaveResult = (): void => {
    // Время берётся здесь, а не в расчётном слое: расчёт остаётся чистым.
    const now = new Date()
    const id = `${makeProfileId(input.productName)}-${now.getTime()}`
    const updated = appendSaved(saved, result, now.toISOString(), id)

    setSaved(updated)
    setNotice(
      persistSaved(updated)
        ? 'Расчёт сохранён в браузере'
        : 'Не удалось сохранить: хранилище браузера недоступно',
    )
  }

  const handleLoadSaved = (entry: SavedCalculation): void => {
    setInput(entry.input)
    setHasCalculated(true)
    setNotice(`Загружен расчёт «${entry.productName}»`)
  }

  const handleDeleteSaved = (id: string): void => {
    const updated = saved.filter((entry) => entry.id !== id)
    setSaved(updated)
    persistSaved(updated)
  }

  const handleCsv = (): void => {
    downloadTextFile(
      `wb-scoring-${makeProfileId(input.productName)}.csv`,
      buildCsv(result),
      'text/csv;charset=utf-8',
    )
  }

  if (view === 'settings') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        {notice !== null && <Notice text={notice} />}
        <div className="mb-4">
          <ProfileSelector
            profiles={profiles}
            activeId={activeProfileId}
            onSelect={setActiveProfileId}
            onCreate={handleProfileCreate}
            onRename={handleProfileRename}
            onDelete={handleProfileDelete}
            onExport={handleProfileExport}
            onImport={handleProfileImport}
          />
        </div>

        <SettingsPanel
          profile={activeProfile}
          onChange={handleProfileChange}
          onClose={() => setView('form')}
          onResetToDefault={handleProfileReset}
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen pb-16">
      {hasCalculated && (
        <div className="no-print sticky top-0 z-10 border-b border-border-soft bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <span className="min-w-0 truncate text-sm text-ink-muted">
              {input.productName.trim() === '' ? 'Без названия' : input.productName}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${LIGHT_DOT[result.light]}`} />
              <span className="text-sm font-semibold tabular-nums text-ink">
                {formatScore(result.finalScore)} / 100
              </span>
            </span>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        <header className="mb-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                Скоринг ниши Wildberries
              </h1>
              <p className="mt-1 text-sm leading-snug text-ink-muted">
                Оценка перспективности товара по данным MPSTATS и юнит-экономике
              </p>
            </div>

            <button
              type="button"
              onClick={() => setView('settings')}
              className="no-print h-10 shrink-0 rounded-lg border border-border-soft bg-white px-4 text-sm font-medium text-ink-muted transition hover:border-slate-400 hover:text-ink"
            >
              Настройки порогов
            </button>
          </div>

          <div className="no-print mt-4">
            <ProfileSelector
              profiles={profiles}
              activeId={activeProfileId}
              onSelect={setActiveProfileId}
              onCreate={handleProfileCreate}
              onRename={handleProfileRename}
              onDelete={handleProfileDelete}
              onExport={handleProfileExport}
              onImport={handleProfileImport}
            />
          </div>

          <div className="no-print mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleFillSample}>
              Заполнить пример
            </Button>
            <Button variant="ghost" onClick={handleClear}>
              Очистить форму
            </Button>
          </div>
        </header>

        {notice !== null && <Notice text={notice} />}

        <div className="no-print flex flex-col gap-4">
          <HeaderBlock
            input={input}
            errors={errors}
            onChange={patchInput}
            onTaxSystemChange={handleTaxSystemChange}
          />

          <MarketBlock
            value={input.market}
            derived={result.marketDerived}
            errors={errors}
            onChange={(patch) =>
              setInput((current) => ({ ...current, market: { ...current.market, ...patch } }))
            }
          />

          <CompetitionBlock
            value={input.competition}
            derived={result.competitionDerived}
            errors={errors}
            onChange={(patch) =>
              setInput((current) => ({
                ...current,
                competition: { ...current.competition, ...patch },
              }))
            }
          />

          <EconomicsBlock
            value={input.economics}
            economics={result.economics}
            scheme={input.scheme}
            errors={errors}
            onChange={(patch) =>
              setInput((current) => ({
                ...current,
                economics: { ...current.economics, ...patch },
              }))
            }
          />

          <RiskBlock
            value={input.risks}
            onChange={(patch) =>
              setInput((current) => ({ ...current, risks: { ...current.risks, ...patch } }))
            }
          />

          <ImprovementBlock
            value={input.improvements}
            hasClearDifferentiator={input.hasClearDifferentiator}
            onChange={(patch) =>
              setInput((current) => ({
                ...current,
                improvements: { ...current.improvements, ...patch },
              }))
            }
            onDifferentiatorChange={(value) => patchInput({ hasClearDifferentiator: value })}
          />

          <BarrierBlock
            value={input.barriers}
            onChange={(patch) =>
              setInput((current) => ({ ...current, barriers: { ...current.barriers, ...patch } }))
            }
          />

          <div className="flex flex-col gap-3 rounded-xl border border-border-soft bg-surface p-5">
            {!isValid && (
              <p className="text-sm leading-snug text-bad">
                Заполните обязательные поля: осталось {Object.keys(errors).length}
              </p>
            )}

            <Button variant="primary" onClick={handleCalculate} disabled={!isValid}>
              Рассчитать
            </Button>
          </div>
        </div>

        {hasCalculated && (
          <div ref={resultRef} className="mt-8 scroll-mt-16">
            <ResultPanel
              result={result}
              greenFrom={activeProfile.trafficLight.greenFrom}
              yellowFrom={activeProfile.trafficLight.yellowFrom}
            />

            <div className="no-print mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={handleSaveResult}>
                Сохранить расчёт
              </Button>
              <Button variant="secondary" onClick={handleCsv}>
                Скачать CSV
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                Распечатать или PDF
              </Button>
            </div>

            <p className="no-print mt-2 text-xs leading-snug text-ink-faint">
              Расчёты и профили порогов хранятся только в этом браузере и не синхронизируются
              между устройствами. Для обмена настройками используйте экспорт и импорт JSON.
            </p>
          </div>
        )}

        {saved.length > 0 && (
          <section className="no-print mt-8 rounded-xl border border-border-soft bg-surface p-5">
            <h2 className="mb-3 text-base font-semibold text-ink">
              Сохранённые расчёты: {saved.length}
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-border-soft text-left text-xs text-ink-faint">
                    <th className="pb-2 font-medium">Товар</th>
                    <th className="pb-2 font-medium">Профиль</th>
                    <th className="pb-2 font-medium">Дата</th>
                    <th className="pb-2 text-right font-medium">Балл</th>
                    <th className="w-32" />
                  </tr>
                </thead>
                <tbody>
                  {saved.map((entry) => (
                    <tr key={entry.id} className="border-b border-border-soft last:border-b-0">
                      <td className="py-2 pr-2 text-ink">{entry.productName}</td>
                      <td className="py-2 pr-2 text-xs text-ink-muted">{entry.profileName}</td>
                      <td className="py-2 pr-2 text-xs text-ink-muted">
                        {entry.savedAt.slice(0, 10)}
                      </td>
                      <td className="py-2 pr-2 text-right">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              LIGHT_DOT[entry.light as TrafficLight] ?? 'bg-slate-300'
                            }`}
                          />
                          <span className="font-medium tabular-nums text-ink">
                            {formatScore(entry.finalScore)}
                          </span>
                        </span>
                      </td>
                      <td className="py-2">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleLoadSaved(entry)}
                            className="h-7 rounded px-2 text-xs text-ink-muted transition hover:bg-slate-100 hover:text-ink"
                          >
                            Загрузить
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSaved(entry.id)}
                            className="h-7 rounded px-2 text-xs text-ink-faint transition hover:bg-bad-soft hover:text-bad"
                          >
                            Удалить
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

interface NoticeProps {
  readonly text: string
}

function Notice({ text }: NoticeProps) {
  return (
    <div
      role="status"
      className="no-print mb-4 rounded-lg border border-border-soft bg-white px-4 py-2.5 text-sm text-ink"
    >
      {text}
    </div>
  )
}
