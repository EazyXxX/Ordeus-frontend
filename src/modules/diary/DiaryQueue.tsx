import { useLocation } from 'react-router'

import { t } from '@/i18n'
import { CaptureQueue } from '@/components/zen/CaptureQueue'
import { CAPTURES_KEY, LIBRARY_KEY, cancelCapture, fetchCaptures } from './api'

export function DiaryQueue({ backgroundPolling = false }: { backgroundPolling?: boolean }) {
  const { state } = useLocation()
  return (
    <CaptureQueue
      back={state?.from === '/diary' ? '/diary' : '/diary/zen'}
      emptyMessage={t('diary.queueEmpty')}
      queryKey={CAPTURES_KEY}
      backgroundPolling={backgroundPolling}
      fetchCaptures={fetchCaptures}
      resultKey={LIBRARY_KEY}
      doneMessage={t('diary.noteSaved')}
      failedMessage={t('diary.organizeFailedShort')}
      onCancel={cancelCapture}
    />
  )
}
