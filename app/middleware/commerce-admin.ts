/** The server API is the real security boundary; this guard only improves navigation UX. */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return
  try {
    await $fetch('/api/v1/admin/auth/session')
  } catch {
    return navigateTo(`/admin/login?redirect=${encodeURIComponent(to.fullPath)}`)
  }
})
