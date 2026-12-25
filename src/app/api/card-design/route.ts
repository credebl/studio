import {
  fromCardQuery,
  renderCardSvg,
} from '@/features/oid4vc/utils/cardPattern'
import { NextResponse } from 'next/server'
import { apiStatusCodes } from '@/config/CommonConstant'
import sharp from 'sharp'

/**
 * The background image of a credential card, drawn from the settings in the link. Wallets load it without signing in.
 * It is a PNG because many wallets cannot draw SVG.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const artwork = fromCardQuery(new URL(request.url).searchParams)
  if (!artwork) {
    return NextResponse.json(
      { message: 'Invalid card design' },
      { status: apiStatusCodes.API_STATUS_BAD_REQUEST },
    )
  }

  const image = await sharp(Buffer.from(renderCardSvg(artwork)))
    .png({ palette: true, colors: artwork.pattern.fade ? 256 : 64 })
    .toBuffer()
  return new NextResponse(new Uint8Array(image), {
    headers: {
      'Content-Type': 'image/png',
      // The same link always gives the same image
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
