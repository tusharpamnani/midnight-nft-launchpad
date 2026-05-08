import 'dotenv/config';
import * as fs from 'node:fs';
import { deploy } from './deploy.js';
import { mint } from './mint.js';
import { transfer } from './transfer.js';
import { verify } from './verify.js';
import { getCollections } from './state.js';
import { ensureCompiledArtifacts } from './check-artifacts.js';

function getDeployment() {
  if (!fs.existsSync('deployment.json')) {
    console.error('No deployment.json found! Run `deploy` first.');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync('deployment.json', 'utf-8'));
}

async function main() {
  ensureCompiledArtifacts();

  const args = process.argv.slice(2);
  const command = args[0];

  if (!command) {
    console.log(`
Midnight NFT CLI (OZ NonFungibleToken)

Usage:
  npm run cli -- <command> [args]

Commands:
  deploy <name> <symbol> <maxSupply>   Deploy a new NFT collection
  mint <address> <tokenURI>            Mint an NFT in a collection
  transfer <address> <id> <recipient>  Transfer NFT <id> to recipient <address>
  balance                              Show deployed collections
  verify <address> <id>                Check ownership of NFT <id> on-chain
    `);
    process.exit(0);
  }

  if (!process.env.PRIVATE_STATE_PASSWORD) {
    process.env.PRIVATE_STATE_PASSWORD = 'Str0ng!MidnightLocal';
  }

  try {
    switch (command) {
      case 'deploy': {
        const seed = process.env.WALLET_SEED || '0000000000000000000000000000000000000000000000000000000000000000';
        const name = args[1] || 'My Collection';
        const symbol = args[2] || 'NFT';
        const maxSupply = parseInt(args[3]) || 10000;
        console.log(`Using seed starting with ${seed.substring(0, 4)}...`);
        await deploy(seed, name, symbol, maxSupply);
        break;
      }

      case 'mint': {
        const deployment = getDeployment();
        const address = args[1] || deployment.contractAddress;
        const tokenURI = args.slice(2).join(' ');
        if (!tokenURI) throw new Error("tokenURI is required. Usage: mint <address> <tokenURI>");
        await mint(deployment.seed, address, tokenURI);
        break;
      }

      case 'transfer': {
        const deployment = getDeployment();
        const address = args[1] || deployment.contractAddress;
        const tokenId = args[2];
        const recipient = args[3];
        if (!tokenId || !recipient) throw new Error("TokenId and recipient address are required");
        await transfer(deployment.seed, address, tokenId, recipient);
        break;
      }

      case 'balance': {
        const collections = getCollections();
        console.log('\nDeployed Collections:');
        console.log('──────────────────────────────────────────────────');
        for (const col of collections) {
          console.log(`Name: ${col.name}`);
          console.log(`Address: ${col.contractAddress}`);
          console.log(`Max Supply: ${col.maxSupply}`);
          console.log('──────────────────────────────────────────────────');
        }
        if (collections.length === 0) {
          console.log('No collections found.');
        }
        break;
      }

      case 'verify': {
        const deployment = getDeployment();
        const address = args[1] || deployment.contractAddress;
        const tokenId = args[2];
        if (!tokenId) throw new Error("TokenId is required");
        await verify(deployment.seed, address, tokenId);
        break;
      }

      default:
        console.error(`Unknown command: ${command}`);
        process.exit(1);
    }
  } catch (error) {
    console.error('❌ Error executing command:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

main();
