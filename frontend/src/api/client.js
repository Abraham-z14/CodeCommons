export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...options,
  })

  if (response.status === 204) {
    return null
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed (${response.status}).`,
      response.status,
    )
  }

  if (data === null) {
    throw new ApiError('Invalid server response.', response.status)
  }

  return data
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = {}

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const { csrf_token } = await request('/auth/csrf', { signal })
    headers['X-CSRFToken'] = csrf_token
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  return request(path, {
    method,
    headers,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}
