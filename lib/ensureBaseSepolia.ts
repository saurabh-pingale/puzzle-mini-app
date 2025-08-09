import { baseSepolia } from 'wagmi/chains';

interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
}

interface WalletError {
  code: number;
  message: string;
}

function isWalletError(error: unknown): error is WalletError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error
  );
}

export async function ensureBaseSepolia(provider?: Eip1193Provider): Promise<boolean> {
  if (!provider) {
    alert('No wallet provider found. Please connect your wallet.');
    return false;
  }

  // derive hex chain id from wagmi chain object
  const desiredChainId = `0x${baseSepolia.id.toString(16)}`;

  try {
    const currentChainId = await provider.request({ method: 'eth_chainId' });
    if (currentChainId === desiredChainId) return true;

    try {
      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: desiredChainId }],
      });
      return true;
    } catch (switchError: unknown) {
      // If the chain hasn't been added, try to add it
      if (isWalletError(switchError) && switchError.code === 4902) {
        const rpcUrls = baseSepolia.rpcUrls?.default?.http ?? ['https://sepolia.base.org'];
        const blockExplorerUrl = baseSepolia.blockExplorers?.default?.url;
        const addChainParams = {
          chainId: desiredChainId,
          chainName: baseSepolia.name || 'Base Sepolia',
          nativeCurrency: baseSepolia.nativeCurrency || { name: 'Ether', symbol: 'ETH', decimals: 18 },
          rpcUrls,
          ...(blockExplorerUrl ? { blockExplorerUrls: [blockExplorerUrl] } : {}),
        };

        try {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [addChainParams],
          });
          // after adding, attempt switch again
          await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: desiredChainId }] });
          return true;
        } catch (addError: unknown) {
          console.error('wallet_addEthereumChain failed:', addError);
          alert('Please add Base Sepolia to your wallet and switch to it (user cancelled or wallet rejected adding).');
          return false;
        }
      } else if (isWalletError(switchError) && switchError.code === 4001) {
          alert('Please approve the network switch in your wallet to continue.');
        } else {
          console.error('wallet_switchEthereumChain failed:', switchError);
          alert('Could not switch network automatically. Please manually switch to Base Sepolia in your wallet.');
        }
        return false;
    }
  } catch (err: unknown) {
    console.error('Error checking chain:', err);
    return false;
  }
}