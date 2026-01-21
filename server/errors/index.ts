// server/errors/index.ts
// Error class hierarchy for consistent error handling
// Maps to ERROR_CODES registry in API Contract Section 3

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Array<{ field?: string; message: string }>;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    details?: Array<{ field?: string; message: string }>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

// 400 Bad Request
export class BadRequestError extends AppError {
  constructor(
    message: string = 'Bad request',
    code: string = 'VALIDATION_ERROR',
    details?: Array<{ field?: string; message: string }>
  ) {
    super(message, 400, code, details);
  }
}

// 401 Unauthorized
export class UnauthorizedError extends AppError {
  constructor(
    message: string = 'Unauthorized',
    code: string = 'UNAUTHORIZED'
  ) {
    super(message, 401, code);
  }
}

// 401 Invalid Credentials (specific for login)
export class InvalidCredentialsError extends AppError {
  constructor(message: string = 'Invalid email or password') {
    super(message, 401, 'INVALID_CREDENTIALS');
  }
}

// 403 Forbidden
export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
  }
}

// 404 Not Found
export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

// 409 Conflict
export class ConflictError extends AppError {
  constructor(
    message: string = 'Resource already exists',
    code: string = 'CONFLICT'
  ) {
    super(message, 409, code);
  }
}

// 409 Duplicate Email
export class DuplicateEmailError extends AppError {
  constructor() {
    super('Email already registered', 409, 'DUPLICATE_EMAIL');
  }
}

// 409 Duplicate Project Name
export class DuplicateProjectNameError extends AppError {
  constructor() {
    super('Project name already exists in this organization', 409, 'DUPLICATE_PROJECT_NAME');
  }
}

// 410 Gone (expired tokens)
export class ExpiredError extends AppError {
  constructor(
    message: string = 'Token expired',
    code: string = 'TOKEN_EXPIRED'
  ) {
    super(message, 410, code);
  }
}

// 410 Invitation Expired
export class InvitationExpiredError extends AppError {
  constructor() {
    super('Invitation has expired', 410, 'INVITATION_EXPIRED');
  }
}

// 410 Invitation Used
export class InvitationUsedError extends AppError {
  constructor() {
    super('Invitation has already been used', 410, 'INVITATION_USED');
  }
}

// 410 Reset Token Expired
export class ResetTokenExpiredError extends AppError {
  constructor() {
    super('Password reset link has expired', 410, 'RESET_TOKEN_EXPIRED');
  }
}

// 422 Unprocessable Entity
export class UnprocessableEntityError extends AppError {
  constructor(
    message: string = 'Unprocessable entity',
    details?: Array<{ field?: string; message: string }>
  ) {
    super(message, 422, 'UNPROCESSABLE_ENTITY', details);
  }
}

// 429 Rate Limited
export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests, please try again later') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

// 500 Internal Error
export class InternalError extends AppError {
  constructor(message: string = 'Internal server error') {
    super(message, 500, 'INTERNAL_ERROR');
  }
}
