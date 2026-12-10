import type {
  ServiceState,
  ServiceStatusCheck,
  ServiceStatusReport,
  UncheckableService,
} from '@/features/admin/types'
import { loadSessionTokens, platformFetch } from './platform'
import { apiRoutes } from '@/config/apiRoutes'
import { getBaseUrl } from '@/config/publicConfig'

/**
 * Service status for the admin console, built on the server.
 *
 * Platform v2.3.1 and later answer `GET /platform/health` (platform admin
 * only) with each service's NATS ping and readiness probe. Against an older
 * platform that endpoint is missing, so each check falls back to calling a
 * read-only gateway endpoint the service answers and inferring the state from
 * the reply. That fallback is reachability only, not a health report, and the
 * page says so.
 */

const CHECK_TIMEOUT_MS = 5000
// The gateway probes every service for up to 3 seconds in parallel.
const HEALTH_TIMEOUT_MS = 8000
const NO_EXCLUDED_ORG_ID = '00000000-0000-4000-8000-000000000000'

interface CheckDefinition {
  id: string
  name: string
  covers: string
  probe: string
  /** Calls the endpoint and returns its HTTP status, or null with no answer. */
  call: () => Promise<number | null>
}

const authenticatedStatus = async (path: string): Promise<number | null> => {
  const response = await platformFetch(path, {
    signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
  })

  return response ? response.status : null
}

const gatewayRootStatus = async (): Promise<number | null> => {
  const baseUrl = getBaseUrl()
  if (!baseUrl) {
    return null
  }

  const response = await fetch(`${baseUrl}/`, {
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
  })

  return response.status
}

export const checkDefinitions: CheckDefinition[] = [
  {
    id: 'api-gateway',
    name: 'API gateway',
    covers: 'The public HTTP entry point of the platform.',
    probe: 'GET /',
    call: gatewayRootStatus,
  },
  {
    id: 'user-service',
    name: 'User service',
    covers: 'Users, sessions and platform settings.',
    probe: `GET ${apiRoutes.platformAdmin.platformSettings}`,
    call: () => authenticatedStatus(apiRoutes.platformAdmin.platformSettings),
  },
  {
    id: 'organization-service',
    name: 'Organization service',
    covers: 'Organizations and their members.',
    probe: 'GET /orgs/:orgId/get-all-platform-organisations',
    call: () =>
      authenticatedStatus(
        `${apiRoutes.platformAdmin.organisations}/${NO_EXCLUDED_ORG_ID}/get-all-platform-organisations?pageNumber=1&pageSize=1`,
      ),
  },
  {
    id: 'agent-service',
    name: 'Agent service',
    covers: 'Agent provisioning and ledger configuration.',
    probe: `GET ${apiRoutes.platformAdmin.agentLedgerConfig}`,
    call: () => authenticatedStatus(apiRoutes.platformAdmin.agentLedgerConfig),
  },
  {
    id: 'platform-service',
    name: 'Platform service',
    covers: 'Ledgers, schemas and ecosystem settings.',
    probe: `GET ${apiRoutes.platformAdmin.ledgers}`,
    call: () => authenticatedStatus(apiRoutes.platformAdmin.ledgers),
  },
]

/**
 * Services and infrastructure that cannot be checked from here. They are
 * listed so nobody reads their absence as "healthy".
 */
export const uncheckableServices: UncheckableService[] = [
  {
    name: 'Agent controllers',
    reason:
      'The agents themselves are only checked by an organization-level health call.',
  },
  {
    name: 'Issuance, verification and connections',
    reason: 'Their endpoints need an organization role.',
  },
  {
    name: 'OID4VC issuance and verification',
    reason: 'Their endpoints need an organization role.',
  },
  {
    name: 'X.509 and cloud wallet',
    reason: 'No read-only endpoint is open to the platform admin.',
  },
  {
    name: 'Notification, webhook and utility services',
    reason: 'They expose no read-only endpoint through the gateway.',
  },
  {
    name: 'NATS, database, Keycloak and storage',
    reason: 'Not reachable from Studio and not exposed by the platform.',
  },
]

