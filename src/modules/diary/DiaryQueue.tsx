import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Loader2, X } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { toast } from 'sonner'

import { t } from '@/i18n'
import { Button } from '@/components/ui/button'
import { CANCELLED_CAPTURE, isActive, useCaptures, type Capture } from '@/components/zen/useCaptures'
import { CAPTURES_KEY, LIBRARY_KEY, cancelCapture, fetchCaptures } from './api'

function QueueEntry({ capture }: { capture: Capture }) {
  const queryClient = useQueryClient()
  const cancel = useMutation({
    mutationFn: () => cancelCapture(capture.id),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: CAPTURES_KEY })
      queryClient.setQueryData<Capture[]>(CAPTURES_KEY, (current) => current?.map((entry) =>
        entry.id === capture.id ? { ...entry, status: 'failed', error: CANCELLED_CAPTURE } : entry,
      ))
    },
    onError: () => toast.error(t('diary.queueCancelFailed')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CAPTURES_KEY }),
  })

  return (
    <li className="flex min-w-0 items-start gap-3 rounded-lg border bg-card p-3 sm:p-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {capture.status === 'processing' && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
          {t(capture.status === 'processing' ? 'diary.queueProcessing' : 'diary.queueWaiting')}
        </p>
        <p className="mt-2 line-clamp-5 text-sm wrap-anywhere whitespace-pre-wrap">
          {capture.text || t('zen.attachmentsOnly', { images: capture.images ?? 0, drawings: capture.drawings ?? 0 })}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title={t('diary.queueCancel')}
        aria-label={t('diary.queueCancel')}
        disabled={cancel.isPending}
        onClick={() => cancel.mutate()}
      >
        {cancel.isPending ? <Loader2 className="animate-spin" /> : <X />}
      </Button>
    </li>
  )
}

export function DiaryQueue({ backgroundPolling = false }: { backgroundPolling?: boolean }) {
  const { state } = useLocation()
  const back = state?.from === '/diary' ? '/diary' : '/diary/zen'
  const { captures, isPending, isError, refetch } = useCaptures({
    queryKey: CAPTURES_KEY,
    backgroundPolling,
    fetchCaptures,
    resultKey: LIBRARY_KEY,
    doneMessage: t('diary.noteSaved'),
    failedMessage: t('diary.organizeFailedShort'),
  })
  const active = captures.filter(isActive)

  return (
    <section className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        <header className="mb-4 flex items-center gap-3">
          <Button asChild size="icon" variant="ghost">
            <Link to={back} replace aria-label={t('diary.queueBack')}><ArrowLeft /></Link>
          </Button>
          <h1 className="text-xl font-semibold">{t('diary.queueTitle')}</h1>
        </header>
        {isPending && <p className="text-sm text-muted-foreground">{t('common.loading')}</p>}
        {isError && (
          <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {t('diary.queueLoadFailed')}
            <Button size="sm" variant="outline" onClick={() => refetch()}>{t('common.retry')}</Button>
          </div>
        )}
        {!isPending && !isError && active.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t('diary.queueEmpty')}</p>
        )}
        {active.length > 0 && (
          <ul className="space-y-2">{active.map((capture) => <QueueEntry key={capture.id} capture={capture} />)}</ul>
        )}
      </div>
    </section>
  )
}
