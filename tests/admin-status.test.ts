import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  checkDefinitions,
  getServiceStatusReport,
  stateFromHealth,
  stateFromStatus,
  uncheckableServices,
} from '@/lib/server/admin-status'
import { adminNavGroups } from '@/components/layout/admin-nav'
import { jsonResponse } from './helpers'

const platformFetch = vi.hoisted(() => vi.fn())
const loadSessionTokens = vi.hoisted(() => vi.fn())

vi.mock('@/lib/server/platform', () => ({ platformFetch, loadSessionTokens }))

const fetchMock = platformFetch as Mock<
  (path: string) => Promise<Response | null>
>
const rootFetch = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  loadSessionTokens.mockReset()
  loadSessionTokens.mockResolvedValue({ token: 't', refreshToken: 'r' })
  rootFetch.mockReset()
  vi.stubGlobal('fetch', rootFetch)
  vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'http://gateway.test')
})

describe('stateFromStatus', () => {
  it('treats an answer, including 404 and 302, as operational', () => {
    for (const status of [200, 204, 302, 400, 404]) {
      expect(stateFromStatus(status)).toBe('operational')
    }
  })

  it('treats 5xx and no answer as unavailable', () => {
    for (const status of [500, 502, 503, 504, null]) {
      expect(stateFromStatus(status)).toBe('unavailable')
    }
  })

  it('cannot tell when the call was refused before reaching the service', () => {
    expect(stateFromStatus(401)).toBe('unknown')
    expect(stateFromStatus(403)).toBe('unknown')
  })
})

describe('getServiceStatusReport', () => {
  it('checks every defined service and reports each separately', async () => {
    rootFetch.mockResolvedValue(new Response(null, { status: 302 }))
    fetchMock.mockImplementation(async (path: string) => {
      if (path.includes('platform-settings')) {
        return jsonResponse({}, 200)
      }
      if (path.includes('get-all-platform-organisations')) {
        return jsonResponse({}, 200)
      }
      if (path.includes('ledgerConfig')) {
        return jsonResponse({}, 200)
      }
      return jsonResponse({}, 500)
    })

    const report = await getServiceStatusReport()

    expect(report.checks.map((check) => check.id)).toEqual(
      checkDefinitions.map((definition) => definition.id),
    )
    const byId = Object.fromEntries(
      report.checks.map((check) => [check.id, check.state]),
    )
    expect(byId).toEqual({
      'api-gateway': 'operational',
      'user-service': 'operational',
      'organization-service': 'operational',
      'agent-service': 'operational',
      'platform-service': 'unavailable',
    })
    expect(Number.isNaN(Date.parse(report.checkedAt))).toBe(false)
    report.checks.forEach((check) => {
      expect(check.latencyMs).toBeGreaterThanOrEqual(0)
      expect(check.detail.length).toBeGreaterThan(0)
    })
  })

  it('does not follow the gateway redirect and calls the root path', async () => {
    rootFetch.mockResolvedValue(new Response(null, { status: 200 }))
    fetchMock.mockResolvedValue(jsonResponse({}, 200))

    await getServiceStatusReport()

    expect(rootFetch).toHaveBeenCalledWith(
      'http://gateway.test/',
      expect.objectContaining({ redirect: 'manual', cache: 'no-store' }),
    )
  })

  it('marks a service unavailable when the call throws or times out', async () => {
    rootFetch.mockRejectedValue(new Error('refused'))
    fetchMock.mockRejectedValue(new DOMException('timeout', 'TimeoutError'))

    const report = await getServiceStatusReport()

    expect(report.checks.every((check) => check.state === 'unavailable')).toBe(
      true,
    )
  })

  it('marks a service unavailable when there is no answer at all', async () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', '')
    fetchMock.mockResolvedValue(null)

    const report = await getServiceStatusReport()

    expect(report.checks.every((check) => check.state === 'unavailable')).toBe(
      true,
    )
    expect(report.checks[0].detail).toContain('No answer')
  })

  it('reports a refused call as unknown, not as down', async () => {
    rootFetch.mockResolvedValue(new Response(null, { status: 200 }))
    fetchMock.mockResolvedValue(jsonResponse({}, 403))

    const report = await getServiceStatusReport()

    expect(report.checks.find((c) => c.id === 'user-service')?.state).toBe(
      'unknown',
    )
  })

  it('still runs when the session exchange fails', async () => {
    loadSessionTokens.mockRejectedValue(new Error('no session'))
    rootFetch.mockResolvedValue(new Response(null, { status: 200 }))
    fetchMock.mockResolvedValue(jsonResponse({}, 200))

    const report = await getServiceStatusReport()
    expect(report.checks).toHaveLength(checkDefinitions.length)
  })

  it('passes a timeout signal to every authenticated call', async () => {
    rootFetch.mockResolvedValue(new Response(null, { status: 200 }))
    fetchMock.mockResolvedValue(jsonResponse({}, 200))

    await getServiceStatusReport()

    const calls = platformFetch.mock.calls as [string, RequestInit][]
    expect(calls.length).toBeGreaterThan(0)
    calls.forEach(([, init]) => expect(init?.signal).toBeDefined())
  })
})

describe('uncheckable services and navigation', () => {
  it('lists what cannot be checked, each with a reason', () => {
    expect(uncheckableServices.length).toBeGreaterThan(0)
    uncheckableServices.forEach((service) => {
      expect(service.name).not.toBe('')
      expect(service.reason).not.toBe('')
    })
  })

  it('shows the status page under Platform', () => {
    const platform = adminNavGroups.find((group) => group.label === 'Platform')
    expect(platform?.items.map((item) => item.url)).toContain('/admin/status')
  })
})

