'use client';
import { useState, useCallback, useEffect } from 'react';
import { CollectionInfo, NFTInfo } from '../types/nft';
import { createUnprovenCallTx, submitTxAsync } from '@midnight-ntwrk/midnight-js-contracts';
import { getCompiledNFTContract, getContractLedger } from '../lib/contracts';

function coinPublicKeyToBytes(api: any): Uint8Array {
  const pk = api?.getCoinPublicKey?.() || '';
  const hex = typeof pk === 'string' ? pk : Array.from(pk).map((b: number) => b.toString(16).padStart(2, '0')).join('');
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function formatOwner(either: any): string {
  if (!either) return '—';
  const bytes = either.is_left ? either.left?.bytes : either.right?.bytes;
  if (!bytes) return '—';
  return '0x' + Array.from(bytes).map((b: number) => b.toString(16).padStart(2, '0')).join('');
}

function makeEitherLeft(bytes: Uint8Array) {
  return {
    is_left: true,
    left: { bytes },
    right: { bytes: new Uint8Array(32) },
  };
}

async function waitForDeployment(
  publicDataProvider: any,
  contractAddress: string,
  pollIntervalMs: number = 2000,
  maxAttempts: number = 30,
): Promise<any> {
  for (let i = 0; i < maxAttempts; i++) {
    const state = await publicDataProvider.queryContractState(contractAddress);
    if (state && state.data) return state;
    await new Promise(r => setTimeout(r, pollIntervalMs));
  }
  throw new Error(`Contract state not available after ${maxAttempts * pollIntervalMs}ms at ${contractAddress}`);
}

async function waitForIndexer(
  publicDataProvider: any,
  contractAddress: string,
  pollIntervalMs: number = 2000,
  maxAttempts: number = 30,
): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    const state = await publicDataProvider.queryContractState(contractAddress);
    if (state && state.data) return;
    await new Promise(r => setTimeout(r, pollIntervalMs));
  }
}

async function waitForStateChange(
  publicDataProvider: any,
  contractAddress: string,
  previousSupply: bigint,
  pollIntervalMs: number = 2000,
  maxAttempts: number = 30,
): Promise<void> {
  const ledger = await getContractLedger();
  for (let i = 0; i < maxAttempts; i++) {
    const state = await publicDataProvider.queryContractState(contractAddress);
    if (state && state.data) {
      const ls = ledger(state.data);
      if (ls.currentSupply > previousSupply) return;
    }
    await new Promise(r => setTimeout(r, pollIntervalMs));
  }
  throw new Error(`State did not change after ${maxAttempts * pollIntervalMs}ms at ${contractAddress}`);
}

