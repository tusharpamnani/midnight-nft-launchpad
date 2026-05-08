export interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  attributes?: Array<{ trait_type: string; value: string }>;
}

export interface DeploymentInfo {
  contractAddress: string;
  name: string;
  symbol: string;
  maxSupply: number;
  network: string;
  deployedAt: string;
  blockHeight?: number;
}

export interface WalletState {
  isConnected: boolean;
  address: string | null;
  walletType: '1am' | 'lace' | null;
  isConnecting: boolean;
  walletStatus: 'checking' | 'detected' | 'not-found';
  api: any;
}

export interface CollectionInfo {
  address: string;
  name: string;
  description: string;
  symbol: string;
  maxSupply: number;
  currentSupply: number;
  contractOwner?: string;
}

export interface NFTInfo {
  id: string;
  tokenURI: string;
  owner?: string;
  collectionAddress?: string;
}
