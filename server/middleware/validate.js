import ApiError from '../utils/ApiError.js'

function formatIssues(issues) {
  return issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
}

/**
 * Validate req.body, req.query and req.params against Zod schemas.
 * Parsed values (with defaults and coercion applied) are stored on req.validated.
 * Express 5 makes req.query read-only, so handlers read from req.validated instead.
 */
export default function validate(schemas) {
  return (req, _res, next) => {
    req.validated = {}
    for (const key of ['params', 'query', 'body']) {
      if (!schemas[key]) continue
      const result = schemas[key].safeParse(req[key] ?? {})
      if (!result.success) {
        return next(ApiError.badRequest('Validation failed', formatIssues(result.error.issues)))
      }
      req.validated[key] = result.data
    }
    next()
  }
}