/**
 * What the platform's own health report leaves out. Services are covered by
 * the report, so only what sits outside it is listed.
 */
export const healthReportGaps: UncheckableService[] = [
  {
    name: 'Agent controllers',
    reason:
      'The agents themselves are only checked by an organization-level health call.',
  },
  {
    name: 'NATS server, database, Redis, Keycloak and storage',
    reason:
      'Only the dependency checks each service reports are shown; the servers are not probed directly.',
  },
]

/**
 * A 5xx or no answer means the gateway could not get a reply from the service.
 * 401 and 403 mean the call was refused before reaching it, so nothing can be
 * said. Anything else, including a 404 for an empty list, is an answer.
 */
export const stateFromStatus = (status: number | null): ServiceState => {
  if (status === null || status >= 500) {
    return 'unavailable'
  }

  if (status === 401 || status === 403) {
    return 'unknown'
  }

  return 'operational'
}

const describe = (status: number | null, state: ServiceState): string => {
  if (status === null) {
    return 'No answer from the gateway.'
  }

  if (state === 'operational') {
    return `Answered with HTTP ${status}.`
  }

  if (state === 'unknown') {
    return `Refused with HTTP ${status} before reaching the service.`
  }

  return `Failed with HTTP ${status}. The service may be down, or it errored.`
}

const runCheck = async (
  definition: CheckDefinition,
): Promise<ServiceStatusCheck> => {
  const base = {
    id: definition.id,
    name: definition.name,
    covers: definition.covers,
    probe: definition.probe,
  }
  const started = Date.now()

  try {
    const status = await definition.call()
    const state = stateFromStatus(status)

    return {
      ...base,
      state,
      latencyMs: Date.now() - started,
      detail: describe(status, state),
    }
  } catch {
    return {
      ...base,
      state: 'unavailable',
      latencyMs: Date.now() - started,
      detail: 'No answer within 5 seconds, or the request failed.',
    }
  }
}

const SERVICE_LABELS: Record<string, { name: string; covers: string }> = {
  'agent-provisioning': {
    name: 'Agent provisioning',
    covers: 'Starts and configures agents.',
  },
  'agent-service': {
    name: 'Agent service',
    covers: 'Agent operations and ledger configuration.',
  },
  'cloud-wallet': {
    name: 'Cloud wallet service',
    covers: 'Holder cloud wallets and the shared base wallet.',
  },
  connection: { name: 'Connection service', covers: 'Connections.' },
  ecosystem: { name: 'Ecosystem service', covers: 'Ecosystems.' },
  'geo-location': {
    name: 'Geo-location service',
    covers: 'Countries and regions.',
  },
  issuance: { name: 'Issuance service', covers: 'Credential issuance.' },
  ledger: { name: 'Ledger service', covers: 'Ledgers and networks.' },
  notification: { name: 'Notification service', covers: 'Notifications.' },
  'oid4vc-issuance': {
    name: 'OID4VC issuance service',
    covers: 'OID4VC issuers, templates and offers.',
  },
  'oid4vc-verification': {
    name: 'OID4VC verification service',
    covers: 'OID4VC verification requests.',
  },
  organization: {
    name: 'Organization service',
    covers: 'Organizations and their members.',
  },
  user: {
    name: 'User service',
    covers: 'Users, sessions and platform settings.',
  },
  utilitites: { name: 'Utility service', covers: 'Shared utilities.' },
  verification: { name: 'Verification service', covers: 'Proof requests.' },
  webhook: { name: 'Webhook service', covers: 'Webhook delivery.' },
  'x509-service': { name: 'X.509 service', covers: 'X.509 certificates.' },
}

type JsonRecord = Record<string, unknown>

const asRecord = (value: unknown): JsonRecord | undefined => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as JsonRecord
  }
  return undefined
}

const asNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }
  return undefined
}

const asString = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    return value
  }
  return undefined
}

const titleCase = (id: string): string =>
  id.replace(/[-_]/g, ' ').replace(/^./, (char) => char.toUpperCase())

