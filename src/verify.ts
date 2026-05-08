import { findDeployedContract } from '@midnight-ntwrk/midnight-js-contracts';
import {
  createWallet,
  createProviders,
  getCompiledNFTContract,
  getWalletCoinPublicKeyBytes,
} from './utils.js';

export async function verify(seed: string, contractAddress: string, tokenIdStr: string) {
  console.log(`Verifying ownership of Token #${tokenIdStr}...`);
  console.log('Connecting and syncing wallet...');
  const walletCtx = await createWallet(seed);
  await walletCtx.wallet.waitForSyncedState();

  console.log('Setting up providers...');
  const providers = await createProviders(walletCtx);

  const contract = await findDeployedContract(providers, {
    contractAddress,
    compiledContract: await getCompiledNFTContract(),
  });

  const tokenId = BigInt(tokenIdStr);
  const coinPublicKeyBytes = await getWalletCoinPublicKeyBytes(walletCtx);

  console.log(`Querying owner of token #${tokenIdStr}...`);

  const tx = await (contract.callTx as any).ownerOf(tokenId);
  const owner = (tx as any).result || tx;

  const isOwner = owner &&
    owner.is_left === true &&
    owner.left &&
    owner.left.bytes &&
    owner.left.bytes.length === coinPublicKeyBytes.length &&
    (owner.left.bytes as Uint8Array).every((b: number, i: number) => b === coinPublicKeyBytes[i]);

  if (isOwner) {
    console.log(`✅ You own Token #${tokenIdStr}!`);
  } else {
    console.log(`❌ You do NOT own Token #${tokenIdStr}.`);
  }

  const uriTx = await (contract.callTx as any).tokenURI(tokenId);
  const uri = (uriTx as any).result || uriTx;
  if (uri) {
    console.log(`Token URI: ${uri}`);
  }

  await walletCtx.wallet.stop();
  return { isOwner };
}
