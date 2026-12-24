export type DcApiWalletData =
  | { response: string }
  | { error: string; error_description?: string };

export interface DcApiDigitalCredential extends Credential {
  readonly protocol:
    | 'openid4vp-v1-unsigned'
    | 'openid4vp-v1-signed'
    | 'openid4vp-v1-multisigned'
    | 'org-iso-mdoc';
  readonly data: DcApiWalletData;
}
