/**
 * Context-Isolated Electron Preload Bridge (`contextIsolation: true`, `nodeIntegration: false`)
 * Ensures private keys & OS keychain signing remain strictly in the privileged main process.
 */

export interface SafeWalletIpcBridge {
  getBalances(chainId: number, address: string): Promise<Record<string, string>>;
  quote1inchSwap(params: {
    chainId: number;
    srcToken: string;
    dstToken: string;
    amountWei: string;
    slippageBps: number;
  }): Promise<{ dstAmountWei: string; estimatedGas: number; protocols: string[] }>;
  signAndBroadcastEip1559(txDraftId: string, userConfirmedHardwareOrPin: boolean): Promise<{ txHash: string }>;
}

export function assertValidEvmAddress(addr: string): void {
  if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) {
    throw new Error("ERR_INVALID_EVM_ADDRESS");
  }
}
