import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useParams, useSearchParams } from 'react-router'

import { locale, t } from '@/i18n'
import { useCurrentUser } from '@/app/account/session'
import { ModeTabs } from '@/components/ModeTabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CaptureQueue } from '@/components/zen/CaptureQueue'
import { CaptureStatus } from '@/components/zen/CaptureStatus'
import { useCaptures } from '@/components/zen/useCaptures'
import * as api from './api'
import { BOARD_QUERY_KEY, fetchBoard, type CardInput, type Column } from './api'
import { isClosedColumn, isOverdue, PRIORITIES, PRIORITY_LABELS, type Priority } from './appearance'
import { filterColumns, findCard, isFiltering, type TaskFilter } from './board-state'
import { CardDialog } from './CardDialog'
import { CARD_SORTS, useTaskCategories, type CardSort } from './categories'
import { KanbanBoard } from './KanbanBoard'
import { TaskList } from './TaskList'
import { TaskReports } from './TaskReports'
import { TaskDaily } from './TaskDaily'
import { TasksZen } from './TasksZen'
import { Projects } from './Projects'
import { lastProject } from './project-selection'
import { CALENDAR_KEY } from '@/modules/calendar/api'

const DAILY_PATH = '/tasks/daily'
const LIST_PATH = '/tasks/list'
const ZEN_PATH = '/tasks/zen'
const REPORTS_PATH = '/tasks/reports'
const tagCollator = new Intl.Collator(locale)
const SORT_STORAGE_KEY = 'ordeus.tasks.sort'
const SORT_LABELS: Record<CardSort, string> = {
  manual: t('tasks.sortManual'),
  urgency: t('tasks.sortUrgency'),
  category: t('tasks.sortCategory'),
}

function loadSort(): CardSort {
  try {
    const stored = localStorage.getItem(SORT_STORAGE_KEY)
    return CARD_SORTS.find((sort) => sort === stored) ?? 'manual'
  } catch {
    return 'manual'
  }
}

function storeSort(sort: CardSort) {
  try {
    localStorage.setItem(SORT_STORAGE_KEY, sort)
  } catch {
    // The choice just lasts until the page is reloaded.
  }
}

const TABS = [
  { to: '/tasks', label: t('tasks.kanban') },
  { to: LIST_PATH, label: t('tasks.list') },
  { to: api.PROJECTS_PATH, label: t('tasks.projects') },
  { to: DAILY_PATH, label: t('tasks.daily') },
  { to: REPORTS_PATH, label: t('tasks.reports') },
  // Zen stays the last tab, as in the diary.
  { to: ZEN_PATH, label: t('tasks.zen') },
]

