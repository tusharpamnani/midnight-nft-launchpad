import * as fs from 'node:fs';
import { deployContract } from '@midnight-ntwrk/midnight-js-contracts';
import {
  createWallet,
  createProviders,
  getCompiledNFTContract,
} from './utils.js';

export async function deploy(seed: string, name: string, symbol: string, maxSupply: number) {
  console.log('Connecting and syncing wallet...');
  const walletCtx = await createWallet(seed);
  await walletCtx.wallet.waitForSyncedState();

  console.log('Setting up providers...');
  const providers = await createProviders(walletCtx);

  console.log(`Deploying collection "${name}" (${symbol}) with max supply ${maxSupply}...`);
  const deployed = await deployContract(providers, {
    compiledContract: await getCompiledNFTContract(),
    args: [name, symbol, BigInt(maxSupply)],
  });

  const contractAddress = deployed.deployTxData.public.contractAddress;
  console.log('✅ Collection deployed successfully!');
  console.log(`Contract Address: ${contractAddress}`);

  const deploymentInfo = {
    contractAddress,
    name,
    symbol,
    maxSupply,
    seed,
    network: 'preprod',
    deployedAt: new Date().toISOString(),
  };

  fs.writeFileSync('deployment.json', JSON.stringify(deploymentInfo, null, 2));
  console.log('Saved to deployment.json');

  await walletCtx.wallet.stop();
}
