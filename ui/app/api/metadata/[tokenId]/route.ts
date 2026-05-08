import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, existsSync } from 'fs';
import path from 'path';

const STATE_FILE = path.join(process.cwd(), '..', 'local-state.json');

export async function GET(
  _req: NextRequest,
  { params }: { params: { tokenId: string } }
) {
  try {
    if (!existsSync(STATE_FILE)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const state = JSON.parse(readFileSync(STATE_FILE, 'utf-8'));

    return NextResponse.json({
      name: `NFT #${params.tokenId}`,
      description: `Minted on Midnight Network using OZ NonFungibleToken standard`,
      image: '/nft-sample.png',
      attributes: [
        { trait_type: "Standard", value: "OZ NonFungibleToken" },
        { trait_type: "Network", value: "Midnight" },
      ],
    });
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
}
