// Shared by the server and read-only preflight. Configuration is not proof of delivery.
export function isAccountMailConfigured(env: Record<string, string | undefined>) {
  const key = env.DROPZONE_RESEND_API_KEY || ''
  const sender = env.DROPZONE_MAIL_FROM || ''
  const origin = env.DROPZONE_ACCOUNT_ORIGIN || ''
  if (!key || !sender || !origin || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) return false
  try {
    const u = new URL(origin)
    return u.origin === origin && !u.username && !u.password &&
      (u.protocol === 'https:' ||
        (env.NODE_ENV === 'development' && u.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)))
  } catch { return false }
}
