export class ApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.status = status
    this.detail = detail
  }
}

export async function api<T>(path: string, token?: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${import.meta.env.VITE_API_URL || '/api'}${path}`, { ...options, headers })
  const body = await response.text()
  if (!response.ok) {
    let detail = `HTTP ${response.status}`
    try {
      const error: { detail?: unknown } = JSON.parse(body)
      if (typeof error?.detail === 'string') detail = error.detail
    } catch {
      // Upstream errors can be plain text.
    }
    throw new ApiError(response.status, detail)
  }
  return JSON.parse(body, (key, value: unknown, context?: { source?: string }) => {
    if (['amount', 'balance', 'price', 'price_paid'].includes(key) && typeof value === 'number' && !Number.isSafeInteger(value)) {
      return context?.source ?? value
    }
    return value
  }) as T
}

export function post<T>(path: string, token: string, body: object, options: Pick<RequestInit, 'keepalive'> = {}) {
  return api<T>(path, token, {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    ...options,
  })
}
