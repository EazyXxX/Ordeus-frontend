import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, CalendarDays, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { locale, t } from '@/i18n'
import { parseLocalDate } from '@/lib/dates'
import { DAILY_TASKS_KEY, fetchDailyTasks, projectPath, type DailyTask } from './api'
import { PRIORITY_LABELS } from './appearance'

const dateFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' })

function DailyRows({ tasks, completed = false }: { tasks: DailyTask[]; completed?: boolean }) {
  if (!tasks.length) {
    return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
      {t(completed ? 'tasks.dailyYesterdayEmpty' : 'tasks.dailyTodayEmpty')}
    </p>
  }

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {tasks.map((task) => (
        <li key={task.id}>
          <Link
            to={`${task.projectId ? projectPath(task.projectId) : '/tasks'}?${new URLSearchParams({ card: task.id })}`}
            className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            {completed && <CheckCircle2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-medium">{task.title}</span>
              <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                {task.projectTitle && <span>{task.projectTitle}</span>}
                <span>{task.columnTitle}</span>
                {!completed && task.priority !== 'none' && <span>{PRIORITY_LABELS[task.priority]}</span>}
              </span>
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function TaskDaily() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const daily = useQuery({
    queryKey: [...DAILY_TASKS_KEY, timeZone],
    queryFn: () => fetchDailyTasks(timeZone),
    refetchInterval: 60_000,
  })

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-3xl space-y-8">
        <section aria-labelledby="daily-today-heading" className="space-y-3">
          <div className="flex items-center gap-3">
            <CalendarDays className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div>
              <h1 id="daily-today-heading" className="text-2xl font-semibold">{t('tasks.dailyToday')}</h1>
              {daily.data && <p className="text-sm text-muted-foreground">{dateFormat.format(parseLocalDate(daily.data.date))}</p>}
            </div>
          </div>
          {daily.isPending && <p className="text-sm text-muted-foreground">{t('common.loading')}</p>}
          {daily.isError && !daily.data && (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              {t('tasks.loadFailed')}
              <Button variant="outline" size="sm" onClick={() => daily.refetch()}>{t('common.retry')}</Button>
            </div>
          )}
          {daily.data && <DailyRows tasks={daily.data.today} />}
        </section>

        {daily.data && (
          <section aria-labelledby="daily-yesterday-heading" className="space-y-3">
            <h2 id="daily-yesterday-heading" className="text-lg font-semibold">{t('tasks.dailyYesterday')}</h2>
            <DailyRows tasks={daily.data.yesterday} completed />
          </section>
        )}
      </div>
    </div>
  )
}
