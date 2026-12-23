export type Problem = { field: string; message: string }

export class ApiError extends Error {
  status: number
  problems: Problem[]

  constructor(status: number, problems: Problem[] = []) {
    super(problems[0]?.message ?? `The request failed (${status})`)
    this.status = status
    this.problems = problems
  }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ApiError(response.status, data?.errors)
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}
