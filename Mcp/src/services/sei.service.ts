export type SeiNetwork = 'testnet' | 'mainnet';

export interface SeiTxLike {
	status: 'NEEDS_SIGNATURE' | 'SUCCESS' | 'ERROR';
	seiSignDoc?: Record<string, any>;
	txHash?: string;
	summary?: string;
	error?: string;
}

export interface SwapParams {
	userAddress: string;
	fromAsset: string;
	toAsset: string;
	amount: string; // human string
	slippageBps?: number;
	network?: SeiNetwork;
}

export interface BridgeParams {
	fromChain: 'stellar' | 'sei';
	toChain: 'stellar' | 'sei';
	userAddress: string; // destination user address on target chain
	asset: string;
	amount: string;
	bridgeProvider?: 'axelar' | 'skip' | 'wormhole' | 'native';
	network?: SeiNetwork;
}

export interface StakeParams {
	userAddress: string;
	validatorAddress: string;
	amount: string;
	network?: SeiNetwork;
}

export interface UnstakeParams {
	userAddress: string;
	validatorAddress: string;
	amount: string;
	network?: SeiNetwork;
}

export interface LiquidStakeParams {
	userAddress: string;
	amount: string;
	protocol?: 'stride' | 'pstake' | 'quicksilver' | 'other';
	network?: SeiNetwork;
}

export class SeiService {
	public currentNetwork: SeiNetwork = 'testnet';
	private restUrl: string;
	private evmRpcUrl: string;

	constructor(restUrl?: string, network: SeiNetwork = 'testnet') {
		this.currentNetwork = network;
		// Default to official SEI testnet REST endpoint if not provided via env
		this.restUrl = restUrl || process.env.SEI_REST_URL || 'https://rest.atlantic-2.seinetwork.io';
		// Default EVM RPC for MetaMask compatibility
		this.evmRpcUrl = process.env.SEI_EVM_RPC_URL || 'https://evm-rpc-testnet.sei-apis.com';
	}

	public switchNetwork(network: SeiNetwork, restUrl?: string) {
		this.currentNetwork = network;
		if (restUrl) this.restUrl = restUrl;
	}

	// --- Core DeFi Ops ---
	public async swap(params: SwapParams): Promise<SeiTxLike> {
		// In a full implementation, build a Cosmos signDoc for the Sei DEX router
		return {
			status: 'NEEDS_SIGNATURE',
			seiSignDoc: {
				chain_id: this.currentNetwork === 'mainnet' ? 'pacific-1' : 'atlantic-2',
				account_number: '0',
				sequence: '0',
				fee: { amount: [{ denom: 'usei', amount: '2000' }], gas: '300000' },
				msgs: [
					{
						type: 'sei/dex/MsgPlaceOrders',
						value: {
							creator: params.userAddress,
							orders: [
								{
									price: '0',
									quantity: params.amount,
									asset_denom: params.fromAsset,
									price_denom: params.toAsset,
									position_direction: 'LONG',
									order_type: 'MARKET',
									leverage: '1'
								}
							]
						}
					}
				],
				memo: `Swap ${params.amount} ${params.fromAsset}→${params.toAsset} on SEI`,
			},
			summary: `Prepare SEI swap from ${params.fromAsset} to ${params.toAsset} for ${params.amount}`,
		};
	}

	public async bridge(params: BridgeParams): Promise<SeiTxLike> {
		// Bridge is multi-chain. We return an orchestration hint; actual bridging will be handled by provider SDK/APIs client-side or via a server worker.
		return {
			status: 'NEEDS_SIGNATURE',
			seiSignDoc: {
				chain_id: this.currentNetwork === 'mainnet' ? 'pacific-1' : 'atlantic-2',
				account_number: '0',
				sequence: '0',
				fee: { amount: [{ denom: 'usei', amount: '2000' }], gas: '300000' },
				msgs: [
					{
						type: 'sei/bridge/MsgBridge',
						value: {
							sender: params.userAddress,
							amount: params.amount,
							asset: params.asset,
							destination_chain: params.toChain,
							destination_address: params.userAddress,
						},
					},
				],
				memo: `Bridge ${params.amount} ${params.asset} from ${params.fromChain} to ${params.toChain}`,
			},
			summary: `Bridge ${params.amount} ${params.asset} from ${params.fromChain} to ${params.toChain} via ${params.bridgeProvider || 'axelar'}`,
		};
	}

	public async stake(params: StakeParams): Promise<SeiTxLike> {
		return {
			status: 'NEEDS_SIGNATURE',
			seiSignDoc: {
				chain_id: this.currentNetwork === 'mainnet' ? 'pacific-1' : 'atlantic-2',
				account_number: '0',
				sequence: '0',
				fee: { amount: [{ denom: 'usei', amount: '2000' }], gas: '200000' },
				msgs: [
					{
						type: 'cosmos/staking/v1beta1/MsgDelegate',
						value: {
							delegator_address: params.userAddress,
							validator_address: params.validatorAddress,
							amount: { denom: 'usei', amount: params.amount },
						},
					},
				],
				memo: `Stake ${params.amount} usei to ${params.validatorAddress}`,
			},
			summary: `Prepare SEI stake of ${params.amount} usei to ${params.validatorAddress}`,
		};
	}

