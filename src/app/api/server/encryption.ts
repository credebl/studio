import Base64 from 'crypto-js/enc-base64'
import Hex from 'crypto-js/enc-hex'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const AES = require('crypto-js/aes')

/** The OpenSSL salted-format prefix, `Salted__` in hex. It is fixed by the format. */
const OPENSSL_SALTED_HEADER = '53616c7465645f5f'
export const passwordEncryption = (password: string): string => {
  if (typeof window !== 'undefined') {
    throw new Error('passwordEncryption is server-only')
  }

  const { CRYPTO_PRIVATE_KEY } = process.env
  if (!CRYPTO_PRIVATE_KEY) {
    throw new Error('Missing CRYPTO_PRIVATE_KEY in environment variables')
  }

  const encrypted = AES.encrypt(password, CRYPTO_PRIVATE_KEY)

  if (encrypted.salt) {
    const saltedHeader = Hex.parse(OPENSSL_SALTED_HEADER)

    const combined = saltedHeader
      .concat(encrypted.salt)
      .concat(encrypted.ciphertext)

    return Base64.stringify(combined)
  }

  return encrypted.toString(Base64)
}
