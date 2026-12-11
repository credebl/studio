import type { AxiosError, AxiosResponse } from 'axios'
import { HeaderConfig } from '@/config/GetHeaderConfigs'
import { instance as axiosUser } from './axiosIntercepter'

export interface APIParameters {
  url: string
  payload?: Record<never, unknown>
  config?: HeaderConfig
}

const GENERIC_MESSAGES = new Set(['Rpc Exception', 'Internal server error'])

// The platform wraps errors from its services and agents, e.g.
// { message: 'Rpc Exception', error: { message: { error: { message: '...' } } } }.
// When the top message says nothing, use the innermost one instead.
export const errorMessageOf = (data: unknown): string | undefined => {
  const top = (data as { message?: unknown } | null)?.message
  let inner: string | undefined = undefined
  let node: unknown = (data as { error?: unknown } | null)?.error
  for (let depth = 0; node && typeof node === 'object' && depth < 6; depth++) {
    const { message, error } = node as { message?: unknown; error?: unknown }
    if (typeof message === 'string') {
      inner = message
    }
    node = message && typeof message === 'object' ? message : error
  }
  if (typeof top === 'string' && top && !(GENERIC_MESSAGES.has(top) && inner)) {
    return top
  }
  return inner
}

const HandleResponse = (
  responseData: AxiosResponse | undefined,
): Promise<AxiosResponse> => {
  if (responseData) {
    const errorMessage =
      errorMessageOf(responseData.data) ||
      'Something went wrong, please try later...'
    return Promise.reject(new Error(errorMessage))
  }
  return Promise.reject(
    new Error('Please check your internet connectivity and try again'),
  )
}
export const axiosGet = async ({
  url,
  config,
}: APIParameters): Promise<AxiosResponse> => {
  try {
    const response = await axiosUser.get(url, config)

    return response
  } catch (error) {
    const err = error as AxiosError
    return HandleResponse(err.response)
  }
}
export const axiosPublicUserGet = async ({
  url,
}: APIParameters): Promise<AxiosResponse> => {
  try {
    const response = await axiosUser.get(url)

    return response
  } catch (error) {
    const err = error as AxiosError
    return HandleResponse(err.response)
  }
}

export const axiosPublicOrganisationGet = async ({
  url,
}: APIParameters): Promise<AxiosResponse> => {
  try {
    const response = await axiosUser.get(url)

    return response
  } catch (error) {
    const err = error as AxiosError
    return HandleResponse(err.response)
  }
}

export const axiosPost = async ({
  url,
  payload,
  config,
}: APIParameters): Promise<AxiosResponse> => {
  try {
    const response = await axiosUser.post(url, payload, config)

    return response
  } catch (error) {
    const err = error as AxiosError
    return HandleResponse(err.response)
  }
}

export const axiosPatch = async ({
  url,
  payload,
  config,
}: APIParameters): Promise<AxiosResponse> => {
  try {
    const response = await axiosUser.patch(url, payload, config)

    return response
  } catch (error) {
    const err = error as AxiosError
    return HandleResponse(err.response)
  }
}

export const axiosPut = async ({
  url,
  payload,
  config,
}: APIParameters): Promise<AxiosResponse> => {
  try {
    const response = await axiosUser.put(url, payload, config)

    return response
  } catch (error) {
    const err = error as AxiosError
    return HandleResponse(err.response)
  }
}

export const axiosDelete = async ({
  url,
  config,
  payload = {},
}: APIParameters): Promise<AxiosResponse> => {
  try {
    const requestConfig =
      Object.keys(payload).length > 0 ? { ...config, data: payload } : config

    const response = await axiosUser.delete(url, requestConfig)
    return response
  } catch (error) {
    const err = error as AxiosError
    return HandleResponse(err.response)
  }
}
