"use client"

import { useCallback, useEffect, useState } from 'react'

declare global {
  interface Window {
    ethereum?: any
  }
}

const AUTO_CONNECT = process.env.NEXT_PUBLIC_AUTO_CONNECT_METAMASK === 'true'

export function useMetamask() {
  const [connected, setConnected] = useState(false)
  const [address, setAddress] = useState<string | null>(null)
  const [chainId, setChainId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [isSigning, setIsSigning] = useState(false)

  // Handle account changes
  const handleAccountsChanged = useCallback((accounts: string[]) => {
    console.log('Accounts changed:', accounts)
    if (accounts && accounts.length > 0) {
      setAddress(accounts[0])
      setConnected(true)
      try { 
        localStorage.setItem('preferredWallet', 'metamask') 
      } catch (e) {
        console.warn('Failed to save wallet preference:', e)
      }
    } else {
      // User has disconnected all accounts
      setAddress(null)
      setConnected(false)
      setError('Please connect your MetaMask wallet')
    }
  }, [])

  // Handle chain changes
  const handleChainChanged = useCallback((newChainId: string) => {
    console.log('Chain changed:', newChainId)
    setChainId(newChainId)
    // Reload the page when the chain changes to ensure everything is in sync
    window.location.reload()
  }, [])

  // Initialize connection and set up event listeners
  useEffect(() => {
    const init = async () => {
      if (typeof window === 'undefined' || !window.ethereum) {
        console.warn('MetaMask not detected')
        return
      }

      const eth = window.ethereum
      
      try {
        // Check if already connected
        const accounts = await eth.request({ method: 'eth_accounts' })
        if (accounts && accounts.length > 0) {
          setAddress(accounts[0])
          setConnected(true)
          try { 
            localStorage.setItem('preferredWallet', 'metamask') 
          } catch (e) {
            console.warn('Failed to save wallet preference:', e)
          }
        } else if (AUTO_CONNECT) {
          // Try to connect if auto-connect is enabled
          await connect()
        }
        
        // Get current chain ID
        const currentChainId = await eth.request({ method: 'eth_chainId' })
        setChainId(currentChainId)
        
        // Set up event listeners
        eth.on('accountsChanged', handleAccountsChanged)
        eth.on('chainChanged', handleChainChanged)
        
      } catch (e) {
        console.error('Error initializing MetaMask:', e)
      }
    }
    
    init()
    
    // Cleanup
    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged)
        window.ethereum.removeListener('chainChanged', handleChainChanged)
      }
    }
  }, [handleAccountsChanged, handleChainChanged])

  const connect = useCallback(async () => {
    setLoading(true)
    setError(null)
    
    try {
      if (!window.ethereum) {
        throw new Error('MetaMask not detected. Please install the MetaMask extension.')
      }

      // Request connection
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts' 
      })
      
      if (accounts && accounts.length > 0) {
        setAddress(accounts[0])
        setConnected(true)
        const chainId = await window.ethereum.request({ method: 'eth_chainId' })
        setChainId(chainId)
        try { 
          localStorage.setItem('preferredWallet', 'metamask') 
        } catch (e) {
          console.warn('Failed to save wallet preference:', e)
        }
      }
    } catch (e: any) {
      console.error('Connection error:', e)
      setError(e.message || 'Failed to connect to MetaMask')
      setConnected(false)
      setAddress(null)
    } finally {
      setLoading(false)
    }
  }, [])

  const disconnect = useCallback(async () => {
    // MetaMask cannot be programmatically disconnected; we clear local state
    setConnected(false)
    setAddress(null)
    setError(null)
  }, [])

  const signMessage = useCallback(async (message: string) => {
    if (!window.ethereum) {
      throw new Error('Please install MetaMask to use this feature')
    }
    
    setIsSigning(true)
    setError(null)
    
    try {
      // Ensure we're connected and have an address
      if (!connected || !address) {
        // Try to connect first if not connected
        await connect()
        if (!address) {
          throw new Error('Please connect your MetaMask wallet')
        }
      }

      // Add a small delay to ensure the connection is established
      await new Promise(resolve => setTimeout(resolve, 300))

      const from = address
      const msg = `0x${Buffer.from(message, 'utf8').toString('hex')}`
      
      try {
        // First try personal_sign
        const signature = await window.ethereum.request({ 
          method: 'personal_sign', 
          params: [msg, from] 
        })
        return signature as string
      } catch (signError: any) {
        console.log('personal_sign failed, trying eth_signTypedData_v4')
        // If personal_sign fails, try eth_signTypedData_v4
        const msgParams = JSON.stringify({
          domain: {
            chainId: chainId || '0x1', // Default to mainnet if chainId not available
            name: 'VerBex',
            version: '1',
          },
          message: {
            content: message,
          },
          primaryType: 'Message',
          types: {
            EIP712Domain: [
              { name: 'name', type: 'string' },
              { name: 'version', type: 'string' },
              { name: 'chainId', type: 'uint256' },
            ],
            Message: [
              { name: 'content', type: 'string' },
            ],
          },
        })

        const signature = await window.ethereum.request({
          method: 'eth_signTypedData_v4',
          params: [from, msgParams],
        })
        return signature as string
      }
    } catch (e: any) {
      console.error('Signing error:', e)
      const errorMessage = e.message || 'Failed to sign message'
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setIsSigning(false)
    }
  }, [connected, address, chainId, connect])

  const sendTransaction = useCallback(async (tx: { to: string; value?: string; data?: string }) => {
    if (!window.ethereum) {
      throw new Error('MetaMask not detected')
    }
    
    try {
      if (!connected || !address) {
        await connect()
        if (!address) {
          throw new Error('Please connect your wallet')
        }
      }
      
      const txHash = await window.ethereum.request({ 
        method: 'eth_sendTransaction', 
        params: [{ from: address, ...tx }] 
      })
      return txHash as string
    } catch (e: any) {
      console.error('Transaction error:', e)
      setError(e.message || 'Failed to send transaction')
      throw e
    }
  }, [connected, address, connect])

  return {
    connected,
    address,
    chainId,
    error,
    loading,
    isSigning,
    connect,
    disconnect,
    signMessage,
    sendTransaction,
  }
}