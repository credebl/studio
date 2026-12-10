type SecurityHeaders = {
  'X-Frame-Options': 'DENY' | 'SAMEORIGIN' | string
  'X-Content-Type-Options': 'nosniff' | string
  ServerTokens: 'Prod' | 'Major' | 'Minor' | 'Minimal' | 'OS' | 'Full' | string
  server_tokens: 'off' | 'on' | string
  server: string
  Server: string
  'Strict-Transport-Security': string
  'X-XSS-Protection': string
  'Content-Type'?: string
  Authorization?: string
  Referer?: string
  'Cache-Control'?: string
  Pragma?: string
}
export interface HeaderConfig {
  headers: SecurityHeaders
  withCredentials?: boolean
}

const commonHeaders: SecurityHeaders = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  ServerTokens: 'Prod',
  server_tokens: 'off',
  server: 'SSI',
  Server: 'SSI',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-XSS-Protection': '1; mode=block',
}

export const getHeaderConfigs = (): HeaderConfig => ({
  headers: {
    ...commonHeaders,
    'Content-Type': 'application/json',
  },
  withCredentials: true,
})
export const getHeaderConfigsForFormData = (): HeaderConfig => ({
  headers: {
    ...commonHeaders,
    'Content-Type': 'multipart/form-data',
  },
})
