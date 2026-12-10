import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EcosystemRoles } from '@/features/common/enum'
import { getEcosystemMemberInvitations } from '@/app/api/ecosystem'
import { hasPendingEcosystemInvitations } from '@/features/ecosystems/utils/commonFunctions'
import { instance } from '@/services/axiosIntercepter'

const requests: string[] = []
const originalAdapter = instance.defaults.adapter

function respondWith(statuses: string[]): void {
  instance.defaults.adapter = async (
    config: InternalAxiosRequestConfig,
  ): Promise<AxiosResponse> => {
    requests.push(`${config.baseURL ?? ''}${config.url ?? ''}`)
    const response: AxiosResponse = {
      data: {
        statusCode: 200,
        data: {
          totalPages: 1,
          data: statuses.map((status, index) => ({ id: `${index}`, status })),
        },
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
    return response
  }
}

afterEach(() => {
  instance.defaults.adapter = originalAdapter
  requests.length = 0
})

describe('ecosystem invitations', () => {
  it('sends the request to the platform API, not the Studio host', async () => {
    respondWith([])

    await getEcosystemMemberInvitations(
      'org-1',
      '',
      { pageNumber: 0, pageSize: 10, searchTerm: '' },
      EcosystemRoles.ECOSYSTEM_MEMBER,
    )

    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatch(
      /^http:\/\/platform\.test\/ecosystem\/invitations\?/,
    )
    expect(requests[0]).toContain('orgId=org-1')
    expect(requests[0]).toContain('role=Ecosystem Member')
  })

  it('makes no request without an organization', async () => {
    respondWith(['pending'])

    expect(await hasPendingEcosystemInvitations('')).toBe(false)
    expect(requests).toHaveLength(0)
  })

  it('reports a pending invitation from the member view', async () => {
    respondWith(['accepted', 'pending'])

    expect(await hasPendingEcosystemInvitations('org-1')).toBe(true)
    expect(requests[0]).toContain('role=Ecosystem Member')
    expect(requests[0]).not.toContain('ecosystemId=')
  })

  it('ignores invitations that were already answered', async () => {
    respondWith(['accepted', 'rejected'])

    expect(await hasPendingEcosystemInvitations('org-1')).toBe(false)
  })

  it('treats a failed request as no invitations', async () => {
    instance.defaults.adapter = vi.fn().mockRejectedValue(new Error('403'))

    expect(await hasPendingEcosystemInvitations('org-1')).toBe(false)
  })
})
