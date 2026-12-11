/** An error that is safe to show to the client, with an HTTP status code. */
export default class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.details = details
  }

  static badRequest(message = 'Bad request', details) {
    return new ApiError(400, message, details)
  }
  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message)
  }
  static forbidden(message = 'You do not have access to this resource') {
    return new ApiError(403, message)
  }
  static notFound(message = 'Not found') {
    return new ApiError(404, message)
  }
  static conflict(message = 'Conflict') {
    return new ApiError(409, message)
  }
}
