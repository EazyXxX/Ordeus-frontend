import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Folder, FolderPlus, Pencil } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { t } from '@/i18n'
import { rememberProjectsScreen } from './project-selection'
import { createProject, fetchProjects, PROJECTS_KEY, PROJECTS_PATH, projectPath, renameProject } from './api'

export function Projects({ projectId, userId, children }: { projectId?: string; userId: string; children: ReactNode }) {
  const projects = useQuery({ queryKey: PROJECTS_KEY, queryFn: fetchProjects })
  const project = projects.data?.find(({ id }) => id === projectId)

  const openedProjectId = project?.id
  useEffect(() => {
    if (!projectId) rememberProjectsScreen(userId, null)
    else if (openedProjectId) rememberProjectsScreen(userId, openedProjectId)
  }, [userId, projectId, openedProjectId])

  if (!projects.data) {
    return (
      <div className="space-y-3 p-6 text-sm text-muted-foreground">
        <p>{t(projects.isPending ? 'tasks.loading' : 'tasks.loadFailed')}</p>
        {projects.isError && <Button variant="outline" onClick={() => projects.refetch()}>{t('common.retry')}</Button>}
      </div>
    )
  }

  if (projectId) {
    return (
      <>
        <header className="flex shrink-0 flex-wrap items-center gap-3 border-b px-4 py-3">
          <Button asChild variant="ghost" size="icon" aria-label={t('tasks.projects')}>
            <Link to={PROJECTS_PATH}><ArrowLeft /></Link>
          </Button>
          <h1 className="min-w-0 break-all text-lg font-semibold">
            {project?.title ?? t('tasks.projectMissing')}
          </h1>
          {project && <ProjectForm key={project.id} projectId={project.id} initialTitle={project.title} />}
        </header>
        {project && children}
      </>
    )
  }

  return (
    <section className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t('tasks.projects')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('tasks.projectsHint')}</p>
        </div>
        <ProjectForm />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {projects.data.map(({ id, title }) => (
          <Link
            key={id}
            to={projectPath(id)}
            className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4 text-card-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Folder className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 break-all font-medium">{title}</span>
          </Link>
        ))}
      </div>
      {!projects.data.length && <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">{t('tasks.projectsEmpty')}</p>}
    </section>
  )
}

function ProjectForm({ projectId, initialTitle = '' }: { projectId?: string; initialTitle?: string }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(initialTitle)
  const save = useMutation({
    mutationFn: async (name: string) => {
      if (projectId) {
        await renameProject(projectId, name)
        return projectId
      }
      return (await createProject(name)).id
    },
    onSuccess: async (id, name) => {
      queryClient.setQueryData(PROJECTS_KEY, (projects: {id: string; title: string}[] = []) =>
        [...projects.filter((project) => project.id !== id), { id, title: name }],
      )
      void queryClient.invalidateQueries({ queryKey: PROJECTS_KEY })
      setEditing(false)
      if (!projectId) navigate(projectPath(id))
    },
  })
  const label = t(projectId ? 'tasks.renameProject' : 'tasks.newProject')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (title.trim() && !save.isPending) save.mutate(title.trim())
  }

  if (!editing) return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        setTitle(initialTitle)
        save.reset()
        setEditing(true)
      }}
    >
      {projectId ? <Pencil /> : <FolderPlus />}
      {label}
    </Button>
  )

  return (
    <form onSubmit={submit} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <Input
        autoFocus
        required
        maxLength={200}
        aria-label={t('tasks.projectName')}
        placeholder={t('tasks.projectName')}
        className="min-w-32 flex-1"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <Button type="submit" size="sm" disabled={!title.trim() || save.isPending}>{t('common.done')}</Button>
      <Button type="button" size="sm" variant="ghost" disabled={save.isPending} onClick={() => setEditing(false)}>
        {t('common.cancel')}
      </Button>
      {save.isError && <p role="alert" className="w-full text-sm text-destructive">{t('tasks.saveFailed')}</p>}
    </form>
  )
}
