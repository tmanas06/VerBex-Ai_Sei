import { useState, useCallback, useEffect } from 'react';
import {
  connect as kitConnect,
  disconnect as kitDisconnect,
  getPublicKey as kitGetPublicKey,
  signTransaction as kitSignTransaction,
} from '../lib/stellar-wallets-kit';

// Network configuration
const NETWORK_PASSPHRASE = process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'TESTNET'
  ? 'Test SDF Network ; September 2015'
  : 'Public Global Stellar Network ; September 2015';

export function useFreighter() {
  const [connected, setConnected] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Check if wallet is already connected on mount
  useEffect(() => {
    const checkConnection = async () => {
      try {
        // Try to get public key - if it succeeds, the wallet is connected
        const pk = await kitGetPublicKey();
        if (pk) {
          setPublicKey(pk);
          setConnected(true);
        }
      } catch (error) {
        // If getPublicKey fails, the wallet is not connected
        console.debug('Wallet not connected:', error);
        setConnected(false);
        setPublicKey(null);
      }
    };

    checkConnection();
  }, []);

  // Connect to wallet (opens modal)
  const connect = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await kitConnect(async () => {
        try {
          const pk = await kitGetPublicKey();
          setPublicKey(pk);
          setConnected(!!pk);
          console.log('[useFreighter] Connected with public key:', pk);
        } catch (e) {
          console.error('[useFreighter] Error getting public key:', e);
          throw e;
        }
      });
    } catch (e: any) {
      const errorMsg = e.message || 'Failed to connect to wallet.';
      console.error('[useFreighter] Connection error:', errorMsg, e);
      setError(errorMsg);
      setConnected(false);
      setPublicKey(null);
      throw e; // Re-throw to allow handling in the component
    } finally {
      setLoading(false);
    }
  }, []);

  // Disconnect wallet
  const disconnect = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await kitDisconnect(async () => {
        setConnected(false);
        setPublicKey(null);
        console.log('[useFreighter] Disconnected wallet');
      });
    } catch (e: any) {
      const errorMsg = e.message || 'Failed to disconnect.';
      console.error('[useFreighter] Disconnection error:', errorMsg, e);
      setError(errorMsg);
      throw e; // Re-throw to allow handling in the component
    } finally {
      setLoading(false);
    }
  }, []);

  // Sign a transaction XDR
  const signXDR = useCallback(
    async (xdr: string) => {
      setError(null);
      
      if (!connected || !publicKey) {
        const err = new Error('Wallet not connected');
        setError(err.message);
        throw err;
      }

      if (!xdr) {
        const err = new Error('Transaction XDR is required');
        setError(err.message);
        throw err;
      }

      console.log('[useFreighter] Signing transaction with network passphrase:', NETWORK_PASSPHRASE);
      
      try {
        const signedXDR = await kitSignTransaction(xdr, { 
          networkPassphrase: NETWORK_PASSPHRASE,
          // Add any additional signing options here
        });
        
        console.log('[useFreighter] Transaction signed successfully');
        return signedXDR;
        
      } catch (e: any) {
        const errorMsg = e.message || 'Failed to sign transaction';
        console.error('[useFreighter] Signing error:', errorMsg, e);
        setError(errorMsg);
        
        // Handle specific error cases
        if (e.message?.includes('User rejected')) {
          throw new Error('Transaction was rejected by user');
        } else if (e.message?.includes('Network mismatch')) {
          throw new Error('Network configuration mismatch. Please check your wallet network settings.');
        }
        
        throw new Error(`Transaction signing failed: ${errorMsg}`);
      }
    },
    [connected, publicKey]
  );

  return {
    connected,
    publicKey,
    error,
    loading,
    connect,
    disconnect,
    signXDR,
    networkPassphrase: NETWORK_PASSPHRASE,
  };
}