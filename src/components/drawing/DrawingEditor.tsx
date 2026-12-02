import { lazy, Suspense } from 'react'
import { Loader2 } from 'lucide-react'

import { t } from '@/i18n'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { DrawingCanvasProps } from './DrawingCanvas'

const DrawingCanvas = lazy(() => import('./DrawingCanvas'))

// A scheme editor over the whole screen. Escape belongs to Excalidraw, which
// uses it to drop a selection, so it never closes the editor.
export function DrawingEditor(props: DrawingCanvasProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        // Excalidraw takes the focus itself once it has loaded.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 rounded-none p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{t('drawing.title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('drawing.hint')}</DialogDescription>
        <Suspense
          fallback={
            <p className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {t('drawing.loading')}
            </p>
          }
        >
          <DrawingCanvas {...props} />
        </Suspense>
      </DialogContent>
    </Dialog>
  )
}
