"use client"

import React, { useEffect, useState, useCallback } from 'react'
import { Button } from './button'
import { Input } from './input'
import { useMetamask } from '@/hooks/useMetamask'

interface MetamaskWalletProps {
  onConnect?: () => void
  onDisconnect?: () => void
  onConnectAddress?: (address: string) => void
  onError?: (error: string) => void
}

export default function MetamaskWallet({ 
  onConnect, 
  onDisconnect, 
  onConnectAddress, 
  onError 
}: MetamaskWalletProps) {
  const { 
    connected, 
    address, 
    chainId, 
    error, 
    loading, 
    isSigning,
    connect, 
    disconnect, 
    signMessage 
  } = useMetamask()
  
  const [message, setMessage] = useState('Connect Verbex')
  const [signature, setSignature] = useState('')
  const [wasConnected, setWasConnected] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  // Handle connection state changes
  useEffect(() => {
    if (connected && !wasConnected) {
      setWasConnected(true)
      onConnect?.()
      if (address) onConnectAddress?.(address)
    }
    if (!connected && wasConnected) {
      setWasConnected(false)
      onDisconnect?.()
    }
  }, [connected, address, wasConnected, onConnect, onDisconnect, onConnectAddress])

  // Handle errors
  useEffect(() => {
    if (error) {
      setLocalError(error)
      onError?.(error)
    }
  }, [error, onError])

  const handleSign = useCallback(async () => {
    if (!message.trim()) {
      setLocalError('Please enter a message to sign')
      return
    }
    
    try {
      setLocalError(null)
      const sig = await signMessage(message)
      if (sig) {
        setSignature(sig)
      }
    } catch (e: any) {
      console.error('Signing failed:', e)
      setLocalError(e.message || 'Failed to sign message')
    }
  }, [message, signMessage])

  // Check if MetaMask is installed
  const isMetaMaskInstalled = typeof window !== 'undefined' && !!window.ethereum?.isMetaMask

  if (!isMetaMaskInstalled) {
    return (
      <div className="modal-retro max-w-md mx-auto p-4 space-y-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 pixel-border bg-retro flex items-center justify-center">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f6851b" strokeWidth="1.5">
              <path d="M2 3l10 7 10-7-3 9 3 9-10-7L2 21l3-9-3-9z"/>
            </svg>
          </div>
          <div>
            <div className="text-base font-semibold" style={{ fontFamily: 'Press Start 2P, monospace' }}>MetaMask Not Found</div>
          </div>
        </div>
        <div className="p-3 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 mb-4">
          <p className="font-bold">MetaMask Extension Required</p>
          <p className="text-sm">To use this feature, please install the MetaMask extension.</p>
        </div>
        <a
          href="https://metamask.io/download.html"
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full"
        >
          <Button className="w-full button-retro">
            Install MetaMask
          </Button>
        </a>
      </div>
    )
  }

  return (
    <div className="modal-retro max-w-md mx-auto p-4 space-y-4">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 pixel-border bg-retro flex items-center justify-center">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f6851b" strokeWidth="1.5">
            <path d="M2 3l10 7 10-7-3 9 3 9-10-7L2 21l3-9-3-9z"/>
          </svg>
        </div>
        <div>
          <div className="text-base font-semibold neon" style={{ fontFamily: 'Press Start 2P, monospace' }}>MetaMask</div>
          <div className="text-xs neon" style={{ opacity: 0.8, fontFamily: 'Press Start 2P, monospace' }}>Ethereum/EVM Wallet</div>
        </div>
      </div>
      
      {/* Connection Status */}
      <div className="mb-2">
        {connected ? (
          <div className="text-xs neon space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 bg-[#7CFFB2]" style={{ borderRadius: 0 }} />
              <span>Connected</span>
              <span className="font-mono ml-2">{address?.slice(0,6)}...{address?.slice(-4)}</span>
              {chainId && (
                <span className="font-mono ml-2">
                  Chain {parseInt(chainId, 16)}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-block w-2 h-2 bg-red-500" style={{ borderRadius: 0 }} />
            <span className="text-xs" style={{ color: '#ff4d4f', fontFamily: 'Press Start 2P, monospace' }}>
              Not Connected
            </span>
          </div>
        )}
      </div>

      {/* Connect/Disconnect Buttons */}
      {!connected ? (
        <Button 
          onClick={connect} 
          disabled={loading} 
          className="mb-2 w-full button-retro"
        >
          {loading ? 'Connecting...' : 'Connect MetaMask'}
        </Button>
      ) : (
        <div className="mb-2 space-y-2">
          <Button 
            onClick={disconnect} 
            className="w-full button-retro"
            disabled={loading}
          >
            Disconnect
          </Button>
        </div>
      )}

      {/* Sign Message Section */}
      {connected && (
        <div className="mb-2">
          <label 
            className="block text-sm neon mb-1" 
            style={{ fontFamily: 'Press Start 2P, monospace' }}
          >
            Sign Message
          </label>
          <Input 
            value={message} 
            onChange={e => setMessage(e.target.value)} 
            className="mb-2 input-retro" 
            disabled={isSigning}
          />
          <Button 
            onClick={handleSign} 
            className="w-full button-retro"
            disabled={isSigning}
          >
            {isSigning ? 'Signing...' : 'Sign Message'}
          </Button>
          
          {signature && (
            <div className="mt-3">
              <div className="text-xs neon mb-1">Signature:</div>
              <textarea 
                className="w-full text-xs input-retro" 
                value={signature} 
                readOnly 
                rows={3} 
                style={{ 
                  fontFamily: 'Press Start 2P, monospace', 
                  background: '#000', 
                  color: '#7CFFB2', 
                  border: '1.5px solid #7CFFB2', 
                  borderRadius: 0 
                }} 
              />
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {(localError || error) && (
        <div className="mt-3 p-2 bg-red-100 border border-red-400 text-red-700 rounded">
          <p className="text-sm" style={{ fontFamily: 'Press Start 2P, monospace' }}>
            {localError || error}
          </p>
          {(localError?.includes('rejected') || error?.includes('rejected')) && (
            <p className="text-xs mt-1">You rejected the request in MetaMask.</p>
          )}
          {localError?.includes('not connected') && (
            <button 
              onClick={connect}
              className="mt-1 text-xs text-blue-600 hover:underline"
              style={{ fontFamily: 'Press Start 2P, monospace' }}
            >
              Click here to connect
            </button>
          )}
        </div>
      )}
    </div>
  )
}