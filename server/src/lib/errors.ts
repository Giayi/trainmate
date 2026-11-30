export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function appError(statusCode: number, code: string, message: string, details?: unknown): AppError {
  return new AppError(statusCode, code, message, details)
}
