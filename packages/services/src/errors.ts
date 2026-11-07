export class AppError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function notFound(message = "Not found") {
  return new AppError(404, "not_found", message);
}

export function forbidden(message = "Forbidden") {
  return new AppError(403, "forbidden", message);
}

export function unauthorized(message = "Unauthorized") {
  return new AppError(401, "unauthorized", message);
}

export function badRequest(message = "Bad request") {
  return new AppError(400, "bad_request", message);
}

export function conflict(message = "Conflict") {
  return new AppError(409, "conflict", message);
}
