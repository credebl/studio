import io, { Socket } from 'socket.io-client'
import { getBaseUrl } from '@/config/publicConfig'

let socket: Socket | null = null

/**
 * The shared platform socket, created on first use so it connects to the
 * gateway set at run time rather than one fixed when the module loaded.
 */
export const getSocket = (): Socket => {
  socket ??= io(getBaseUrl(), {
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionAttempts: Infinity,
    autoConnect: true,
    transports: ['websocket'],
  })
  return socket
}
