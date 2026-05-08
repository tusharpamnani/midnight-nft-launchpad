import crypto from 'node:crypto';
import { deployContract } from '@midnight-ntwrk/midnight-js-contracts';
import {
  createWallet,
  createProviders,
  getCompiledNFTContract,
} from './utils.js';
import { addCollection } from './state.js';

export async function createCollection(
  seed: string,
  name: string,
  description: string,
  maxSupply: number
) {
  const walletCtx = await createWallet(seed);
  await walletCtx.wallet.waitForSyncedState();
  const walletAddressString = walletCtx.unshieldedKeystore.getBech32Address().toString();

  const providers = await createProviders(walletCtx);

  console.log(`Deploying collection "${name}"...`);

  const deployed = await deployContract(providers, {
    compiledContract: await getCompiledNFTContract(),
    args: [name, description, BigInt(maxSupply)]
  });

  console.log(`✅ Collection deployed at: ${deployed.deployTxData.public.contractAddress}`);

  addCollection({
    id: crypto.randomUUID(),
    name,
    description,
    maxSupply,
    contractAddress: deployed.deployTxData.public.contractAddress,
    creatorAddress: walletAddressString,
    createdAt: new Date().toISOString()
  });

  await walletCtx.wallet.stop();
  return deployed.deployTxData.public.contractAddress;
}
