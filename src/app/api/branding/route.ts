import { NextResponse } from 'next/server'
import { apiStatusCodes } from '@/config/CommonConstant'
import { assertPublicUrl } from '@/lib/server/public-fetch'
import { authOptions } from '@/utils/authOptions'
import { getServerSession } from 'next-auth'
import { getWebsiteBranding } from '@/lib/server/branding'

export const dynamic = 'force-dynamic'

const MAX_URL_LENGTH = 500

// One website at a time for each user
const running = new Set<string>()

const parseWebsite = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || value.length > MAX_URL_LENGTH) {
    return undefined
  }
  try {
    const text = value.trim()
    const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`)
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
    }
    assertPublicUrl(url)
    return url.hostname.includes('.') ? url.href : undefined
  } catch {
    return undefined
  }
}

/** The logo and colors of a website, to suggest card designs */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await getServerSession(authOptions)
  if (!session?.sessionId) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => undefined)
  const website = parseWebsite(body?.url)
  if (!website) {
    return NextResponse.json(
      { message: 'Enter a public website like example.com' },
      { status: apiStatusCodes.API_STATUS_BAD_REQUEST },
    )
  }
  if (running.has(session.sessionId)) {
    return NextResponse.json(
      { message: 'Studio is still reading a website. Try again in a moment.' },
      { status: 429 },
    )
  }

  running.add(session.sessionId)
  try {
    return NextResponse.json(await getWebsiteBranding(website), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    // One message for everything, so it does not tell what is inside the network
    return NextResponse.json(
      { message: 'Studio could not read this website' },
      { status: 422 },
    )
  } finally {
    running.delete(session.sessionId)
  }
}
