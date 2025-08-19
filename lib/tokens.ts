export interface TokenInfo {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  logoURI?: string;
  isStable?: boolean;
  isNative?: boolean;
}

export const SEI_TESTNET_TOKENS: { [key: string]: TokenInfo } = {
  // Native SEI
  SEI: {
    symbol: 'SEI',
    name: 'Sei',
    address: 'native',
    decimals: 18,
    isNative: true,
  },
  
  // Wrapped SEI
  WSEI: {
    symbol: 'WSEI',
    name: 'Wrapped Sei',
    address: '0xE30feDd158A2e3b13e9badaeABaFc5516e95e8C7',
    decimals: 18,
  },
  
  // USD Coin (USDC) - Testnet
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin',
    address: '0x4fCF1784B31630811181f670Aea7A7bEF803eaED',
    decimals: 6,
    isStable: true,
  },
  
  // USDT (Tether USD) - Testnet (if available)
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD',
    address: '0x9F3f32302f0c1B0409B6F4fC84e5D9f8F5E4f3A1', // Example address, replace with actual
    decimals: 6,
    isStable: true,
  },
  
  // DAI - Testnet (if available)
  DAI: {
    symbol: 'DAI',
    name: 'Dai Stablecoin',
    address: '0x8D11eC38a3EB5E956B052f67Da8Bdc9bE8F2c3C5', // Example address, replace with actual
    decimals: 18,
    isStable: true,
  },
};

// Helper function to get token by address
export function getTokenByAddress(address: string): TokenInfo | undefined {
  return Object.values(SEI_TESTNET_TOKENS).find(
    (token) => token.address.toLowerCase() === address.toLowerCase()
  );
}

// Helper function to get token by symbol
export function getTokenBySymbol(symbol: string): TokenInfo | undefined {
  return SEI_TESTNET_TOKENS[symbol.toUpperCase()];
}

// List of stablecoins for the UI
export const STABLECOINS = Object.values(SEI_TESTNET_TOKENS).filter(
  (token) => token.isStable
);
