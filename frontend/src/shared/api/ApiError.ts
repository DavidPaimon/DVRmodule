export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: Record<string, unknown>

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  get retryAfter(): number | undefined {
    const v = this.details.retryAfter
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined
  }

  get isNetwork(): boolean {
    return this.code === 'network' || this.code === 'timeout'
  }
}
