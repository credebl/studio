import {
  BINDING_ERROR_MESSAGES,
  type BindingErrorCode,
} from '@/lib/holderBinding'

export const asBindingErrorCode = (
  value: unknown,
): BindingErrorCode | undefined => {
  if (typeof value !== 'string' || !(value in BINDING_ERROR_MESSAGES)) {
    return undefined
  }
  return value as BindingErrorCode
}

/**
 * Finds an allow-listed binding error code in an error response. The
 * agent-controller reports `errorCode`; the gateway's request validation
 * (platform v2.3.1 and later) returns a 400 whose `message` is a string or a
 * list of strings that each end with the code. Only allow-listed codes are
 * returned, so no other part of the body is ever shown.
 */
export const bindingErrorCodeFromBody = (
  body: unknown,
): BindingErrorCode | undefined => {
  if (!body || typeof body !== 'object') {
    return undefined
  }
  const { errorCode, message } = body as {
    errorCode?: unknown
    message?: unknown
  }

  const direct = asBindingErrorCode(errorCode)
  if (direct) {
    return direct
  }

  const messages = Array.isArray(message) ? message : [message]
  for (const entry of messages) {
    if (typeof entry === 'string') {
      const found = asBindingErrorCode(entry.trim().split(/\s+/).pop())
      if (found) {
        return found
      }
    }
  }
  return undefined
}