function Tasks({ columns, projectId }: { columns: Column[]; projectId?: string }) {
  const queryClient = useQueryClient()
  const { pathname } = useLocation()
  const [filter, setFilter] = useState<TaskFilter>({ query: '', priority: 'all', tag: '' })
  // ?card=<id> opens a card directly, for links from the calendar.
  const [searchParams, setSearchParams] = useSearchParams()
  const [openCardId, setOpenCardId] = useState(() => searchParams.get('card'))

  const { mutate: save, isError: saveFailed } = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    // Not returned: a failed save must report at once, not after refetch retries.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: api.DAILY_TASKS_KEY })
      void queryClient.invalidateQueries({ queryKey: CALENDAR_KEY })
    },
  })

  const captures = useCaptures({
    queryKey: api.CAPTURES_KEY,
    fetchCaptures: api.fetchCaptures,
    resultKey: BOARD_QUERY_KEY,
    doneMessage: t('tasks.addedToBoard'),
    failedMessage: t('tasks.createFailed'),
  })

  const showList = pathname === LIST_PATH
  const showZen = pathname === ZEN_PATH
  const showReports = pathname === REPORTS_PATH
  const filtering = isFiltering(filter)
  const visibleColumns = useMemo(() => filterColumns(columns, filter), [columns, filter])
  const [chosenSort, setChosenSort] = useState(loadSort)
  const { enabled: categoriesOn } = useTaskCategories(columns)
  // With categories turned off, there is nothing to sort by.
  const sort = chosenSort === 'category' && !categoriesOn ? 'manual' : chosenSort
  const categories = useTaskCategories(columns, sort)
  const { doneColumnId } = useCurrentUser()
  const effectiveDoneId = projectId ? undefined
    : columns.find((column) => column.id === doneColumnId)?.id ?? columns.at(-1)?.id
  const closedColumnIds = new Set(columns.filter((column) => isClosedColumn(column, effectiveDoneId)).map(({ id }) => id))
  const tags = useMemo(() => {
    const options = new Map<string, string>()
    for (const column of columns) {
      for (const card of column.cards) {
        for (const tag of card.tags ?? []) {
          const key = tag.toLowerCase()
          if (!options.has(key)) options.set(key, tag)
        }
      }
    }
    if (filter.tag && !options.has(filter.tag)) options.set(filter.tag, filter.tag)
    return [...options].sort(([, a], [, b]) => tagCollator.compare(a, b))
  }, [columns, filter.tag])
  const shownCards = visibleColumns.flatMap((column) => column.cards)
  const overdue = shownCards.filter((card) => isOverdue(card.dueDate, closedColumnIds.has(card.columnId))).length
  const openCard = openCardId ? findCard(columns, openCardId) : undefined

  function closeCard() {
    setOpenCardId(null)
    if (searchParams.has('card')) setSearchParams({}, { replace: true })
  }

  function saveCard(cardId: string, input: CardInput, fromColumn: string, toColumn: string) {
    save(() => api.updateCard(cardId, input, fromColumn === toColumn ? undefined : toColumn))
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {saveFailed && (
        <p role="alert" className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {t('tasks.saveFailed')}
        </p>
      )}

      {(captures.active > 0 || captures.failed.length > 0) && !showZen && !projectId && (
        <div className="shrink-0 border-b px-4 py-2">
          <CaptureStatus
            active={captures.active}
            queuePath={api.TASK_QUEUE_PATH}
            failed={captures.failed}
            activeLabel={t('tasks.creating')}
            failedLabel={t('tasks.createFailedShort')}
            queryKey={api.CAPTURES_KEY}
            onRetry={api.retryCapture}
            onDelete={api.deleteCapture}
          />
        </div>
      )}

      {!showZen && !showReports && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2">
          <Input
            type="search"
            aria-label={t('tasks.search')}
            placeholder={t('tasks.search')}
            className="h-8 w-full sm:w-56"
            value={filter.query}
            onChange={(event) => setFilter({ ...filter, query: event.target.value })}
          />
          <select
            aria-label={t('tasks.priorityFilter')}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
            value={filter.priority}
            onChange={(event) => setFilter({ ...filter, priority: event.target.value as Priority | 'all' })}
          >
            <option value="all">{t('tasks.allPriorities')}</option>
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
          <select
            aria-label={t('tasks.tagFilter')}
            className="h-8 max-w-full rounded-lg border border-input bg-transparent px-2 text-sm"
            value={filter.tag}
            onChange={(event) => setFilter({ ...filter, tag: event.target.value })}
          >
            <option value="">{t('tasks.allTags')}</option>
            {tags.map(([key, label]) => <option key={key} value={key}>#{label}</option>)}
          </select>
          <select
            aria-label={t('tasks.sort')}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
            value={sort}
            onChange={(event) => {
              const next = event.target.value as CardSort
              setChosenSort(next)
              storeSort(next)
            }}
          >
            {CARD_SORTS.filter((value) => value !== 'category' || categoriesOn).map((value) => (
              <option key={value} value={value}>
                {SORT_LABELS[value]}
              </option>
            ))}
          </select>
          <p className="ml-auto text-xs text-muted-foreground">
            {filtering && !showList ? t('tasks.filterNoDrag') : ''}
            {!filtering && !showList && sort !== 'manual' ? t('tasks.sortedDrag') : ''}
            {t('tasks.total', { count: shownCards.length })}
            {overdue > 0 && <span className="text-destructive">{t('tasks.overdue', { count: overdue })}</span>}
          </p>
        </div>
      )}

      {showZen ? (
        <TasksZen active={captures.active} />
      ) : showReports ? (
        <TaskReports columns={columns} />
      ) : showList ? (
        <TaskList
          key={sort}
          cardSort={sort}
          closedColumnIds={closedColumnIds}
          columns={categories.arrange(visibleColumns)}
          categories={categories.enabled}
          showsCategory={categories.shows}
          onAddCard={(columnId, title) => save(() => api.createCard(columnId, title))}
          onOpenCard={(card) => setOpenCardId(card.id)}
        />
      ) : (
        <KanbanBoard closedColumnIds={closedColumnIds} projectId={projectId} columns={columns} filter={filter} sort={sort} save={save} onOpenCard={(card) => setOpenCardId(card.id)} />
      )}

      {openCard && (
        <CardDialog
          key={openCard.id}
          card={openCard}
          projectId={projectId}
          columns={columns}
          onClose={closeCard}
          onSave={(input, columnId) => saveCard(openCard.id, input, openCard.columnId, columnId)}
          onDelete={() => {
            save(() => api.deleteCard(openCard.id))
            closeCard()
          }}
        />
      )}
    </div>
  )
}

