import { useEffect, useState } from 'react'
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { ArrowLeft, Loader2, X } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { t } from '@/i18n'
import { Button } from '@/components/ui/button'
import { CANCELLED_CAPTURE, isActive, useCaptures, type Capture, type CapturesOptions } from './useCaptures'

function ProcessingTime({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [])

  const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1_000))
  const duration = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return <span className="tabular-nums">{t('zen.queueElapsed', { time: duration })}</span>
}

function QueueEntry({ capture, position, queryKey, onCancel }: {
  capture: Capture
  position?: number
  queryKey: QueryKey
  onCancel: (id: string) => Promise<unknown>
}) {
  const queryClient = useQueryClient()
  const cancel = useMutation({
    mutationFn: () => onCancel(capture.id),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData<Capture[]>(queryKey, (current) => current?.map((entry) =>
        entry.id === capture.id ? { ...entry, status: 'failed', error: CANCELLED_CAPTURE } : entry,
      ))
    },
    onError: () => toast.error(t('zen.queueCancelFailed')),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })

  return (
    <li className="flex min-w-0 items-start gap-3 rounded-lg border bg-card p-3 sm:p-4">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
          {capture.status === 'processing' && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
          {position === undefined ? t('zen.queueProcessing') : t('zen.queuePosition', { position })}
          {capture.status === 'processing' && capture.startedAt && <ProcessingTime startedAt={capture.startedAt} />}
        </p>
        <p className="mt-2 line-clamp-5 text-sm wrap-anywhere whitespace-pre-wrap">
          {capture.text || t('zen.attachmentsOnly', { images: capture.images ?? 0, drawings: capture.drawings ?? 0 })}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title={t('zen.queueCancel')}
        aria-label={t('zen.queueCancel')}
        disabled={cancel.isPending}
        onClick={() => cancel.mutate()}
      >
        {cancel.isPending ? <Loader2 className="animate-spin" /> : <X />}
      </Button>
    </li>
  )
}

type CaptureQueueProps = CapturesOptions & {
  back: string
  emptyMessage: string
  onCancel: (id: string) => Promise<unknown>
}

export function CaptureQueue({ back, emptyMessage, onCancel, ...options }: CaptureQueueProps) {
  const { captures, isPending, isError, refetch } = useCaptures(options)
  const active = captures.filter(isActive)
  const processing = active.filter((capture) => capture.status === 'processing')
  const waiting = active.filter((capture) => capture.status === 'pending')

  return (
    <section className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        <header className="mb-4 flex items-center gap-3">
          <Button asChild size="icon" variant="ghost">
            <Link to={back} replace aria-label={t('zen.queueBack')}><ArrowLeft /></Link>
          </Button>
          <h1 className="text-xl font-semibold">{t('zen.queueTitle')}</h1>
        </header>
        {isPending && <p className="text-sm text-muted-foreground">{t('common.loading')}</p>}
        {isError && (
          <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {t('zen.queueLoadFailed')}
            <Button size="sm" variant="outline" onClick={() => refetch()}>{t('common.retry')}</Button>
          </div>
        )}
        {!isPending && !isError && active.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{emptyMessage}</p>
        )}
        {active.length > 0 && (
          <ul className="space-y-2">
            {processing.map((capture) => (
              <QueueEntry key={capture.id} capture={capture} queryKey={options.queryKey} onCancel={onCancel} />
            ))}
            {waiting.map((capture, index) => (
              <QueueEntry key={capture.id} capture={capture} position={index + 1} queryKey={options.queryKey} onCancel={onCancel} />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