/**
 * Down on NATS means the service is not handling messages. NATS up with a
 * failing readiness probe means it is running but a dependency is not ready.
 * A service with no probe address configured is judged on NATS alone.
 */
export const stateFromHealth = (
  natsStatus: string | undefined,
  httpStatus: string | undefined,
): ServiceState => {
  if (natsStatus === 'up') {
    return httpStatus === 'down' ? 'degraded' : 'operational'
  }

  return natsStatus === 'down' ? 'unavailable' : 'unknown'
}

const describeHealth = (
  state: ServiceState,
  natsError: string | undefined,
  httpStatus: string | undefined,
  httpError: string | undefined,
): string => {
  if (state === 'operational') {
    return httpStatus === 'not_configured'
      ? 'Answered the NATS ping. No readiness probe is configured.'
      : 'Answered the NATS ping and passed its readiness probe.'
  }

  if (state === 'degraded') {
    return `Answered the NATS ping, but its readiness probe failed${
      httpError ? ` (${httpError})` : ''
    }.`
  }

  if (state === 'unavailable') {
    if (natsError && /no subscribers/i.test(natsError)) {
      return 'No running instance answered the NATS ping: nothing is subscribed to this service.'
    }
    return `No answer to the NATS ping${natsError ? ` (${natsError})` : ''}.`
  }

  return 'The platform did not report a status for this service.'
}

const parseServiceHealth = (id: string, raw: unknown): ServiceStatusCheck => {
  const entry = asRecord(raw)
  const http = asRecord(entry?.http)
  const nats = asRecord(entry?.nats)
  const natsStatus = asString(nats?.status)
  const httpStatus = asString(http?.status)
  const state = stateFromHealth(natsStatus, httpStatus)
  const label = SERVICE_LABELS[id]
  const checks = asRecord(http?.checks)

  return {
    id,
    name: label?.name ?? titleCase(id),
    covers: label?.covers ?? '',
    probe: `NATS ping and /health/ready (${httpStatus ?? 'unknown'})`,
    state,
    latencyMs: asNumber(nats?.latencyMs) ?? asNumber(http?.latencyMs),
    detail: describeHealth(
      state,
      asString(nats?.error),
      httpStatus,
      asString(http?.error),
    ),
    uptimeSeconds: asNumber(nats?.uptimeSeconds),
    dependencies: checks
      ? Object.entries(checks).map(([name, status]) => ({
          name,
          status: String(status),
        }))
      : undefined,
  }
}

/**
 * Returns null when the platform has no health endpoint (a 404 on an older
 * platform), refuses the call, errors, or returns something unexpected, so the
 * caller can fall back to the reachability checks.
 */
export const getPlatformHealthReport =
  async (): Promise<ServiceStatusReport | null> => {
    const response = await platformFetch(
      apiRoutes.platformAdmin.platformHealth,
      {
        signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      },
    ).catch(() => null)

    if (!response?.ok) {
      return null
    }

    try {
      const body = asRecord(await response.json())
      const data = asRecord(body?.data)
      const services = asRecord(data?.services)
      if (!services) {
        return null
      }

      const overall = asString(data?.status)

      return {
        checkedAt: asString(data?.generatedAt) ?? new Date().toISOString(),
        source: 'platform-health',
        overall:
          overall === 'ok' || overall === 'degraded' || overall === 'down'
            ? overall
            : undefined,
        checks: Object.entries(services).map(([id, raw]) =>
          parseServiceHealth(id, raw),
        ),
      }
    } catch {
      return null
    }
  }

export const getServiceStatusReport =
  async (): Promise<ServiceStatusReport> => {
    // Exchange the session once up front so the first check does not pay for it.
    await loadSessionTokens().catch(() => null)

    const health = await getPlatformHealthReport()
    if (health) {
      return health
    }

    const checks = await Promise.all(checkDefinitions.map(runCheck))

    return { checkedAt: new Date().toISOString(), source: 'inferred', checks }
  }