const healthBody = {
  statusCode: 200,
  message: 'Platform health fetched successfully',
  data: {
    status: 'degraded',
    generatedAt: '2026-12-03T10:00:00.000Z',
    services: {
      user: {
        http: {
          status: 'up',
          latencyMs: 12,
          checks: { nats: 'up', database: 'up', redis: 'up' },
        },
        nats: {
          status: 'up',
          latencyMs: 4,
          instanceId: 'a',
          uptimeSeconds: 7200,
        },
      },
      organization: {
        http: {
          status: 'down',
          error: 'HTTP 503',
          checks: { database: 'down' },
        },
        nats: { status: 'up', latencyMs: 6 },
      },
      issuance: {
        http: { status: 'not_configured' },
        nats: { status: 'up', latencyMs: 3 },
      },
      webhook: {
        http: { status: 'down', error: 'connect ECONNREFUSED' },
        nats: { status: 'down', error: 'Timeout has occurred' },
      },
      x509: {
        http: { status: 'not_configured' },
        nats: {
          status: 'down',
          error:
            'Empty response. There are no subscribers listening to that message ("{"cmd":"health-check-x509"}")',
        },
      },
      'brand-new-service': { http: {}, nats: {} },
    },
  },
}

describe('stateFromHealth', () => {
  it('maps the NATS ping and readiness probe to one state', () => {
    expect(stateFromHealth('up', 'up')).toBe('operational')
    expect(stateFromHealth('up', 'not_configured')).toBe('operational')
    expect(stateFromHealth('up', 'down')).toBe('degraded')
    expect(stateFromHealth('down', 'up')).toBe('unavailable')
    expect(stateFromHealth(undefined, 'up')).toBe('unknown')
  })
})

describe('getServiceStatusReport with /platform/health', () => {
  it('uses the platform health report and does not run the inferred checks', async () => {
    fetchMock.mockResolvedValue(jsonResponse(healthBody, 200))

    const report = await getServiceStatusReport()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/platform/health')
    expect(rootFetch).not.toHaveBeenCalled()
    expect(report.source).toBe('platform-health')
    expect(report.overall).toBe('degraded')
    expect(report.checkedAt).toBe('2026-12-03T10:00:00.000Z')
  })

  it('reports each service with its own state, latency and dependencies', async () => {
    fetchMock.mockResolvedValue(jsonResponse(healthBody, 200))

    const { checks } = await getServiceStatusReport()
    const byId = Object.fromEntries(checks.map((check) => [check.id, check]))

    expect(byId.user).toMatchObject({
      name: 'User service',
      state: 'operational',
      latencyMs: 4,
      uptimeSeconds: 7200,
      dependencies: [
        { name: 'nats', status: 'up' },
        { name: 'database', status: 'up' },
        { name: 'redis', status: 'up' },
      ],
    })
    expect(byId.organization.state).toBe('degraded')
    expect(byId.organization.detail).toContain('HTTP 503')
    expect(byId.issuance.state).toBe('operational')
    expect(byId.webhook.state).toBe('unavailable')
    expect(byId.webhook.detail).toContain('Timeout has occurred')
    expect(byId.x509.detail).toBe(
      'No running instance answered the NATS ping: nothing is subscribed to this service.',
    )
  })

  it('shows a service it has no label for instead of dropping it', async () => {
    fetchMock.mockResolvedValue(jsonResponse(healthBody, 200))

    const { checks } = await getServiceStatusReport()
    const unknown = checks.find((check) => check.id === 'brand-new-service')

    expect(unknown).toMatchObject({
      name: 'Brand new service',
      state: 'unknown',
    })
  })

  it('falls back to the inferred checks on a platform without the endpoint', async () => {
    rootFetch.mockResolvedValue(new Response(null, { status: 302 }))
    fetchMock.mockImplementation(async (path: string) => {
      if (path === '/platform/health') {
        return jsonResponse({ message: 'Cannot GET' }, 404)
      }
      return jsonResponse({}, 200)
    })

    const report = await getServiceStatusReport()

    expect(report.source).toBe('inferred')
    expect(report.checks.map((check) => check.id)).toEqual(
      checkDefinitions.map((definition) => definition.id),
    )
  })

  it('falls back when the health call is refused, fails or returns nonsense', async () => {
    rootFetch.mockResolvedValue(new Response(null, { status: 200 }))

    for (const health of [
      jsonResponse({}, 403),
      jsonResponse({}, 500),
      jsonResponse({ data: { services: 'nope' } }, 200),
      new Response('not json', { status: 200 }),
    ]) {
      fetchMock.mockReset()
      fetchMock.mockImplementation(async (path: string) => {
        if (path === '/platform/health') {
          return health
        }
        return jsonResponse({}, 200)
      })
      const report = await getServiceStatusReport()
      expect(report.source).toBe('inferred')
    }
  })

  it('falls back when the health call throws or times out', async () => {
    rootFetch.mockResolvedValue(new Response(null, { status: 200 }))
    fetchMock.mockImplementation(async (path: string) => {
      if (path === '/platform/health') {
        throw new DOMException('timeout', 'TimeoutError')
      }
      return jsonResponse({}, 200)
    })

    const report = await getServiceStatusReport()
    expect(report.source).toBe('inferred')
  })
})
