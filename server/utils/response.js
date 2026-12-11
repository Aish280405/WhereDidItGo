/**
 * Every API response uses one of two shapes:
 *   success: { success: true, data, meta? }
 *   error:   { success: false, error: { message, details? } }
 */
export function sendSuccess(res, data, { status = 200, meta } = {}) {
  const body = { success: true, data }
  if (meta) body.meta = meta
  return res.status(status).json(body)
}
