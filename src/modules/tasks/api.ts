import { request } from '@/lib/api'
import type { Capture } from '@/components/zen/useCaptures'
import type { Color } from '@/lib/colors'
import { localDate } from '@/lib/dates'
import type { Priority } from './appearance'

export type ChecklistItem = {
  title: string
  done: boolean
}

export type CardInput = {
  title: string
  description: string
  category: string
  tags: string[]
  color: Color
  priority: Priority
  dueDate: string | null
  checklist: ChecklistItem[]
}

export type Card = CardInput & {
  id: string
  columnId: string
  createdAt: string
  updatedAt: string
}

export type Column = {
  id: string
  title: string
  color: Color
  cards: Card[]
}

export type Project = { id: string; title: string }

export type Board = { columns: Column[] }

export type NamedCount = { name: string; count: number }

export type ReportStats = {
  completed: number
  previousCompleted: number
  created: number
  onTime: number
  late: number
  overdueOpen: number
  averageHours: number | null
  // Monday to Sunday.
  byDay: number[]
  byCategory: NamedCount[]
  byPriority: NamedCount[]
  tasks: { title: string; category: string; priority: Priority; completedAt: string; late: boolean }[]
}

export type Report = {
  week: string
  stats: ReportStats
  createdAt: string
}

export const BOARD_QUERY_KEY = ['kanban', 'board']
export const PROJECTS_KEY = ['kanban', 'projects']
export const boardKey = (projectId?: string) => projectId ? [...BOARD_QUERY_KEY, projectId] : BOARD_QUERY_KEY
export const PROJECTS_PATH = '/tasks/projects'
export const projectPath = (id: string) => `${PROJECTS_PATH}/${id}`
export const REPORTS_KEY = ['kanban', 'reports']
export const TASK_QUEUE_PATH = '/tasks/queue'
export const CAPTURES_KEY = ['kanban', 'captures']

const BASE = '/api/kanban'

function send<T = void>(path: string, method: string, body?: unknown) {
  return request<T>(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export const fetchBoard = () => request<Board>(`${BASE}/board`)
export const fetchProjectBoard = (id: string) => request<Board>(`${BASE}/board?${new URLSearchParams({ project: id })}`)
export const fetchProjects = () => request<Project[]>(`${BASE}/projects`)
export const createProject = (title: string) => send<Project>('/projects', 'POST', { title })
export const renameProject = (id: string, title: string) => send(`/projects/${id}`, 'PATCH', { title })

export const createColumn = (title: string, projectId?: string) => send('/columns', 'POST', { title, projectId })
export const updateColumn = (id: string, changes: { title?: string; color?: Color }) =>
  send(`/columns/${id}`, 'PATCH', changes)
export const deleteColumn = (id: string) => send(`/columns/${id}`, 'DELETE')
export const moveColumn = (id: string, index: number) => send(`/columns/${id}/move`, 'POST', { index })

export const fetchReports = () => request<Report[]>(`${BASE}/reports`)
export const createReport = (week: string, timeZone: string) => send<Report>('/reports', 'POST', { week, timeZone })
export const deleteReport = (week: string) => send(`/reports/${week}`, 'DELETE')

export const createCard = (columnId: string, title: string) => send('/cards', 'POST', { columnId, title })
export const updateCard = (id: string, input: CardInput, columnId?: string) => send(`/cards/${id}`, 'PATCH', { ...input, columnId })
export const deleteCard = (id: string) => send(`/cards/${id}`, 'DELETE')
export const moveCard = (id: string, columnId: string, index: number) =>
  send(`/cards/${id}/move`, 'POST', { columnId, index })

export const fetchCaptures = () => request<Capture[]>(`${BASE}/captures`)
// The author's date, so words like "tomorrow" mean the day they were written.
export const createCapture = (text: string) => send('/captures', 'POST', { text, today: localDate(new Date()) })
export const cancelCapture = (id: string) => send(`/captures/${id}/cancel`, 'POST')
export const retryCapture = (id: string) => send(`/captures/${id}/retry`, 'POST')
export const deleteCapture = (id: string) => send(`/captures/${id}`, 'DELETE')

export type DailyTask = {
  id: string
  title: string
  priority: Priority
  color: Color
  tags: string[]
  columnTitle: string
  projectId: string | null
  projectTitle: string | null
}

export type DailyTasks = { date: string; today: DailyTask[]; yesterday: DailyTask[] }

export const DAILY_TASKS_KEY = ['kanban', 'daily']
export const fetchDailyTasks = (timeZone: string) =>
  request<DailyTasks>(`${BASE}/daily?${new URLSearchParams({ timeZone })}`)
