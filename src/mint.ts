import { findDeployedContract } from '@midnight-ntwrk/midnight-js-contracts';
import {
  createWallet,
  createProviders,
  getCompiledNFTContract,
  getWalletCoinPublicKeyBytes,
  makeEitherLeft,
} from './utils.js';

export async function mint(seed: string, contractAddress: string, tokenURI: string) {
  console.log('Connecting and syncing wallet...');
  const walletCtx = await createWallet(seed);
  await walletCtx.wallet.waitForSyncedState();

  console.log('Setting up providers...');
  const providers = await createProviders(walletCtx);

  const contract = await findDeployedContract(providers, {
    contractAddress,
    compiledContract: await getCompiledNFTContract(),
  });

  const coinPublicKeyBytes = await getWalletCoinPublicKeyBytes(walletCtx);
  const toAddress = makeEitherLeft(coinPublicKeyBytes);

  const state = await providers.publicDataProvider.queryContractState(contractAddress);
  if (!state || !state.data) {
    throw new Error(`Cannot read contract state at ${contractAddress}. Verify the address and that the indexer is synced.`);
  }
  const contractModule = await import('../contracts/managed/collection/contract/index.js');
  const ledgerState = contractModule.ledger(state.data);

  const tokenId = ledgerState.currentSupply + 1n;

  console.log(`Minting NFT #${tokenId} with URI: ${tokenURI}...`);

  const tx = await contract.callTx.mint(toAddress, tokenId, tokenURI);

  console.log(`✅ Minted successfully!`);
  console.log(`Transaction: ${tx.public.txId}`);
  console.log(`Token ID: ${tokenId}`);

  await walletCtx.wallet.stop();
  return { tokenId: tokenId.toString(), txId: tx.public.txId };
}
