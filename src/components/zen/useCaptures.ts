import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'

export type Capture = {
  id: string
  text: string
  status: 'pending' | 'processing' | 'failed'
  error: string
  createdAt: string
  startedAt?: string | null
  // Pictures sent with the capture. Only the diary takes them.
  images?: number
  drawings?: number
}

const POLL_INTERVAL_MS = 2_000
const EMPTY_CAPTURES: Capture[] = []

export const CANCELLED_CAPTURE = 'cancelled'

export const isActive = (capture: Capture) => capture.status !== 'failed'

export type CapturesOptions = {
  queryKey: QueryKey
  fetchCaptures: () => Promise<Capture[]>
  // What to refresh once the model finishes a capture.
  resultKey: QueryKey
  doneMessage: string
  failedMessage: string
  backgroundPolling?: boolean
}

// Polls while the model is working.
export function useCaptures({ queryKey, fetchCaptures, resultKey, doneMessage, failedMessage, backgroundPolling = false }: CapturesOptions) {
  const queryClient = useQueryClient()
  const { data: captures = EMPTY_CAPTURES, isPending, isError, refetch } = useQuery({
    queryKey,
    queryFn: fetchCaptures,
    enabled: !backgroundPolling,
    refetchInterval: (query) => (query.state.data?.some(isActive) ? POLL_INTERVAL_MS : false),
  })

  const active = captures.filter(isActive).length
  const failed = captures.filter((capture) => capture.status === 'failed')
  const previous = useRef(captures)
  const messages = useRef({ resultKey, doneMessage, failedMessage })

  useEffect(() => {
    if (backgroundPolling) return
    const current = new Map(captures.map((capture) => [capture.id, capture]))
    const wasActive = previous.current.filter(isActive)
    const completed = wasActive.some((capture) => !current.has(capture.id))
    const newlyFailed = wasActive.some(({ id }) => {
      const capture = current.get(id)
      return capture?.status === 'failed' && capture.error !== CANCELLED_CAPTURE
    })
    if (newlyFailed) toast.error(messages.current.failedMessage)
    if (completed) {
      toast.success(messages.current.doneMessage)
      void queryClient.invalidateQueries({ queryKey: messages.current.resultKey })
    }
    previous.current = captures
  }, [backgroundPolling, captures, queryClient])

  return { active, failed, captures, isPending, isError, refetch }
}
