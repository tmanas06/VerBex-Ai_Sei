"use client"

import { useChat } from "ai/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Send,
  Plus,
  MessageSquare,
  Wallet,
  Coins,
  TrendingUp,
  Settings,
  User,
  Copy,
  ThumbsUp,
  ThumbsDown,
  MoreHorizontal,
  Trash2,
} from "lucide-react"
import MetamaskWallet from '../components/ui/MetamaskWallet';
import { useMetamask } from "../hooks/useMetamask";
import { strategicAnalyzer } from '@/lib/strategic-analysis';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useEffect, useRef, useState } from "react";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { useToast } from "@/hooks/use-toast";
import { GeminiIntentResult } from "@/lib/gemini-intent";

interface ChatThread {
  id: string;
  title: string;
  createdAt: string;
  chats: any[];
}

interface SeiTransaction {
  network: 'sei';
  to: string;
  value?: string;
  data?: string;
  gas?: string;
  [key: string]: any; // Allow additional properties
}

type PendingTransaction = string | SeiTransaction;

interface TransactionResult {
  success: boolean;
  hash?: string;
  error?: string;
  details?: any;
  ledger?: string;
  status?: string;
  txResult?: {
    success: boolean;
    hash?: string;
    status?: string;
    details?: any;
  };
}

interface ChatMessage {
  id: string;
  message: string;
  role: string;
  timestamp: string;
  type?: string;
  geminiIntent?: any;
  blendResult?: any;
  txHash?: string;
  txResult?: TransactionResult;
}

