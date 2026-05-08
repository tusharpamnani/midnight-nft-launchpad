import { findDeployedContract } from '@midnight-ntwrk/midnight-js-contracts';
import {
  createWallet,
  createProviders,
  getCompiledNFTContract,
  getWalletCoinPublicKeyBytes,
  makeEitherLeft,
} from './utils.js';
import { Buffer } from 'buffer';

export async function transfer(seed: string, contractAddress: string, tokenIdStr: string, recipientAddress: string) {
  console.log(`Transferring Token #${tokenIdStr} to ${recipientAddress}...`);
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
  const fromAddress = makeEitherLeft(coinPublicKeyBytes);

  const recipientBytes = new Uint8Array(32);
  try {
    const cleanAddr = recipientAddress.replace('0x', '');
    const buf = Buffer.from(cleanAddr, 'hex').slice(0, 32);
    recipientBytes.set(buf);
  } catch (e) {
    throw new Error(`Invalid recipient address: ${recipientAddress}`);
  }
  const toAddress = makeEitherLeft(recipientBytes);

  const tokenId = BigInt(tokenIdStr);

  console.log('Submitting transfer transaction...');
  const tx = await contract.callTx.transfer(fromAddress, toAddress, tokenId);

  console.log(`✅ Transferred successfully!`);
  console.log(`Transaction: ${tx.public.txId}`);

  await walletCtx.wallet.stop();
}