export default function TasksPage() {
  const { state } = useLocation()
  const { id: userId } = useCurrentUser()
  const path = (useParams()['*'] ?? '').replace(/\/$/, '')
  const inProjects = path === 'projects' || path.startsWith('projects/')
  const projectId = inProjects ? path.split('/')[1] : undefined
  const tabProjectId = inProjects ? projectId : lastProject(userId)
  const tabs = TABS.map((tab) =>
    tab.to === api.PROJECTS_PATH && tabProjectId ? { ...tab, to: api.projectPath(tabProjectId) } : tab,
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ModeTabs label={t('tasks.view')} tabs={tabs} />
      {path === 'daily' ? <TaskDaily /> : path === 'queue' ? (
        <CaptureQueue
          back={state?.from === '/tasks' || state?.from === LIST_PATH || state?.from === REPORTS_PATH ? state.from : ZEN_PATH}
          emptyMessage={t('tasks.queueEmpty')}
          queryKey={api.CAPTURES_KEY}
          fetchCaptures={api.fetchCaptures}
          resultKey={BOARD_QUERY_KEY}
          doneMessage={t('tasks.addedToBoard')}
          failedMessage={t('tasks.createFailed')}
          onCancel={api.cancelCapture}
        />
      ) : inProjects ? (
        <Projects projectId={projectId} userId={userId}>
          {projectId && <TaskBoard key={projectId} projectId={projectId} />}
        </Projects>
      ) : <TaskBoard />}
    </div>
  )
}

function TaskBoard({ projectId }: { projectId?: string }) {
  const { data, isPending, refetch } = useQuery({
    queryKey: api.boardKey(projectId),
    queryFn: () => projectId ? api.fetchProjectBoard(projectId) : fetchBoard(),
  })

  // A failed background refresh keeps the last loaded tasks on screen.
  if (data) {
    return <Tasks columns={data.columns} projectId={projectId} />
  }
  if (isPending) {
    return <p className="p-6 text-sm text-muted-foreground">{t('tasks.loading')}</p>
  }
  return (
    <div className="flex flex-col items-start gap-3 p-6">
      <p className="text-sm text-muted-foreground">{t('tasks.loadFailed')}</p>
      <Button variant="outline" size="sm" onClick={() => refetch()}>
        {t('common.retry')}
      </Button>
    </div>
  )
}