export default function Web3ChatInterface() {
  // Wallet and connection state
  const { connected: evmConnected, address: evmAddress } = useMetamask();
  const { toast } = useToast();
  const { state } = useSidebar();
  const isClient = useRef(false);
  
  // UI state
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  
  // Transaction state
  const [pendingXdr, setPendingXdr] = useState<PendingTransaction | null>(null);
  const [pendingSummary, setPendingSummary] = useState<string | null>(null);
  const [pendingGemini, setPendingGemini] = useState<any>(null);
  const [pendingBlend, setPendingBlend] = useState<any>(null);
  const [pendingTxResult, setPendingTxResult] = useState<any>(null);
  const [signing, setSigning] = useState(false);
  const [pools, setPools] = useState<any[]>([]);
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [loadingPools, setLoadingPools] = useState(false);
  
  // Derived state
  const walletConnected = !!evmConnected;
  const activeWalletAddress = evmAddress || null;
  // Only MetaMask is supported now
  const persistWallet = async (data: { stellarAddress?: string; evmAddress?: string; preferredWallet?: string }) => {
    try {
      const userId = data.stellarAddress || data.evmAddress;
      if (!userId) return;
      await fetch('/api/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, ...data })
      });
    } catch (e) {
      // noop
    }
  };
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(false);

  // Load chat threads when wallet connects
  useEffect(() => {
    if (walletConnected && activeWalletAddress) {
      loadChatThreads();
    }
  }, [walletConnected, activeWalletAddress]);

  // Load messages when thread is selected
  useEffect(() => {
    if (selectedThreadId) {
      loadChatHistory(selectedThreadId);
    }
  }, [selectedThreadId]);

  // Load chat threads from database
  const loadChatThreads = async () => {
    if (!activeWalletAddress) return;
    setLoadingThreads(true);
    try {
      const response = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command: "getChatThreads",
          context: { wallet: activeWalletAddress, preferredChain: 'Sei' },
        }),
      });
      const data = await response.json();
      if (data.threads) {
        setChatThreads(data.threads);
        // If no thread is selected, select the first one
        if (!selectedThreadId && data.threads.length > 0) {
          setSelectedThreadId(data.threads[0].id);
        }
      }
    } catch (error) {
      console.error("Failed to load chat threads:", error);
      toast({ title: "Error", description: "Failed to load chat threads", variant: "destructive" });
    }
    setLoadingThreads(false);
  };

  // Load chat history for a specific thread
  const loadChatHistory = async (threadId: string) => {
    if (!activeWalletAddress) return;
    try {
      const response = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command: "getChatHistory",
          context: { wallet: activeWalletAddress, preferredChain: 'Sei' },
          threadId: threadId,
        }),
      });
      const data = await response.json();
      if (data.chatHistory) {
        setMessages(data.chatHistory);
      }
    } catch (error) {
      console.error("Failed to load chat history:", error);
      toast({ title: "Error", description: "Failed to load chat history", variant: "destructive" });
    }
  };

  // Create new chat thread
  const handleNewChat = async () => {
    if (!activeWalletAddress) return;
    try {
      const response = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command: "newChat",
          context: { wallet: activeWalletAddress, preferredChain: 'Sei' },
        }),
      });
      const data = await response.json();
      if (data.success) {
        // Reload threads to get the new one
        await loadChatThreads();
        // Select the new thread
        setSelectedThreadId(data.threadId);
        setMessages([]);
        toast({ title: "Success", description: "New chat created" });
      }
    } catch (error) {
      console.error("Failed to create new chat:", error);
      toast({ title: "Error", description: "Failed to create new chat", variant: "destructive" });
    }
  };

  // Delete chat thread
  const handleDeleteChat = async (threadId: string) => {
    if (!activeWalletAddress) return;
    try {
      const response = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command: "deleteChatThread",
          context: { wallet: activeWalletAddress, preferredChain: 'Sei' },
          threadId: threadId,
        }),
      });
      const data = await response.json();
      if (data.success) {
        // Reload threads
        await loadChatThreads();
        // If the deleted thread was selected, select the first available thread
        if (selectedThreadId === threadId) {
          setSelectedThreadId(null);
          setMessages([]);
        }
        toast({ title: "Success", description: "Chat deleted" });
      }
    } catch (error) {
      console.error("Failed to delete chat:", error);
      toast({ title: "Error", description: "Failed to delete chat", variant: "destructive" });
    }
  };

  // Select chat thread
  const handleSelectChat = (threadId: string) => {
    setSelectedThreadId(threadId);
  };

  // Mock pools data - in a real app, these would come from the blockchain
  useEffect(() => {
    async function fetchPools() {
      setLoadingPools(true);
      try {
        // Mock pools for demonstration - Gemini will use real pool IDs from user input
        const mockPools = [
          { 
            id: "CCLBPEYS3XFK65MYYXSBMOGKUI4ODN5S7SUZBGD7NALUQF64QILLX5B5", 
            name: "Main SEI Pool",
            description: "Primary SEI lending pool"
          },
          { 
            id: "CBLAUPFM5Q2NMJNFNXMZWPTGOHG3KDVDRN6SDEQFM4RG7FKMPV6UZ7LF", 
            name: "USDC Pool", 
            description: "USDC lending pool"
          }
        ];
        setPools(mockPools);
      } catch (e) {
        setPools([]);
      }
      setLoadingPools(false);
    }
    fetchPools();
  }, []);

  // Fetch balances from SEI REST via API
	useEffect(() => {
		async function fetchBalances() {
			if (!activeWalletAddress) return;
			setLoadingBalances(true);
			try {
				const res = await fetch(`/api/sei?address=${encodeURIComponent(activeWalletAddress)}`, { cache: 'no-store' });
				if (res.ok) {
					const data = await res.json();
					if (data?.balances) {
						setBalances(data.balances);
					} else {
						setBalances({});
					}
				} else {
					setBalances({});
				}
			} catch (e) {
				setBalances({});
			}
			setLoadingBalances(false);
		}
		fetchBalances();
	}, [activeWalletAddress]);

  useEffect(() => { isClient.current = true; }, []);

  // Chat submit handler
  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (!input.trim()) return;
    setIsLoading(true);
    setPendingXdr(null);
    setPendingSummary(null);
    setPendingGemini(null);
    setPendingBlend(null);
    setPendingTxResult(null);
    
    const userMessage = { id: `${Date.now()}-${Math.floor(Math.random() * 100000)}`, message: input, role: "user", timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMessage]);
    
    try {
      // 🤖 CONVERSATIONAL AI: Send message with conversation history
      const recentHistory = messages.slice(-6).map(m => m.message); // Last 3 exchanges
      
      const requestBody = {
        command: input,
        context: { wallet: activeWalletAddress, preferredChain: 'Sei' },
        history: recentHistory,
        threadId: selectedThreadId
      };
      
      console.log('[Frontend] Sending to conversational AI:', requestBody);
      
      // Call protocol API
      const res = await fetch("/api/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      
      const data = await res.json();
      console.log('[API Response]', data);
      
      // Handle errors
      if (data.error) {
        const errorMessage = { 
          id: `${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          message: `❌ Error: ${data.error}`, 
          role: "assistant", 
          timestamp: new Date().toISOString()
        };
        setMessages((prev) => [...prev, errorMessage]);
        // Reload chat history to get the persisted messages from database
        if (data.threadId) {
          await loadChatHistory(data.threadId);
        }
        return;
      }
      
      setPendingGemini(data.intent);
      setPendingBlend(data.result);

      // Log the XDR process for debugging
      if (data.unsignedXDR) {
        console.log('[XDR Debug] Received unsignedXDR:', data.unsignedXDR);
        setPendingXdr(data.unsignedXDR);
      }
      if (data.xdrs) {
        console.log('[XDR Debug] Received xdrs array:', data.xdrs);
      }
      if (data.txHashes) {
        console.log('[XDR Debug] Received txHashes:', data.txHashes);
      }
      if (data.summaries) {
        console.log('[XDR Debug] Received summaries:', data.summaries);
      }
      
      // Handle conversational AI responses
      if (data.xdr) {
        // Transaction response - show for signing  
        setPendingXdr(data.xdr);
        setPendingSummary(data.summary || data.intent?.confirmation_text);
        const responseMessage = { 
          id: `${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          message: `${data.intent?.confirmation_text || 'Transaction prepared for signing!'}

⚡ **Action Required**: Please review and sign the transaction to complete this operation.`, 
          role: "assistant",
          timestamp: new Date().toISOString(),
          type: 'transaction',
          geminiIntent: data.intent,
          blendResult: data.result
        };
        setMessages((prev) => [...prev, responseMessage]);
        // Reload chat history to get the persisted messages from database
        if (data.threadId) {
          await loadChatHistory(data.threadId);
        }
        // Optionally: If you maintain a separate history for Gemini, append the raw function response there, but do not show in UI.
      } else if (data.result && data.intent?.operations?.length > 0) {
        // Function call response - enhance with strategic analysis
        let enhancedText = data.intent?.confirmation_text || 'Here are the results:';
        try {
          // 🧠 STRATEGIC ENHANCEMENT: Add intelligent analysis
          enhancedText = await strategicAnalyzer.enhanceResponse(
            input,
            enhancedText,
            [data.result],
            activeWalletAddress||""
          );
        } catch (error) {
          console.error('[Strategic Enhancement Error]:', error);
          // Fallback to original response with data
          enhancedText = `${enhancedText}

📊 **Data:**
\`\`\`json
${JSON.stringify(data.result, null, 2)}
\`\`\``;
        }
        const responseMessage = { 
          id: `${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          message: enhancedText,
          role: "assistant", 
          timestamp: new Date().toISOString(),
          type: 'data',
          geminiIntent: data.intent,
          blendResult: data.result
        };
        setMessages((prev) => [...prev, responseMessage]);
        // Reload chat history to get the persisted messages from database
        if (data.threadId) {
          await loadChatHistory(data.threadId);
        }
        // Optionally: If you maintain a separate history for Gemini, append the raw function response there, but do not show in UI.
      } else {
        // Pure conversational response - enhance if needed
        let responseText = data.intent?.confirmation_text || "I'm here to help! What would you like to know?";
        
        try {
          // 🧠 STRATEGIC ENHANCEMENT: Add insights to conversational responses too
          responseText = await strategicAnalyzer.enhanceResponse(
            input,
            responseText,
            data.results ? [data.results] : undefined,
            activeWalletAddress||""
          );
        } catch (error) {
          console.error('[Conversational Enhancement Error]:', error);
          // Keep original response
        }
        
        const responseMessage = { 
          id: `${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          message: responseText,
          role: "assistant", 
          timestamp: new Date().toISOString(),
          type: 'conversation',
          geminiIntent: data.intent
        };
        setMessages((prev) => [...prev, responseMessage]);
        // Reload chat history to get the persisted messages from database
        if (data.threadId) {
          await loadChatHistory(data.threadId);
        }
      }
    } catch (error: any) {
      const errorMessage = { 
        id: `${Date.now()}-${Math.floor(Math.random() * 100000)}`,
        message: `❌ **Error**: ${error.message}`, 
        role: "assistant", 
        timestamp: new Date().toISOString(),
        type: 'error'
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setInput("");
    }
  };

  // Helper function to wait for transaction receipt
  const waitForTransactionReceipt = async (txHash: string) => {
    if (!window.ethereum) throw new Error('MetaMask not found');
    
    // Wait for transaction to be mined
    const receipt = await window.ethereum.request({
      method: 'eth_getTransactionReceipt',
      params: [txHash]
    });
    
    if (!receipt) {
      // If not found, wait and try again
      await new Promise(resolve => setTimeout(resolve, 2000));
      return waitForTransactionReceipt(txHash);
    }
    
    return receipt;
  };

  // Sign & Submit handler for Sei transactions with MetaMask
  const handleSignAndSubmit = async () => {
    if (!pendingXdr) {
      console.error('No pending transaction to sign');
      return;
    }
    
    // Handle both string and SeiTransaction formats
    let seiTx: SeiTransaction;
    
    if (typeof pendingXdr === 'string') {
      // If it's a string, assume it's a raw transaction that needs to be wrapped
      seiTx = {
        network: 'sei',
        to: '', // Will be populated from the API response if available
        data: pendingXdr,
      };
    } else if ((pendingXdr as SeiTransaction).network === 'sei') {
      // If it's already a SeiTransaction
      seiTx = pendingXdr as SeiTransaction;
    } else {
      console.error('Unsupported transaction format:', pendingXdr);
      toast({
        title: 'Error',
        description: 'Unsupported transaction format',
        variant: 'destructive'
      });
      return;
    }
    
    if (!window.ethereum) {
      toast({
        title: 'Error',
        description: 'MetaMask extension not detected',
        variant: 'destructive'
      });
      return;
    }

    // Ensure we're on Sei testnet
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x530' }], // Sei testnet chainId (1328)
      });
    } catch (switchError: any) {
      // This error code indicates that the chain has not been added to MetaMask
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: '0x530',
                chainName: 'Sei Testnet',
                nativeCurrency: {
                  name: 'SEI',
                  symbol: 'SEI',
                  decimals: 18,
                },
                rpcUrls: ['https://sei-testnet.drpc.org'],
                blockExplorerUrls: ['https://testnet.sei.explorers.guru/'],
              },
            ],
          });
        } catch (addError) {
          toast({
            title: 'Error',
            description: 'Failed to add Sei Testnet to MetaMask',
            variant: 'destructive'
          });
          return;
        }
      } else {
        toast({
          title: 'Error',
          description: 'Failed to switch to Sei Testnet',
          variant: 'destructive'
        });
        return;
      }
    }
    
    if (!activeWalletAddress) {
      toast({
        title: 'Error',
        description: 'Please connect your MetaMask wallet first',
        variant: 'destructive'
      });
      return;
    }
    
    setSigning(true);
    const signingMessageId = `${Date.now()}-signing`;
    const submittingMessageId = `${Date.now()}-submitting`;
    
    try {
      // Add a "signing" message
      const signingMessage: ChatMessage = { 
        id: signingMessageId,
        message: '✍️ **Signing Transaction**: Please approve the transaction in your MetaMask wallet...',
        role: 'assistant',
        timestamp: new Date().toISOString(),
        type: 'transaction',
        txHash: 'pending'
      };
      
      setMessages(prev => [...prev, signingMessage]);
      
      // Parse the Sei transaction data
      let txData;
      try {
        const seiTxData = typeof seiTx.data === 'string' ? JSON.parse(seiTx.data) : seiTx.data;
        
        // For Sei EVM, we need to use the correct contract address and ABI encoding
        txData = {
          from: activeWalletAddress,
          to: seiTx.to || '0x0000000000000000000000000000000000000000',
          data: '0x',
          value: '0x0',
          chainId: '0x530',
          gas: '0x30d40',
          gasPrice: '0x3B9ACA00',
          nonce: await window.ethereum.request({
            method: 'eth_getTransactionCount',
            params: [activeWalletAddress, 'latest']
          })
        };
        
        // Handle different Sei transaction types
        if (seiTxData?.msgs?.[0]?.type === 'sei/dex/MsgPlaceOrders') {
          console.log('Sei DEX Order:', seiTxData);
          throw new Error('Direct Sei DEX orders are not yet supported. Please use the Sei DEX directly.');
        } else {
          txData.data = seiTx.data;
        }
      } catch (error) {
        console.error('Error preparing transaction:', error);
        throw error;
      }
      
      console.log('Transaction params:', JSON.stringify(txData, null, 2));
      
      // Estimate gas first
      let estimatedGas;
      try {
        console.log('Estimating gas with params:', JSON.stringify(txData, null, 2));
        estimatedGas = await window.ethereum.request({
          method: 'eth_estimateGas',
          params: [{
            from: txData.from,
            to: txData.to,
            data: txData.data,
            value: txData.value
          }],
        });
        console.log('Estimated gas:', estimatedGas);
        
        // Add 20% buffer to the estimated gas
        const gasWithBuffer = Math.floor(Number(estimatedGas) * 1.2);
        txData.gas = `0x${gasWithBuffer.toString(16)}`;
        console.log('Gas with buffer:', txData.gas);
      } catch (error: any) {
        console.error('Gas estimation failed. Error details:', {
          message: error.message,
          code: error.code,
          data: error.data
        });
        
        if (error.data) {
          console.error('RPC Error data:', error.data);
        }
        
        // If estimation fails, use a safe default
        txData.gas = '0x30d40'; // 200,000 gas
        console.warn('Using default gas limit due to estimation failure');
      }
      
      // Send the transaction with updated gas
      console.log('Sending transaction with final params:', txData);
      const txHash = await window.ethereum.request({
        method: 'eth_sendTransaction',
        params: [txData],
      });
      
      if (!txHash) {
        throw new Error('No transaction hash returned from MetaMask');
      }
      
      console.log('Transaction submitted, hash:', txHash);
      
      // Update UI with submission message
      const submittedMessage: ChatMessage = {
        id: submittingMessageId,
        message: `⏳ **Transaction Submitted**\n\n🔗 [View on Sei Explorer](https://sei.explorers.guru/transaction/${txHash})`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        type: 'transaction',
        txHash: txHash,
        txResult: {
          success: true,
          hash: txHash,
          status: 'pending'
        }
      };
      
      setMessages(prev => [...prev, submittedMessage]);
      
      // Show toast notification
      toast({
        title: 'Transaction Submitted',
        description: 'Your transaction has been submitted to the network.',
        action: (
          <button 
            onClick={() => window.open(`https://sei.explorers.guru/transaction/${txHash}`, '_blank')}
            className="ml-2 px-2 py-1 text-xs bg-white text-black rounded hover:bg-gray-100"
          >
            View
          </button>
        )
      });
      
      // Wait for transaction receipt
      const receipt = await waitForTransactionReceipt(txHash);
      console.log('Transaction receipt:', receipt);
      
      // Update UI with confirmation
      const successMessage: ChatMessage = {
        id: `${Date.now()}-success`,
        message: `✅ **Transaction Confirmed**\n\n🔗 [View on Sei Explorer](https://sei.explorers.guru/transaction/${txHash})`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        type: 'transaction',
        txHash: txHash,
        txResult: {
          success: receipt.status === '0x1',
          hash: txHash,
          status: receipt.status,
          details: receipt
        }
      };
      
      setMessages(prev => [
        ...prev.filter(msg => msg.id !== submittingMessageId),
        successMessage
      ]);
      
      toast({
        title: 'Transaction Confirmed',
        description: 'Your transaction has been confirmed on the network.',
        action: (
          <button 
            onClick={() => window.open(`https://sei.explorers.guru/transaction/${txHash}`, '_blank')}
            className="ml-2 px-2 py-1 text-xs bg-white text-black rounded hover:bg-gray-100"
          >
            View
          </button>
        )
      });
      
    } catch (error: any) {
      console.error('Error in handleSignAndSubmit:', error);
      
      // Update UI with error message
      const errorMessage: ChatMessage = {
        id: `${Date.now()}-error`,
        message: `❌ **Transaction Failed**\n\n${error.message || 'Unknown error occurred'}`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        type: 'error',
        txResult: {
          success: false,
          error: error.message || 'Unknown error',
          details: error
        }
      };
      
      setMessages(prev => [
        ...prev.filter(msg => msg.id !== signingMessageId && msg.id !== submittingMessageId),
        errorMessage
      ]);
      
      toast({
        title: 'Transaction Failed',
        description: error.message || 'An error occurred while processing your transaction',
        variant: 'destructive'
      });
    } finally {
      // Clear pending states
      setPendingXdr(null);
      setPendingSummary(null);
      setPendingGemini(null);
      setPendingBlend(null);
      setSigning(false);
    }
  };

  // Wallet connect/disconnect real-time feedback
  const handleWalletConnect = () => {
    toast({ title: "Wallet Connected", description: "You are now connected to your MetaMask wallet." });
  };
  const handleWalletDisconnect = () => {
    toast({ title: "Wallet Disconnected", description: "You have disconnected your MetaMask wallet." });
  };

  // Real new chat creation (client-only guard)
  // This function is now handled by handleNewChat

  // Real chat selection
  // This function is now handled by handleSelectChat

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  // Removed sidebarOpen and toggleSidebar logic

  // Add asset list for display
  const ASSET_LIST = [
    { name: "Sei", contract: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC", code: "SEI", decimals: 6 },
    { name: "Dogstar", contract: "CDYZ6I4FTABFDVWIH2RSVDVIFSJF7FMA2CTUBFHWCLPSLIGO55K4HNSN", code: "XTAR", decimals: 7 },
    { name: "USDCoin", contract: "CBBHRKEP5M3NUDRISGLJKGHDHX3DA2CN2AZBQY6WLVUJ7VNLGSKBDUCM", code: "USDC", decimals: 7 },
    { name: "Ripple", contract: "CCPOB5HBFV2MGDFHR2QOFW3Y2JS7DQVJMWL7YESGSGH4AGQWVCJIPCKE", code: "XRP", decimals: 7 },
    { name: "ArgentinePeso", contract: "CAVCOKZ5XZ5GONIP2M7QJARHZMELBVPZXVTZU5AJEJTOLNWAT5R43LPO", code: "ARST", decimals: 7 },
    { name: "Aquarius", contract: "CCXQWO33QBEUDVTWDDOYLD2SYEJSWUM6DIJUX6NDAOSXNCGK3PSIWQJG", code: "AQUA", decimals: 7 },
    { name: "EURoCoin", contract: "CA34FYW2SL7VZW5E6WIPA2NOTLGG7TNAOKQLEO5YZHVUGNRFHM4HJ7WD", code: "EURC", decimals: 7 },
    { name: "Bitcoin", contract: "CAD23PIPKXXRLZ54VKAW7IGOOM4FFW6WFZZM2XPD5VC6Q4BA3FN4F32F", code: "BTC", decimals: 7 },
    { name: "BrazilianReal", contract: "CCS2TOJEO7QIWJOM7C6PZ2AKLNDP2UJQIVKGUE6KFS5ULRCN6G7GHITY", code: "BRL", decimals: 7 },
    { name: "wunpyr", contract: "CBSC4KEC3ZFSV33LLDUBISDIO6AWWOETQOFXFVUNESZJIL47N6SDFBQP", code: "WUNP", decimals: 7 },
    { name: "wuntro", contract: "CC5BEKXQJRY7TUD5TBQT7UBOAXU7DKCKXR7BSPFO23OHFABNJCE27UZ4", code: "WUNT", decimals: 7 },
    { name: "pyrzim", contract: "CA34VPNNRRVH5FMFVXWMQVEDMTOMLZESEZ5LE4724OSBHFB5HIRRHQ7G", code: "PYRZ", decimals: 7 },
    { name: "nylfyx", contract: "CDHNUGDN5ODFN25ADDSDQIOJPQSHFLH3IBFEVMMPYNQKG5Y2UZ5MV4ZW", code: "NYLF", decimals: 7 },
  ];
  function getAssetMeta(contract:any) {
    return ASSET_LIST.find(a => a.contract === contract) || { name: contract, code: contract, decimals: 7 };
  }
  function formatAmount(amount:any, decimals:any) {
    if (!amount) return amount;
    try {
      return (Number(amount) / Math.pow(10, decimals)).toLocaleString(undefined, { maximumFractionDigits: decimals });
    } catch {
      return amount;
    }
  }

  return (
    <div className="flex min-h-screen bg-retro font-pixel">
      <Sidebar collapsible="icon" className="sidebar-retro border-r pixel-border shadow-lg">
        <SidebarHeader>
              <div className="flex items-center gap-3">
            <div className="w-10 h-10 pixel-border bg-retro flex items-center justify-center shadow-md">
                <img src="/logo.jpg" alt="Verbex AI Logo" className="w-15 h-10" />
                </div>
            {state === "expanded" && (
                <div>
                <h1 className="sidebar-title">Verbex AI</h1>
                <p className="sidebar-subtitle">Future of DeFi</p>
              </div>
            )}
            </div>
        </SidebarHeader>
        <SidebarContent>
            <Button
              onClick={handleNewChat}
            className="w-full button-retro mb-4"
            >
              <Plus className="w-4 h-4 mr-2 neon" />
            {state === "expanded" && "New Chat"}
            </Button>
          <SidebarMenu>
            <SidebarMenuItem className="sidebar-menu-item">
                          {state === "expanded" && <h3 className="text-xs font-semibold neon px-2 mb-3 uppercase tracking-wider">Recent Chats</h3>}
            </SidebarMenuItem>
          {!walletConnected && state === "expanded" && (
            <SidebarMenuItem className="sidebar-menu-item">
              <div className="px-2 py-2 text-xs neon opacity-70">
                Connect wallet to see chats
              </div>
            </SidebarMenuItem>
          )}
          {loadingThreads && state === "expanded" && (
            <SidebarMenuItem className="sidebar-menu-item">
              <div className="px-2 py-2 text-xs neon opacity-70">
                Loading chats...
          </div>
            </SidebarMenuItem>
          )}
          {walletConnected && !loadingThreads && chatThreads.length === 0 && state === "expanded" && (
            <SidebarMenuItem className="sidebar-menu-item">
              <div className="px-2 py-2 text-xs neon opacity-70">
                No chats yet. Start a conversation!
            </div>
            </SidebarMenuItem>
          )}
          {chatThreads.map((thread) => (
              <SidebarMenuItem key={thread.id} className={`sidebar-menu-item ${selectedThreadId === thread.id ? 'active' : ''}`}>
                <SidebarMenuButton
                  isActive={selectedThreadId === thread.id}
                  onClick={() => handleSelectChat(thread.id)}
                  className={`flex items-center gap-3 sidebar-menu-button transition-colors px-2 py-2 ${selectedThreadId === thread.id ? 'active' : ''}`}
                  >
                  <MessageSquare className="w-4 h-4 flex-shrink-0 neon" />
                  {state === "expanded" && <span className="truncate text-sm">{thread.title}</span>}
                  {selectedThreadId === thread.id && state === "expanded" && (
                    <Trash2 className="w-4 h-4 neon opacity-0 group-hover:opacity-100 ml-auto flex-shrink-0" onClick={() => handleDeleteChat(thread.id)} />
                    )}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
        <SidebarSeparator />
        <SidebarFooter>
          <div className="flex items-center gap-3 p-3 pixel-border bg-retro shadow-inner mt-2">
              <Avatar className="w-8 h-8">
                <AvatarFallback className="bg-retro neon text-sm">
                  <User className="w-4 h-4 neon" />
                </AvatarFallback>
              </Avatar>
            {state === "expanded" && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold neon truncate">
                  {walletConnected ? (
                    <span className="font-mono">{activeWalletAddress?.slice(0, 6)}...{activeWalletAddress?.slice(-4)}</span>
                  ) : (
                    <span className="neon">Not Connected</span>
                  )}
                </p>
                <p className="text-xs neon mt-0.5">
                  {walletConnected ? "Wallet Connected" : "Connect your wallet"}
                </p>
              </div>
            )}
              <Settings className="w-4 h-4 neon" />
          </div>
        </SidebarFooter>
      </Sidebar>
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b pixel-border bg-retro">
          <div className="flex items-center gap-3">
            <SidebarTrigger />
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 neon" />
              <h2 className="text-lg font-semibold neon">DeFi Dashboard</h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Status Indicator */}
            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-retro pixel-border">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="text-xs neon">Wallet Status</span>
            </div>
            <Dialog open={walletModalOpen} onOpenChange={setWalletModalOpen}>
              <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="neon button-retro wallet">
              <Wallet className="w-4 h-4 neon" />
            </Button>
              </DialogTrigger>
             <DialogContent className="max-w-md w-full modal-retro">
               <DialogTitle className="modal-title">
                  <VisuallyHidden>Wallet Connection</VisuallyHidden>
                </DialogTitle>
               <DialogDescription className="modal-description">
                  Connect your MetaMask wallet to interact with Web3 features. Your address and status will appear below.
                </DialogDescription>
                <MetamaskWallet 
                  onConnect={handleWalletConnect} 
                  onDisconnect={handleWalletDisconnect} 
                  onConnectAddress={(addr) => { 
                    persistWallet({ evmAddress: addr, preferredWallet: 'metamask' });
                    setWalletModalOpen(false);
                  }} 
                />
              </DialogContent>
            </Dialog>
            <Button variant="ghost" size="sm" className="neon button-retro">
              <MoreHorizontal className="w-4 h-4 neon" />
            </Button>
          </div>
        </div>
        {/* Messages */}
        <ScrollArea className="flex-1">
          <div className="p-6">
            <div className="space-y-6 max-w-4xl mx-auto">
              {(!walletConnected) ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-none pixel-border bg-retro flex items-center justify-center mx-auto mb-4">
                    <Wallet className="w-8 h-8 neon" />
                  </div>
                  <h3 className="text-xl font-semibold neon mb-2">Please connect your wallet to use the dashboard.</h3>
                  <p className="neon mb-6">Connect your wallet to access DeFi features, manage your assets, and interact with the blockchain.</p>
                </div>
              ) : !selectedThreadId && walletConnected ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-none pixel-border bg-retro flex items-center justify-center mx-auto mb-4">
                    <MessageSquare className="w-8 h-8 neon" />
                  </div>
                  <h3 className="text-xl font-semibold neon mb-2">Select a chat or start a new conversation</h3>
                  <p className="neon mb-6">
                    Choose an existing chat from the sidebar or create a new one to begin.
                  </p>
                </div>
              ) : messages.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-none pixel-border bg-retro flex items-center justify-center mx-auto mb-4">
                    <Coins className="w-8 h-8 neon" />
                  </div>
                  <h3 className="text-xl font-semibold neon mb-2">Welcome to Verbex DeFi Dashboard</h3>
                  <p className="neon mb-6">
                    Manage your assets, swap tokens, provide liquidity, and track your DeFi activity on Stellar.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto">
                    <Card 
                      className="p-4 bg-retro pixel-border hover:bg-green-900/30 cursor-pointer transition-colors"
                      onClick={() => setInput("Lend 100 SEI to the main pool")}
                    >
                      <p className="text-sm neon">💰 Lend 100 SEI to the main pool</p>
                    </Card>
                    <Card 
                      className="p-4 bg-retro pixel-border hover:bg-green-900/30 cursor-pointer transition-colors"
                      onClick={() => setInput("Swap 50 SEI for USDC using Soroswap")}
                    >
                      <p className="text-sm neon">🔄 Swap 50 SEI for USDC using Soroswap</p>
                    </Card>
                    <Card 
                      className="p-4 bg-retro pixel-border hover:bg-green-900/30 cursor-pointer transition-colors"
                      onClick={() => setInput("Add liquidity to the SEI/USDC pool on Soroswap")}
                    >
                      <p className="text-sm neon">💧 Add liquidity to the SEI/USDC pool on Soroswap</p>
                    </Card>
                    <Card 
                      className="p-4 bg-retro pixel-border hover:bg-green-900/30 cursor-pointer transition-colors"
                      onClick={() => setInput("Show me my LP positions on Soroswap")}
                    >
                      <p className="text-sm neon">📊 Show me my LP positions on Soroswap</p>
                    </Card>
                  </div>
                </div>
              )}
              {messages.map((msg: ChatMessage, i: number) => (
                <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`pixel-border p-4 max-w-[80%] ${msg.role === "user" ? "bg-retro neon ml-auto" : "bg-retro neon"}`}>
                    <div className="whitespace-pre-wrap">
                      {msg.message?.split('\n').map((line: string, lineIndex: number) => {
                        // Handle markdown-style formatting for better UX
                        let formattedLine = line;
                        
                        // Bold text **text**
                        if (formattedLine.includes('**')) {
                          const parts = formattedLine.split(/(\*\*[^*]+\*\*)/);
                          return (
                            <div key={lineIndex} className="mb-1">
                              {parts.map((part, partIndex) => {
                                if (part.startsWith('**') && part.endsWith('**')) {
                                  return <span key={partIndex} className="font-bold neon">{part.slice(2, -2)}</span>;
                                }
                                return part;
                              })}
                            </div>
                          );
                        }
                        
                        // Code blocks
                        if (formattedLine.startsWith('```')) {
                          return <div key={lineIndex} className="font-mono text-xs bg-slate-700 p-2 rounded mb-1">{line}</div>;
                        }
                        
                        // Code inline `code`
                        if (formattedLine.includes('`')) {
                          const parts = formattedLine.split(/(`[^`]+`)/);
                          return (
                            <div key={lineIndex} className="mb-1">
                              {parts.map((part, partIndex) => {
                                if (part.startsWith('`') && part.endsWith('`')) {
                                  return <code key={partIndex} className="bg-slate-700 px-1 rounded text-sm font-mono">{part.slice(1, -1)}</code>;
                                }
                                return part;
                              })}
                            </div>
                          );
                        }
                        
                        return <div key={lineIndex} className="mb-1">{line}</div>;
                      })}
                    </div>
                    {msg.timestamp && (
                      <div className="text-xs opacity-50 mt-2 neon">
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </div>
                    )}
                    {/* Show additional debug info for transaction messages if needed */}
                    {msg.type === 'transaction' && msg.geminiIntent && (
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer neon">Show Gemini Analysis</summary>
                        <pre className="mt-1 text-xs bg-slate-700 p-2 rounded overflow-auto">{JSON.stringify(msg.geminiIntent, null, 2)}</pre>
                      </details>
                    )}
                  </div>
                </div>
              ))}

              {pendingXdr && (
                <div className="flex justify-start">
                  <div className="max-w-[80%] bg-retro text-green-400 pixel-border font-pixel p-4 shadow-lg">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-3 h-3 bg-green-400 neon pixel-border animate-pulse"></div>
                      <div className="text-sm font-bold neon">Transaction Ready for Signature</div>
                    </div>
                    <div className="mb-4 p-3 bg-retro pixel-border text-green-200">
                      Please sign this transaction with your wallet.
                    </div>
                    <details className="mb-4">
                      <summary className="cursor-pointer neon text-xs hover:text-green-300">View Transaction Details</summary>
                      <div className="text-xs whitespace-pre-wrap break-all mt-2 bg-retro pixel-border p-2 text-green-300 overflow-auto max-h-32">
                        {typeof pendingXdr === 'string' ? (
                          pendingXdr
                        ) : (
                          <div>
                            <p><strong>To:</strong> {pendingXdr.to}</p>
                            {pendingXdr.value && <p><strong>Value:</strong> {pendingXdr.value}</p>}
                            {pendingXdr.data && <p><strong>Data:</strong> {pendingXdr.data.substring(0, 50)}{pendingXdr.data.length > 50 ? '...' : ''}</p>}
                            {pendingXdr.gas && <p><strong>Gas:</strong> {pendingXdr.gas}</p>}
                          </div>
                        )}
                      </div>
                    </details>
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={handleSignAndSubmit}
                        disabled={signing}
                        className="px-3 py-1 text-sm bg-green-600 hover:bg-green-700 text-white rounded"
                      >
                        {signing ? 'Signing...' : 'Sign Transaction'}
                      </button>
                      <button
                        onClick={() => setPendingXdr(null)}
                        className="px-3 py-1 text-sm bg-gray-600 hover:bg-gray-700 text-white rounded"
                      >
                        Cancel
                      </button>
                    </div>
                    {!walletConnected && (
                      <div className="mt-2 text-xs neon">
                        Please connect your MetaMask wallet to sign transactions.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl p-4 max-w-[80%] bg-retro text-green-400 border-2 border-green-500 pixel-border shadow-lg">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-green-400 neon rounded-full animate-bounce shadow-green-glow"></div>
                      <div className="w-2 h-2 bg-green-400 neon rounded-full animate-bounce shadow-green-glow" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-green-400 neon rounded-full animate-bounce shadow-green-glow" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
        {/* Input */}
        <div className="p-6 border-t pixel-border bg-retro">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
           <div className="input-area-retro">
              <Input
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={walletConnected ? (selectedThreadId ? "Try: 'Lend 100 SEI to pool', 'Swap 50 SEI for USDC using Soroswap', 'Add liquidity to SEI/USDC pool', or 'Show me my LP positions'" : "Select a chat or create a new one to start...") : "Connect your wallet to interact with Blend & Soroswap DeFi..."}
               className="input-retro"
                disabled={isLoading || !walletConnected || !selectedThreadId}
              />
             <button
                type="submit"
                disabled={isLoading || !input.trim() || !walletConnected || !selectedThreadId}
               className="send-icon-btn"
               aria-label="Send"
              >
               <Send />
             </button>
            </div>
          <div className="mt-2 text-center w-full">
              <div className="mt-2 flex flex-wrap justify-center gap-1">
                <button
                  onClick={() => setInput("Hello")}
                className="text-xs px-2 py-1 button-retro"
                >
                  Say hi
                </button>
                <button
                  onClick={() => setInput("Get pool details for CCLBPEYS3XFK65MYYXSBMOGKUI4ODN5S7SUZBGD7NALUQF64QILLX5B5")}
                className="text-xs px-2 py-1 button-retro"
                >
                  Pool data
                </button>
                <button
                  onClick={() => setInput("Swap 100 SEI for USDC using Soroswap")}
                className="text-xs px-2 py-1 button-retro"
                >
                  Soroswap swap
                </button>
                <button
                  onClick={() => setInput("Add liquidity to the SEI/USDC pool on Soroswap")}
                className="text-xs px-2 py-1 button-retro"
                >
                  Add liquidity
                </button>
                <button
                  onClick={() => setInput("What can you do?")}
                className="text-xs px-2 py-1 button-retro"
                >
                  What can you do?
                </button>
                <button
                  onClick={() => setInput("Check my SEI balance")}
                className="text-xs px-2 py-1 button-retro"
                >
                  Check balance
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
