import {RequestUriMethod} from "./TransactionInitializationRequest"

export type InitializedTransaction = RedirectsTransaction | DcApiTransaction;

export type RedirectsTransaction = {
  client_id: string,
  request_uri: string,
  request_uri_method: RequestUriMethod,
  transaction_id: string,
  authorization_request_uri: string
}

export type DcApiTransaction = OpenId4VPDcApiTransaction | IsoMdocDcApiTransaction;

export type OpenId4VPDcApiTransaction = {
  transaction_id: string,
  request: string,
  protocol: 'openid4vp-v1-signed',
}

export type IsoMdocDcApiTransaction = {
  transaction_id: string,
  dc_api_request: {
    deviceRequest: string,
    encryptionInfo: string,
  },
  protocol: 'org-iso-mdoc',
}

export function isIsoMdocDcApiTransaction(
  transaction: InitializedTransaction,
): transaction is IsoMdocDcApiTransaction {
  return 'dc_api_request' in transaction;
}
