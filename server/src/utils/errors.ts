export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 500,
    code = 'INTERNAL_ERROR',
    details?: unknown
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string) {
    super(message, 503, 'CONFIGURATION_ERROR');
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Rate limit exceeded. Please wait a moment and try again.') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

export class ProviderError extends AppError {
  constructor(message: string, statusCode = 502, code = 'PROVIDER_ERROR', details?: unknown) {
    super(message, statusCode, code, details);
  }
}

export class ContextLengthError extends AppError {
  constructor(
    message = 'The request exceeded the model context or token-per-minute limit.',
    details?: unknown
  ) {
    super(message, 400, 'CONTEXT_LENGTH_EXCEEDED', details);
  }
}
