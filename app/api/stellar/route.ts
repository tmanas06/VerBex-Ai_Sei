import { NextRequest, NextResponse } from 'next/server';
import { Transaction, Networks, Horizon, xdr } from '@stellar/stellar-sdk';

// Configure network settings
const NETWORK_PASSPHRASE = process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'TESTNET' 
  ? 'Test SDF Network ; September 2015' 
  : 'Public Global Stellar Network ; September 2015';

const HORIZON_URL = process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'TESTNET'
  ? 'https://horizon-testnet.stellar.org'
  : 'https://horizon.stellar.org';

export async function POST(req: NextRequest) {
  try {
    const { signedXdr } = await req.json();
    
    if (!signedXdr) {
      return NextResponse.json({ 
        success: false,
        error: 'signedXdr is required' 
      }, { status: 400 });
    }
    
    // Initialize Stellar server
    const server = new Horizon.Server(HORIZON_URL);
    
    // Parse the signed transaction
    const transaction = new Transaction(signedXdr, NETWORK_PASSPHRASE);
    const txHash = transaction.hash().toString('hex');
    
    console.log(`[Stellar API] Submitting transaction to ${HORIZON_URL}:`, {
      txHash,
      source: transaction.source,
      operations: transaction.operations.length,
      fee: transaction.fee,
      networkPassphrase: NETWORK_PASSPHRASE
    });
    
    // Submit to Stellar network
    const result = await server.submitTransaction(transaction);
    
    console.log(`[Stellar API] Transaction submitted successfully:`, {
      hash: result.hash,
      ledger: result.ledger,
      success: result.successful
    });
    
    return NextResponse.json({
      success: true,
      hash: result.hash,
      ledger: result.ledger,
      result: result,
      message: 'Transaction submitted successfully!'
    });
    
  } catch (error: any) {
    console.error('Stellar submission error:', error);
    
    let errorMessage = error.message || 'Transaction failed';
    let errorDetails: any = null;
    
    // Handle Stellar SDK errors
    if (error.response) {
      // Horizon error
      const { data } = error.response;
      if (data) {
        errorMessage = data.detail || data.title || 'Transaction failed';
        if (data.extras?.result_codes) {
          const { transaction: txCode, operations = [] } = data.extras.result_codes;
          errorMessage += ` (${txCode})`;
          if (operations.length > 0) {
            errorMessage += ` [${operations.join(', ')}]`;
          }
        }
        errorDetails = data;
      }
    } else if (error.message?.includes('Invalid XDR')) {
      errorMessage = 'Invalid transaction XDR';
    } else if (error.message?.includes('Network mismatch')) {
      errorMessage = 'Network passphrase does not match transaction';
    }
    
    return NextResponse.json({
      success: false,
      error: errorMessage,
      details: errorDetails || error.toString()
    }, { 
      status: 400 
    });
  }
}