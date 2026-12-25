import { BlockList, type LookupFunction, isIP } from 'node:net'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'
import type { IncomingMessage } from 'node:http'
import { lookup } from 'node:dns'
import { request } from 'node:https'

/**
 * Loads a public file from an address that a user typed in.
 *
 * Studio runs inside a private network, so this must not reach anything there: only HTTPS on its own port, and only
 * public addresses. The address is checked while connecting, not before, so a name cannot change to a private address in
 * between. Redirects are checked in the same way.
 */
const MAX_REDIRECTS = 4

const privateV4 = new BlockList()
const v4Subnets: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]
v4Subnets.forEach(([net, prefix]) => privateV4.addSubnet(net, prefix, 'ipv4'))

// Only global unicast is public. The rest of it can hold an IPv4 address or is for documentation.
const globalV6 = new BlockList()
globalV6.addSubnet('2000::', 3, 'ipv6')
const reservedV6 = new BlockList()
reservedV6.addSubnet('2001::', 23, 'ipv6')
reservedV6.addSubnet('2001:db8::', 32, 'ipv6')
reservedV6.addSubnet('2002::', 16, 'ipv6')
reservedV6.addSubnet('3fff::', 20, 'ipv6')

export const isPublicAddress = (address: string): boolean => {
  switch (isIP(address)) {
    case 4:
      return !privateV4.check(address, 'ipv4')
    case 6:
      return (
        globalV6.check(address, 'ipv6') && !reservedV6.check(address, 'ipv6')
      )
    default:
      return false
  }
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error, '', 0)
      return
    }
    if (
      !addresses.length ||
      !addresses.every(({ address }) => isPublicAddress(address))
    ) {
      callback(new Error('Not a public address'), '', 0)
      return
    }
    if (options.all) {
      callback(null, addresses)
      return
    }
    callback(null, addresses[0].address, addresses[0].family)
  })
}

export const assertPublicUrl = (url: URL): void => {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (
    url.protocol !== 'https:' ||
    url.port !== '' ||
    url.username ||
    url.password ||
    // Names are checked while connecting, but an address is used without a lookup
    (isIP(host) && !isPublicAddress(host))
  ) {
    throw new Error('Not a public address')
  }
}

export interface PublicFile {
  url: URL
  body: Buffer
}

interface PublicFetchOptions {
  accept: string
  maxBytes: number
  /** Return the start of a file that is too large, instead of failing */
  truncate?: boolean
  signal: AbortSignal
}

const send = (
  url: URL,
  { accept, signal }: PublicFetchOptions,
): Promise<IncomingMessage> =>
  new Promise((resolve, reject) => {
    request(
      url,
      {
        agent: false,
        lookup: publicLookup,
        signal,
        headers: {
          Accept: accept,
          'Accept-Encoding': 'gzip, deflate, br',
          'User-Agent': 'Mozilla/5.0 (compatible; BrandingPreview/1.0)',
        },
      },
      resolve,
    )
      .on('error', reject)
      .end()
  })

const readBody = (
  response: IncomingMessage,
  { maxBytes, truncate, signal }: PublicFetchOptions,
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const decoders = {
      gzip: createGunzip,
      br: createBrotliDecompress,
      deflate: createInflate,
    }
    const encoding = response.headers['content-encoding']?.toLowerCase()
    const createDecoder = decoders[encoding as keyof typeof decoders]
    const stream = createDecoder ? response.pipe(createDecoder()) : response
    const chunks: Buffer[] = []
    let size = 0

    const stop = (): void => {
      response.destroy()
      if (stream !== response) {
        stream.destroy()
      }
    }
    const fail = (error: Error): void => {
      stop()
      reject(error)
    }
    signal.addEventListener('abort', () => fail(new Error('Timed out')), {
      once: true,
    })
    response.on('error', fail)
    response.on('aborted', () => fail(new Error('Connection closed')))
    if (stream !== response) {
      stream.on('error', fail)
    }
    // The limit is for the unpacked size
    stream.on('data', (chunk: Buffer) => {
      chunks.push(chunk)
      size += chunk.length
      if (size <= maxBytes) {
        return
      }
      if (truncate) {
        resolve(Buffer.concat(chunks).subarray(0, maxBytes))
        stop()
      } else {
        fail(new Error('Too large'))
      }
    })
    stream.on('end', () => resolve(Buffer.concat(chunks)))
  })

export const fetchPublicFile = async (
  address: string | URL,
  options: PublicFetchOptions,
): Promise<PublicFile> => {
  let url = new URL(address)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    assertPublicUrl(url)
    // eslint-disable-next-line no-await-in-loop
    const response = await send(url, options)
    const status = response.statusCode ?? 0
    const { location } = response.headers
    if (status >= 300 && status < 400 && location) {
      response.destroy()
      url = new URL(location, url)
      continue
    }
    if (status !== 200) {
      response.destroy()
      throw new Error(`Unexpected status ${status}`)
    }
    // eslint-disable-next-line no-await-in-loop
    return { url, body: await readBody(response, options) }
  }
  throw new Error('Too many redirects')
}
