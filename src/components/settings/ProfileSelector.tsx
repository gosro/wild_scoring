import { useRef, useState } from 'react'
import type { ScoringProfile } from '../../types/profile'
import { Button } from '../ui/fields'

interface ProfileSelectorProps {
  readonly profiles: readonly ScoringProfile[]
  readonly activeId: string
  readonly onSelect: (id: string) => void
  readonly onCreate: (name: string) => void
  readonly onRename: (name: string) => void
  readonly onDelete: () => void
  readonly onExport: () => void
  readonly onImport: (text: string) => void
}

/**
 * Профили порогов: нормы для одежды, товаров для дома и электроники
 * сильно разные, поэтому наборы хранятся под именами.
 */
export function ProfileSelector({
  profiles,
  activeId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  onExport,
  onImport,
}: ProfileSelectorProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [mode, setMode] = useState<'create' | 'rename'>('create')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const active = profiles.find((profile) => profile.id === activeId)
  const isBuiltIn = active?.builtIn === true

  const startCreate = (): void => {
    setMode('create')
    setDraftName(active === undefined ? 'Мой профиль' : `${active.name} — копия`)
    setIsEditing(true)
  }

  const startRename = (): void => {
    setMode('rename')
    setDraftName(active?.name ?? '')
    setIsEditing(true)
  }

  const submit = (): void => {
    const name = draftName.trim()
    if (name === '') return

    if (mode === 'create') onCreate(name)
    else onRename(name)

    setIsEditing(false)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 items-center gap-2 text-sm">
          <span className="shrink-0 text-ink-muted">Профиль порогов</span>
          <select
            value={activeId}
            onChange={(event) => onSelect(event.target.value)}
            className="h-9 min-w-0 max-w-full flex-1 truncate rounded-lg border border-border-soft bg-white px-2.5 text-sm outline-none focus:border-slate-400"
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
                {profile.builtIn ? ' (встроенный)' : ''}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={startCreate}
          className="h-9 rounded-lg border border-border-soft bg-white px-3 text-xs font-medium text-ink-muted transition hover:border-slate-400 hover:text-ink"
        >
          Сохранить как новый
        </button>

        {!isBuiltIn && (
          <>
            <button
              type="button"
              onClick={startRename}
              className="h-9 rounded-lg border border-border-soft bg-white px-3 text-xs font-medium text-ink-muted transition hover:border-slate-400 hover:text-ink"
            >
              Переименовать
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="h-9 rounded-lg border border-bad/30 bg-white px-3 text-xs font-medium text-bad transition hover:bg-bad-soft"
            >
              Удалить
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onExport}
          className="h-9 rounded-lg border border-border-soft bg-white px-3 text-xs font-medium text-ink-muted transition hover:border-slate-400 hover:text-ink"
        >
          Экспорт JSON
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="h-9 rounded-lg border border-border-soft bg-white px-3 text-xs font-medium text-ink-muted transition hover:border-slate-400 hover:text-ink"
        >
          Импорт JSON
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file === undefined) return

            void file.text().then((text) => {
              onImport(text)
              event.target.value = ''
            })
          }}
        />
      </div>

      {isEditing && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border-soft bg-surface-muted p-3">
          <input
            type="text"
            value={draftName}
            autoFocus
            onChange={(event) => setDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit()
              if (event.key === 'Escape') setIsEditing(false)
            }}
            placeholder="Название профиля"
            className="h-9 min-w-48 flex-1 rounded-lg border border-border-soft px-3 text-sm outline-none focus:border-slate-400"
          />
          <Button variant="primary" onClick={submit}>
            {mode === 'create' ? 'Создать' : 'Сохранить'}
          </Button>
          <Button variant="ghost" onClick={() => setIsEditing(false)}>
            Отмена
          </Button>
        </div>
      )}
    </div>
  )
}