export function useLaunchpad() {
  const [collections, setCollections] = useState<CollectionInfo[]>([]);
  const [userNfts, setUserNfts] = useState<NFTInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const colRes = await fetch('/api/midnight?action=collections');
      if (colRes.ok) {
        const data = await colRes.json();
        setCollections(Array.isArray(data) ? data : data.collections || []);
      }
    } catch (e) {
      console.error('Error fetching data:', e);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const createCollection = useCallback(async (session: any, name: string, description: string, maxSupply: number) => {
    setIsLoading(true);
    try {
      if (!session) return { success: false, error: 'No wallet session' };

      const compiledContract = await getCompiledNFTContract();

      const { createUnprovenDeployTx } = await import('@midnight-ntwrk/midnight-js-contracts');
      const { sampleSigningKey } = await import('@midnight-ntwrk/compact-runtime');

      const deployTxData = await createUnprovenDeployTx(
        {
          zkConfigProvider: session.providers.zkConfigProvider,
          walletProvider: session.providers.walletProvider,
        },
        {
          compiledContract,
          args: [name, description, BigInt(maxSupply)],
          signingKey: sampleSigningKey(),
        },
      );

      const txId = await submitTxAsync(session.providers, {
        unprovenTx: deployTxData.private.unprovenTx,
      });

      await waitForDeployment(session.providers.publicDataProvider, deployTxData.public.contractAddress);

      await session.providers.privateStateProvider.setContractAddress(deployTxData.public.contractAddress);
      await session.providers.privateStateProvider.setSigningKey(
        deployTxData.public.contractAddress,
        deployTxData.private.signingKey,
      );

      await fetch('/api/midnight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add-collection',
          address: deployTxData.public.contractAddress,
          name, description, maxSupply,
        })
      });

      await fetchData();
      return { success: true, contractAddress: deployTxData.public.contractAddress };
    } catch (e: any) {
      console.error('Error creating collection:', e);
      return { success: false, error: e.message };
    } finally {
      setIsLoading(false);
    }
  }, [fetchData]);

  const mint = useCallback(async (session: any, collectionAddress: string, tokenURI: string, tokenId?: bigint) => {
    setIsLoading(true);
    try {
      if (!session?.api) return { success: false, error: 'No wallet session' };

      const compiledContract = await getCompiledNFTContract();
      const pkBytes = coinPublicKeyToBytes(session.providers.walletProvider);
      const toAddress = makeEitherLeft(pkBytes);

      const queryState = await session.providers.publicDataProvider.queryContractState(collectionAddress);
      if (!queryState || !queryState.data) {
        throw new Error(`Cannot read contract state at ${collectionAddress}. The indexer may not have indexed this contract yet, or the address is incorrect. Try again in a few seconds.`);
      }
      const ledger = await getContractLedger();
      const ledgerState = ledger(queryState.data);
      const previousSupply = ledgerState.currentSupply;
      const nextTokenId = tokenId ?? (previousSupply + 1n);

      const callTxData = await createUnprovenCallTx(session.providers, {
        compiledContract,
        contractAddress: collectionAddress,
        circuitId: 'mint',
        args: [toAddress, nextTokenId, tokenURI],
      });

      const txId = await submitTxAsync(session.providers, {
        unprovenTx: callTxData.private.unprovenTx,
        circuitId: 'mint',
      });

      await waitForStateChange(session.providers.publicDataProvider, collectionAddress, previousSupply);

      const newNft: NFTInfo = {
        id: nextTokenId.toString(),
        tokenURI,
        owner: formatOwner(toAddress),
        collectionAddress,
      };
      setUserNfts(prev => [...prev.filter(n => n.id !== newNft.id || n.collectionAddress !== collectionAddress), newNft]);

      await fetchData();
      setIsLoading(false);
      return { success: true, txId, tokenId: nextTokenId.toString() };
    } catch (e: any) {
      console.error('[mint] Error:', e);
      setIsLoading(false);
      return { success: false, error: e.message };
    }
  }, [fetchData]);

  const transfer = useCallback(async (session: any, collectionAddress: string, tokenId: string, recipient: string) => {
    setIsLoading(true);
    try {
      const compiledContract = await getCompiledNFTContract();
      const pkBytes = coinPublicKeyToBytes(session.providers.walletProvider);
      const fromAddress = makeEitherLeft(pkBytes);

      const recipientBytes = new Uint8Array(32);
      try {
        const cleanAddr = recipient.replace('0x', '');
        const pairs = cleanAddr.match(/.{2}/g);
        if (pairs) {
          const buf = new Uint8Array(pairs.map((b: string) => parseInt(b, 16))).slice(0, 32);
          recipientBytes.set(buf);
        }
      } catch (e) {
        throw new Error('Invalid recipient address format');
      }
      const toAddress = makeEitherLeft(recipientBytes);

      const callTxData = await createUnprovenCallTx(session.providers, {
        compiledContract,
        contractAddress: collectionAddress,
        circuitId: 'transfer',
        args: [fromAddress, toAddress, BigInt(tokenId)],
      });

      const txId = await submitTxAsync(session.providers, {
        unprovenTx: callTxData.private.unprovenTx,
        circuitId: 'transfer',
      });

      await waitForIndexer(session.providers.publicDataProvider, collectionAddress);
      await fetchData();
      return { success: true, txId };
    } catch (e: any) {
      console.error('Error transferring:', e);
      return { success: false, error: e.message };
    } finally {
      setIsLoading(false);
    }
  }, [fetchData]);

  const fetchTokenOwner = useCallback(async (session: any, collectionAddress: string, tokenId: string) => {
    try {
      const compiledContract = await getCompiledNFTContract();
      const { findDeployedContract } = await import('@midnight-ntwrk/midnight-js-contracts');
      const contract = await findDeployedContract(session.providers, {
        contractAddress: collectionAddress,
        compiledContract,
      });

      const owner = await contract.callTx.ownerOf(BigInt(tokenId));
      return owner;
    } catch (e: any) {
      console.error('Error fetching owner:', e);
      return null;
    }
  }, []);

  const loadCollectionNFTs = useCallback(async (session: any, collectionAddress: string) => {
    try {
      const compiledContract = await getCompiledNFTContract();
      const { findDeployedContract } = await import('@midnight-ntwrk/midnight-js-contracts');
      const contract = await findDeployedContract(session.providers, {
        contractAddress: collectionAddress,
        compiledContract,
      });

      const queryState = await session.providers.publicDataProvider.queryContractState(collectionAddress);
      if (!queryState || !queryState.data) {
        setUserNfts([]);
        return;
      }
      const ledger = await getContractLedger();
      const ledgerState = ledger(queryState.data);
      const supply = Number(ledgerState.currentSupply);

      const tokens: NFTInfo[] = [];
      for (let i = 1; i <= supply; i++) {
        try {
          const uri = await contract.callTx.tokenURI(BigInt(i));
          const owner = await contract.callTx.ownerOf(BigInt(i));
          tokens.push({
            id: String(i),
            tokenURI: String(uri),
            owner: formatOwner(owner),
            collectionAddress,
          });
        } catch (e) {
          console.error(`Error loading token ${i}:`, e);
        }
      }
      setUserNfts(tokens);
    } catch (e: any) {
      console.error('Error loading collection NFTs:', e);
      setUserNfts([]);
    }
  }, []);

  return {
    collections,
    userNfts,
    createCollection,
    mint,
    transfer,
    fetchTokenOwner,
    loadCollectionNFTs,
    isLoading,
    refreshData: fetchData,
  };
}
