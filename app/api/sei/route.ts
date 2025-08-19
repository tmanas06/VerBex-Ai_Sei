import { NextRequest, NextResponse } from 'next/server'
import { SeiService } from '@/Mcp/src/services/sei.service'

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url)
		const address = searchParams.get('address') || ''
		if (!address) return NextResponse.json({ error: 'address required' }, { status: 400 })
		
		const sei = new SeiService()
		const balances = await sei.getUserTokenBalances(address)
		return NextResponse.json({ success: true, balances })
	} catch (e: any) {
		return NextResponse.json({ success: false, error: e.message || 'Failed to fetch balances' }, { status: 500 })
	}
}

export async function POST(req: NextRequest) {
	try {
		const body = await req.json()
		if (!body) {
			return NextResponse.json({ error: 'Missing body' }, { status: 400 })
		}
		return NextResponse.json({ success: true, received: body })
	} catch (e: any) {
		return NextResponse.json({ success: false, error: e.message || 'Bad request' }, { status: 400 })
	}
} 