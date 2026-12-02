const storageKey = (userId: string) => `ordeus.tasks.lastProject.${userId}`
const currentScreens = new Map<string, string | null>()

export function lastProject(userId: string): string | null {
  if (currentScreens.has(userId)) return currentScreens.get(userId) ?? null
  try {
    return localStorage.getItem(storageKey(userId))
  } catch {
    return null
  }
}

export function rememberProjectsScreen(userId: string, projectId: string | null) {
  currentScreens.set(userId, projectId)
  try {
    if (projectId) localStorage.setItem(storageKey(userId), projectId)
    else localStorage.removeItem(storageKey(userId))
  } catch {
    // The current screen is still remembered for this page load.
  }
}
