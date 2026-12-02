import { useState } from 'react'
import { Excalidraw, exportToSvg, getSceneVersion, serializeAsJSON } from '@excalidraw/excalidraw'
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types'
import '@excalidraw/excalidraw/index.css'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { language, t } from '@/i18n'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import type { DrawingPayload } from './drawing'

declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string
  }
}

// The fonts come from the app, see vite.config.ts.
window.EXCALIDRAW_ASSET_PATH = '/excalidraw-assets/'

export type DrawingCanvasProps = {
  initial: DrawingPayload['scene'] | null
  onSave: (drawing: DrawingPayload) => void
  onClose: () => void
}

// The Excalidraw editor itself. It weighs a few megabytes, so it is loaded only
// when a scheme is opened.
export default function DrawingCanvas({ initial, onSave, onClose }: DrawingCanvasProps) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [startVersion, setStartVersion] = useState<number | null>(null)
  const dark = document.documentElement.classList.contains('dark')

  function changed() {
    return api !== null && startVersion !== null && getSceneVersion(api.getSceneElements()) !== startVersion
  }

  function close() {
    if (changed()) setConfirmingClose(true)
    else onClose()
  }

  async function save() {
    if (!api) return
    const elements = api.getSceneElements()
    if (elements.length === 0) {
      toast.error(t('drawing.empty'))
      return
    }
    setSaving(true)
    try {
      const appState = api.getAppState()
      const files = api.getFiles()
      const scene = JSON.parse(serializeAsJSON(elements, appState, files, 'local')) as DrawingPayload['scene']
      // The preview is always light, so it reads the same in every theme.
      const svg = await exportToSvg({
        elements,
        appState: { ...appState, exportBackground: true, exportWithDarkMode: false, viewBackgroundColor: '#ffffff' },
        files,
        exportPadding: 16,
      })
      onSave({ scene, preview: svg.outerHTML })
    } catch {
      toast.error(t('drawing.saveFailed'))
      setSaving(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
        <h2 className="text-sm font-medium">{t('drawing.title')}</h2>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button size="sm" disabled={!api || saving} onClick={save}>
            {saving && <Loader2 className="animate-spin" />}
            {t('drawing.save')}
          </Button>
        </div>
      </header>
      <div className="min-h-0 flex-1">
        <Excalidraw
          // Keys go to the editor, not to the field of the note below it.
          autoFocus
          excalidrawAPI={(next) => {
            setApi(next)
            setStartVersion(getSceneVersion(next.getSceneElements()))
          }}
          initialData={initial ? ({ ...initial, scrollToContent: true } as ExcalidrawInitialDataState) : null}
          theme={dark ? 'dark' : 'light'}
          langCode={language === 'ru' ? 'ru-RU' : 'en'}
          UIOptions={{
            canvasActions: { loadScene: false, export: false, saveToActiveFile: false, saveAsImage: false },
          }}
        />
      </div>

      <AlertDialog open={confirmingClose} onOpenChange={setConfirmingClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('drawing.discard')}</AlertDialogTitle>
            <AlertDialogDescription>{t('drawing.discardText')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('drawing.keepEditing')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onClose}>
              {t('drawing.discardAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
