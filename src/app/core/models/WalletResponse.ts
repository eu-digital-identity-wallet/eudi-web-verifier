export interface VpTokenWalletResponse {
  vp_token: { [id: string]: string[] };
}

export interface DeviceResponseWalletResponse {
  device_response: string;
}

export interface ErrorWalletResponse {
  error: string;
  error_description?: string;
}

export type WalletResponse =
  | VpTokenWalletResponse
  | DeviceResponseWalletResponse
  | ErrorWalletResponse;