	public async unstake(params: UnstakeParams): Promise<SeiTxLike> {
		return {
			status: 'NEEDS_SIGNATURE',
			seiSignDoc: {
				chain_id: this.currentNetwork === 'mainnet' ? 'pacific-1' : 'atlantic-2',
				account_number: '0',
				sequence: '0',
				fee: { amount: [{ denom: 'usei', amount: '2000' }], gas: '200000' },
				msgs: [
					{
						type: 'cosmos/staking/v1beta1/MsgUndelegate',
						value: {
							delegator_address: params.userAddress,
							validator_address: params.validatorAddress,
							amount: { denom: 'usei', amount: params.amount },
						},
					},
				],
				memo: `Unstake ${params.amount} usei from ${params.validatorAddress}`,
			},
			summary: `Prepare SEI unstake of ${params.amount} usei from ${params.validatorAddress}`,
		};
	}

	public async liquidStake(params: LiquidStakeParams): Promise<SeiTxLike> {
		return {
			status: 'NEEDS_SIGNATURE',
			seiSignDoc: {
				chain_id: this.currentNetwork === 'mainnet' ? 'pacific-1' : 'atlantic-2',
				account_number: '0',
				sequence: '0',
				fee: { amount: [{ denom: 'usei', amount: '2000' }], gas: '300000' },
				msgs: [
					{
						type: 'sei/liquidstake/MsgLiquidStake',
						value: {
							sender: params.userAddress,
							amount: params.amount,
							protocol: params.protocol || 'stride',
						},
					},
				],
				memo: `Liquid stake ${params.amount} usei via ${params.protocol || 'stride'}`,
			},
			summary: `Liquid stake ${params.amount} usei via ${params.protocol || 'stride'}`,
		};
	}

	// --- Read helpers (server-safe; implement via REST when configured) ---
	public async getUserTokenBalances(userAddress: string): Promise<Record<string, string>> {
		if (!userAddress) return {};
		
		// Check if it's an EVM address (0x...) or Cosmos address (sei...)
		const isEvmAddress = userAddress.startsWith('0x');
		
		if (isEvmAddress) {
			// Use EVM RPC for MetaMask addresses
			return this.getEvmBalances(userAddress);
		} else {
			// Use Cosmos REST for bech32 addresses
			return this.getCosmosBalances(userAddress);
		}
	}
	
	private async getEvmBalances(userAddress: string): Promise<Record<string, string>> {
		try {
			// Get native SEI balance
			const balanceRes = await fetch(this.evmRpcUrl, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					jsonrpc: '2.0',
					method: 'eth_getBalance',
					params: [userAddress, 'latest'],
					id: 1
				})
			});
			
			if (!balanceRes.ok) return {};
			
			const balanceData = await balanceRes.json();
			const weiBalance = balanceData?.result || '0';
			const seiBalance = (parseInt(weiBalance, 16) / 1e18).toString();
			
			// For now, return just the native SEI balance
			// TODO: Add ERC-20 token balance fetching
			return {
				'SEI': seiBalance,
				'native': seiBalance
			};
		} catch (e) {
			return {};
		}
	}
	
	private async getCosmosBalances(userAddress: string): Promise<Record<string, string>> {
		if (!this.restUrl) return {};
		
		try {
			const res = await fetch(`${this.restUrl}/cosmos/bank/v1beta1/balances/${userAddress}?pagination.limit=1000`, { cache: 'no-store' as any });
			if (!res.ok) return {};
			
			const json = await res.json();
			const balances: Array<{ denom: string; amount: string }> = json?.balances || [];
			const normalized: Record<string, string> = {};
			
			for (const b of balances) {
				const denom = b.denom || '';
				const amountStr = b.amount || '0';
				// Convert micro denoms to human where applicable (assume 6 decimals for Cosmos-style u* denoms)
				if (denom.startsWith('u') && denom.length > 1) {
					const symbol = denom.slice(1).toUpperCase();
					const human = (Number(amountStr) / 1_000_000).toString();
					normalized[symbol] = human;
					if (denom === 'usei') {
						normalized['native'] = human;
					}
				} else {
					normalized[denom.toUpperCase()] = amountStr;
				}
			}
			return normalized;
		} catch (e) {
			return {};
		}
	}

	public async getPrice(params: { asset: string; vsAsset?: string }): Promise<{ price?: string; note?: string }> {
		// Mock prices for SEI testnet
		const prices: Record<string, string> = {
			'usei': '1.00', // 1 SEI = $1.00
			'usdc': '1.00', // 1 USDC = $1.00
			'uatom': '8.50', // 1 ATOM = $8.50
		};
		
		const vsAsset = params.vsAsset || 'usdc';
		const price = prices[params.asset];
		
		if (price) {
			return { price: `${price} ${vsAsset}` };
		}
		
		return { note: 'Price not available for this asset' };
	}

	public async getAvailablePools(): Promise<Array<{ id: string; tokenA: string; tokenB: string }>> {
		// Mock SEI testnet pools
		return [
			{ id: 'sei-usdc-pool', tokenA: 'usei', tokenB: 'usdc' },
			{ id: 'sei-atom-pool', tokenA: 'usei', tokenB: 'uatom' },
			{ id: 'usdc-atom-pool', tokenA: 'usdc', tokenB: 'uatom' },
		];
	}
} 