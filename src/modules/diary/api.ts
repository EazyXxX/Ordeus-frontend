import { request } from '@/lib/api'
import type { Capture } from '@/components/zen/useCaptures'
import type { Color } from '@/lib/colors'
import type { DrawingPayload } from '@/components/drawing/drawing'
import { localDate } from '@/lib/dates'
import { prepareImage } from './images'

export type NoteRef = { id: string; title: string }

export type Note = {
  id: string
  title: string
  body: string
  folder: string
  tags: string[]
  links: NoteRef[]
  // Image ids, oldest first.
  images: string[]
  // Excalidraw schemes, oldest first.
  drawings: DrawingRef[]
  fromAi: boolean
  // Set on daily notes: the day the note describes.
  dailyDate: string | null
  createdAt: string
  updatedAt: string
}

export type NoteInput = Pick<Note, 'title' | 'body' | 'folder' | 'tags' | 'dailyDate'> & { linkIds: string[] }

// How a folder or tag looks next to its name: the emoji, or a color dot without one.
export type Mark = { color: Color; emoji: string }

export type Folder = Mark & { id: string; name: string; notes: number }
export type Tag = Mark & { id: string; name: string; notes: number }
export function colorsByName(items: { name: string; color: Color }[] = []) {
  return new Map(items.map(({ name, color }) => [name, color]))
}
export function emojisByName(items: (Mark & { name: string })[] = []) {
  return new Map(items.map(({ name, emoji }) => [name, emoji]))
}
export function marksByName(items: (Mark & { name: string })[] = []) {
  return new Map(items.map(({ name, color, emoji }) => [name, { color, emoji }]))
}

export type NoteFilter = { folder?: string; tag?: string; q?: string; daily?: string; from?: string; to?: string }

// Everything derived from notes shares this prefix, so it refreshes together.
export const LIBRARY_KEY = ['diary', 'library']
export const CAPTURES_KEY = ['diary', 'captures']

const BASE = '/api/diary'

function send<T = void>(path: string, method: string, body?: unknown, signal?: AbortSignal) {
  return request<T>(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })
}

export function fetchNotes(filter: NoteFilter) {
  const params = new URLSearchParams(Object.entries(filter).filter(([, value]) => value))
  return request<Note[]>(`${BASE}/notes?${params}`)
}

export const createNote = (input: NoteInput) => send<{ id: string }>('/notes', 'POST', input)
export const updateNote = (id: string, input: NoteInput) => send(`/notes/${id}`, 'PATCH', input)
export const deleteNote = (id: string) => send(`/notes/${id}`, 'DELETE')

// What the note dialog changed about the pictures; it is saved with the note.
export type ImageChanges = { added: File[]; removed: string[] }

export type DrawingRef = { id: string; updatedAt: string }

// The same for schemes, which can also be redrawn.
export type DrawingChanges = {
  added: DrawingPayload[]
  updated: { id: string; drawing: DrawingPayload }[]
  removed: string[]
}

export const drawingPreviewUrl = ({ id, updatedAt }: DrawingRef) =>
  `/api/diary/drawings/${id}/preview?v=${encodeURIComponent(updatedAt)}`

export const fetchDrawing = (id: string) => request<{ scene: DrawingPayload['scene'] }>(`${BASE}/drawings/${id}`)
export const createDrawing = (noteId: string, drawing: DrawingPayload) =>
  send<{ id: string }>(`/notes/${noteId}/drawings`, 'POST', drawing)
export const updateDrawing = (id: string, drawing: DrawingPayload) => send(`/drawings/${id}`, 'PUT', drawing)
export const deleteDrawing = (id: string) => send(`/drawings/${id}`, 'DELETE')

export function uploadImage(noteId: string, image: Blob) {
  const form = new FormData()
  form.append('file', image, 'image')
  return request<{ id: string }>(`${BASE}/notes/${noteId}/images`, { method: 'POST', body: form })
}

export const deleteImage = (id: string) => send(`/images/${id}`, 'DELETE')

export type NoteText = Pick<NoteInput, 'title' | 'body'>

export const proofreadNote = (text: NoteText, signal: AbortSignal) =>
  send<NoteText>('/proofread', 'POST', text, signal)

export const fetchFolders = () => request<Folder[]>(`${BASE}/folders`)
export const updateFolder = (id: string, changes: { name?: string; color?: Color; emoji?: string }) =>
  send(`/folders/${id}`, 'PATCH', changes)
export const deleteFolder = (id: string) => send(`/folders/${id}`, 'DELETE')

export const deleteTag = (id: string) => send(`/tags/${id}`, 'DELETE')
export const fetchTags = () => request<Tag[]>(`${BASE}/tags`)
export const updateTag = (id: string, changes: { color?: Color; emoji?: string }) =>
  send(`/tags/${id}`, 'PATCH', changes)

export type Summary = {
  id: string
  // The Monday the week starts on.
  week: string
  status: 'pending' | 'processing' | 'done' | 'failed'
  error: string
  headline: string
  text: string
  highlights: string[]
  themes: string[]
  focus: string
  noteCount: number
  updatedAt: string
}

export type Mood =
  | 'joy'
  | 'inspired'
  | 'grateful'
  | 'calm'
  | 'neutral'
  | 'obsessed'
  | 'swings'
  | 'apathy'
  | 'tired'
  | 'sad'
  | 'anxious'
  | 'angry'

export type Day = {
  date: string
  moods: Mood[]
  score: number | null
  summaryStatus: 'none' | 'pending' | 'processing' | 'done' | 'failed' | 'deleted'
  summary: string
  focus: string
  summarizedAt: string | null
}

export const DAYS_KEY = ['diary', 'days']

export const fetchDays = () => request<Day[]>(`${BASE}/days`)
export const updateDay = (date: string, mark: Pick<Day, 'moods' | 'score'>) => send(`/days/${date}`, 'PUT', mark)
export const requestDaySummary = (date: string, force: boolean) =>
  send(`/days/${date}/summary`, 'POST', { force })

export const deleteDaySummary = (date: string) => send(`/days/${date}/summary`, 'DELETE')

export const SUMMARIES_KEY = ['diary', 'summaries']

export const fetchSummaries = () => request<Summary[]>(`${BASE}/summaries`)
export const requestSummary = (week: string, force: boolean) => send('/summaries', 'POST', { week, force })
export const deleteSummary = (id: string) => send(`/summaries/${id}`, 'DELETE')

export const fetchCaptures = () => request<Capture[]>(`${BASE}/captures`)
// The author's date, so words like "yesterday" mean the day they were written.
// Pictures go as a form, shrunk first like the ones added to a note.
export async function createCapture(text: string, images: File[] = [], drawings: DrawingPayload[] = []) {
  const today = localDate(new Date())
  if (images.length === 0 && drawings.length === 0) return send('/captures', 'POST', { text, today })
  const form = new FormData()
  form.append('text', text)
  form.append('today', today)
  for (const image of images) form.append('file', await prepareImage(image), 'image')
  for (const drawing of drawings) form.append('drawing', JSON.stringify(drawing))
  return request(`${BASE}/captures`, { method: 'POST', body: form })
}
export const cancelCapture = (id: string) => send(`/captures/${id}/cancel`, 'POST')
export const retryCapture = (id: string) => send(`/captures/${id}/retry`, 'POST')
export const deleteCapture = (id: string) => send(`/captures/${id}`, 'DELETE')
export const keepCapture = (id: string) => send(`/captures/${id}/keep`, 'POST')
