'use client'

import { setRefreshToken, setSessionId, setToken } from '@/lib/authSlice'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { apiRoutes } from '@/config/apiRoutes'
import { generateAccessToken } from '@/utils/session'
import { getBaseUrl } from '@/config/publicConfig'
import { passwordValueEncryption } from '@/utils/passwordEncryption'
import { useAppDispatch } from '@/lib/hooks'
import { useEffect } from 'react'
import { useSession } from 'next-auth/react'

const preventRedirectOnPaths = [
  '/create-organization',
  '/agent-config',
  '/wallet',
  '/wallet-setup',
  '/create-did',
  '/x509-certificate',
  '/intents',
  '/did-details',
  '/organizations',
  '/users',
  '/connections',
  '/ecosystems',
  '/profile',
  '/developers-setting',
  '/schemas',
  '/invitations',
  '/delete-organization',
  '/admin',
  '/agent-config',
  '/credentials',
  '/verification',
  '/holder',
  '/oid4vc',
]
const excludeRouteForSessionCheck = [
  '/verify-email-success',
  '/reset-password',
  '/sign-up',
  '/sign-in',
]

export const SessionManager = ({
  children,
}: {
  children: React.ReactNode
}): React.ReactElement => {
  const { data: session, status } = useSession({
    required: false,
  })

  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const dispatch = useAppDispatch()

  const redirectTo = searchParams.get('redirectTo')

  const setSessionDetails = (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sessionDetails: any,
    redirectTo: string | null,
  ): void => {
    const isOnRestrictedPage = preventRedirectOnPaths.some((page) =>
      pathname.startsWith(page),
    )
    if (sessionDetails?.data?.sessionToken) {
      dispatch(setToken(sessionDetails.data.sessionToken))
    }
    if (sessionDetails?.data?.refreshToken) {
      dispatch(setRefreshToken(sessionDetails.data.refreshToken))
    }
    if (redirectTo && !isOnRestrictedPage) {
      window.location.href = redirectTo
    } else if (!redirectTo && !isOnRestrictedPage) {
      const isPlatformAdmin = session?.isPlatformAdmin === true
      const hasOrgAccess = session?.hasOrgAccess === true
      const hasHolderAccess = session?.hasHolderAccess === true

      // A platform operator without an org role has no usable org console, so
      // keep them in the platform shell instead of a dashboard full of 403s.
      if (isPlatformAdmin && !hasOrgAccess) {
        router.push('/admin')
        return
      }

      // A holder-only user has no usable org console, so keep them in the
      // personal wallet shell instead of a dashboard full of 403s.
      if (!hasOrgAccess && hasHolderAccess) {
        router.push('/holder')
        return
      }

      // Dual-role operators land in the platform console after sign-in and can
      // switch to the organization console from there.
      router.push(
        isPlatformAdmin && pathname.startsWith('/sign-in')
          ? '/admin'
          : '/dashboard',
      )
    }
  }

  const logoutSession = (): void => {
    generateAccessToken()
  }

  const fetchSessionDetails = async (
    sessionId: string,
    redirectTo: string | null,
  ): Promise<void> => {
    try {
      const encrypted = await passwordValueEncryption(sessionId)
      const encoded = encodeURIComponent(encrypted)
      const resp = await fetch(
        `${getBaseUrl()}${apiRoutes.auth.fetchSessionDetails}?sessionId=${encoded}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        },
      )
      const data = await resp.json()
      if (!data.data) {
        logoutSession()
        return
      }
      // eslint-disable-next-line
      setSessionDetails(data, redirectTo)
    } catch (error) {
      console.error('Failed to fetch session details: ', error)
      throw error
    }
  }

  useEffect(() => {
    if (status === 'loading') {
      return
    }
    setTimeout(() => {
      if (status === 'authenticated' && session?.sessionId) {
        fetchSessionDetails(session.sessionId, redirectTo)
        dispatch(setSessionId(session?.sessionId))
      } else if (status === 'unauthenticated' || session === null) {
        const isIgnoreSessionCheck = excludeRouteForSessionCheck.some((page) =>
          pathname.startsWith(page),
        )
        if (!isIgnoreSessionCheck) {
          router.push('/sign-in')
        }
      }
    }, 500)
  }, [status, session])

  if (status === 'loading') {
    return <div>Loading session...</div>
  }

  return <>{children}</>
}
