import {
  ICreatedPresentationRequest,
  IPresentationRequestPayload,
  IPresentationResponse,
  IVerificationSession,
  IVerificationTemplate,
  IVerificationTemplatePayload,
  IVerifier,
  IVerifierPayload,
} from '@/features/oid4vp/types'
import {
  axiosDelete,
  axiosGet,
  axiosPost,
  axiosPut,
} from '@/services/apiRequests'

import { AxiosResponse } from 'axios'
import { IApiResponse } from '@/app/oid4vc/interface/interface'
import { apiRoutes } from '@/config/apiRoutes'
import { getHeaderConfigs } from '@/config/GetHeaderConfigs'

type ApiResult<T> = AxiosResponse<IApiResponse<T>>

const orgUrl = (orgId: string, path: string): string =>
  `${apiRoutes.organizations.root}/${orgId}${path}`

const query = (params: Record<string, string>): string =>
  `?${new URLSearchParams(params).toString()}`

export const getVerifiers = async (
  orgId: string,
): Promise<ApiResult<IVerifier[]>> =>
  axiosGet({
    url: orgUrl(orgId, apiRoutes.oid4vp.verifier),
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerifier[]>>

export const createVerifier = async (
  orgId: string,
  payload: IVerifierPayload,
): Promise<ApiResult<IVerifier>> =>
  axiosPost({
    url: orgUrl(orgId, apiRoutes.oid4vp.verifier),
    payload,
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerifier>>

export const updateVerifier = async (
  orgId: string,
  verifierId: string,
  payload: IVerifierPayload,
): Promise<ApiResult<IVerifier>> =>
  axiosPut({
    url: orgUrl(orgId, `${apiRoutes.oid4vp.verifier}/${verifierId}`),
    payload,
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerifier>>

export const deleteVerifier = async (
  orgId: string,
  verifierId: string,
): Promise<ApiResult<unknown>> =>
  axiosDelete({
    url: orgUrl(orgId, apiRoutes.oid4vp.verifier) + query({ verifierId }),
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<unknown>>

export const getVerificationTemplates = async (
  orgId: string,
): Promise<ApiResult<IVerificationTemplate[]>> =>
  axiosGet({
    url: orgUrl(orgId, apiRoutes.oid4vp.templates),
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerificationTemplate[]>>

export const createVerificationTemplate = async (
  orgId: string,
  payload: IVerificationTemplatePayload,
): Promise<ApiResult<IVerificationTemplate>> =>
  axiosPost({
    url: orgUrl(orgId, apiRoutes.oid4vp.templates),
    payload,
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerificationTemplate>>

export const updateVerificationTemplate = async (
  orgId: string,
  templateId: string,
  payload: IVerificationTemplatePayload,
): Promise<ApiResult<IVerificationTemplate>> =>
  axiosPut({
    url: orgUrl(orgId, `${apiRoutes.oid4vp.templates}/${templateId}`),
    payload,
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerificationTemplate>>

export const deleteVerificationTemplate = async (
  orgId: string,
  templateId: string,
): Promise<ApiResult<unknown>> =>
  axiosDelete({
    url: orgUrl(orgId, `${apiRoutes.oid4vp.templates}/${templateId}`),
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<unknown>>

export const createPresentationRequest = async (
  orgId: string,
  verifierId: string,
  payload: IPresentationRequestPayload,
): Promise<ApiResult<ICreatedPresentationRequest>> =>
  axiosPost({
    url: orgUrl(orgId, apiRoutes.oid4vp.presentation) + query({ verifierId }),
    payload,
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<ICreatedPresentationRequest>>

export const getPresentationRequests = async (
  orgId: string,
  publicVerifierId: string,
): Promise<ApiResult<IVerificationSession[]>> =>
  axiosGet({
    url:
      orgUrl(orgId, apiRoutes.oid4vp.presentations) +
      query({ publicVerifierId }),
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerificationSession[]>>

export const getPresentationRequest = async (
  orgId: string,
  id: string,
): Promise<ApiResult<IVerificationSession>> =>
  axiosGet({
    url: orgUrl(orgId, apiRoutes.oid4vp.presentations) + query({ id }),
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IVerificationSession>>

export const getPresentationResponse = async (
  orgId: string,
  verificationPresentationId: string,
): Promise<ApiResult<IPresentationResponse>> =>
  axiosGet({
    url:
      orgUrl(orgId, apiRoutes.oid4vp.presentationResponse) +
      query({ verificationPresentationId }),
    config: getHeaderConfigs(),
  }) as Promise<ApiResult<IPresentationResponse>>
