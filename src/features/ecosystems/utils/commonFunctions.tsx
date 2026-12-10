import {
  EcosystemMemberInvitation,
  EcosystemRoles,
} from '@/features/common/enum'
import { AxiosResponse } from 'axios'
import { ILeadsInvitationTable } from '../Interface/ecosystemInterface'
import { getEcosystemMemberInvitations } from '@/app/api/ecosystem'

interface IPaginationData {
  pageSize: number
  pageNumber: number
  totalPages: number
  searchTerm: string
  sortBy: string
  sortOrder: string
}

export const fetchInvitationsSentForMembers = async (
  orgId: string,
  ecosystemId: string,
  pagination: IPaginationData,
  role: EcosystemRoles = EcosystemRoles.ECOSYSTEM_LEAD,
): Promise<{
  tableData: ILeadsInvitationTable[] | []
  totalPages: number
  success: boolean
}> => {
  try {
    const response = await getEcosystemMemberInvitations(
      orgId,
      ecosystemId,
      pagination,
      role,
    )
    const { data } = response as AxiosResponse

    return {
      tableData: data?.data?.data || [],
      totalPages: data?.data?.totalPages || 0,
      success: true,
    }
  } catch (error) {
    console.error('Error fetching data:', error)
    return { tableData: [], totalPages: 0, success: false }
  }
}

/**
 * Whether the organization has an ecosystem invitation waiting for its answer.
 * Reads the member view of `GET /ecosystem/invitations` on the platform API.
 */
export const hasPendingEcosystemInvitations = async (
  orgId: string,
): Promise<boolean> => {
  if (!orgId) {
    return false
  }

  const result = await fetchInvitationsSentForMembers(
    orgId,
    '',
    {
      pageSize: 100,
      pageNumber: 0,
      totalPages: 0,
      searchTerm: '',
      sortBy: 'createDateTime',
      sortOrder: 'desc',
    },
    EcosystemRoles.ECOSYSTEM_MEMBER,
  )

  return result.tableData.some(
    (invitation) => invitation.status === EcosystemMemberInvitation.PENDING,
  )
}

const wait = (ms: number): Promise<number> =>
  new Promise((res) => setTimeout(res, ms))

export async function retryWithDelay<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000,
): Promise<T> {
  const response = await fn()

  const { data } = response as AxiosResponse
  const token = data?.data?.access_token

  if (token) {
    return data
  } else {
    if (retries <= 0) {
      throw new Error('MAX_RETRIES_REACHED')
    }

    await wait(delay)
    return retryWithDelay(fn, retries - 1, delay)
  }
}
