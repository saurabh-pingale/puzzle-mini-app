import { NextResponse } from 'next/server';
import { encodeFunctionData } from 'viem';
import { ERC721_MINT_ABI } from '@/lib/abi';

export async function POST(req: Request) {
    try {
        const { untrustedData } = await req.json();
        const recipientAddress = untrustedData.address;

        if (!recipientAddress) {
            return new NextResponse('Address not found.', { status: 400 });
        }
        
        const metadataURI = process.env.NFT_METADATA_URI!;

        const data = encodeFunctionData({
            abi: ERC721_MINT_ABI,
            functionName: 'safeMint',
            args: [recipientAddress, metadataURI],
        });

        const txData = {
            chainId: `eip155:${process.env.CHAIN_ID || 84532}`,
            method: 'eth_sendTransaction',
            params: [
                {
                    abi: ERC721_MINT_ABI,
                    from: recipientAddress,
                    to: process.env.NFT_CONTRACT_ADDRESS as `0x${string}`,
                    data,
                },
            ],
        };

        return NextResponse.json(txData);

    } catch (error) {
        console.error('Minting transaction error:', error);
        return new NextResponse('Error preparing transaction.', { status: 500 });
    }
}