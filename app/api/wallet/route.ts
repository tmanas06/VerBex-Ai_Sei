import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest) {
	try {
		const body = await req.json()
		const { userId, stellarAddress, evmAddress, seiAddress, preferredWallet } = body || {}
		if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })
		const user = await prisma.user.upsert({
			where: { id: userId },
			update: { stellarAddress, evmAddress, seiAddress, preferredWallet },
			create: { id: userId, stellarAddress, evmAddress, seiAddress, preferredWallet },
		})
		return NextResponse.json({ success: true, user })
	} catch (e: any) {
		return NextResponse.json({ error: e.message || 'Failed to save wallet' }, { status: 400 })
	}
}

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url)
		const userId = searchParams.get('userId')
		if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })
		const user = await prisma.user.findUnique({ where: { id: userId } })
		return NextResponse.json({ user })
	} catch (e: any) {
		return NextResponse.json({ error: e.message || 'Failed to fetch wallet' }, { status: 400 })
	}
} 