export const PUBLIC_APP_ORIGIN = "https://megvieparis.com"

function parseOrigin(value?: string) {
  if (!value) return null
  try {
    const url = new URL(value.trim())
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null
    return url
  } catch {
    return null
  }
}

function isLocal(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "")
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host.endsWith(".home") ||
    host.startsWith("[") ||
    /^(127\.|0\.|10\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
      host,
    )
  )
}

export function resolveStripeReturnOrigin(options: {
  siteUrl?: string
  appUrl?: string
  requestOrigin?: string
  liveMode: boolean
  production: boolean
  previewUrl?: string
}) {
  const configured = [parseOrigin(options.siteUrl), parseOrigin(options.appUrl)]
  const publicOrigin = configured.find(
    (url) => url?.protocol === "https:" && !isLocal(url.hostname),
  )?.origin
  // Real payments must never return to a donor's own phone or a private LAN.
  if (options.liveMode || options.production)
    return publicOrigin ?? PUBLIC_APP_ORIGIN
  const preview = parseOrigin(
    options.previewUrl ? `https://${options.previewUrl}` : undefined,
  )
  if (preview?.hostname.endsWith(".vercel.app")) return preview.origin
  const request = parseOrigin(options.requestOrigin)
  if (request && isLocal(request.hostname)) return request.origin
  return publicOrigin ?? configured.find(Boolean)?.origin ?? PUBLIC_APP_ORIGIN
}
