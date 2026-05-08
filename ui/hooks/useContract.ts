'use client';
import { useState, useCallback, useEffect } from 'react';
import { DeploymentInfo } from '../types/nft';
import { createUnprovenDeployTx, submitTxAsync } from '@midnight-ntwrk/midnight-js-contracts';
import { sampleSigningKey } from '@midnight-ntwrk/compact-runtime';
import { getCompiledNFTContract } from '../lib/contracts';

export function useContract() {
  const [deployment, setDeployment] = useState<DeploymentInfo | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [isDeploying, setIsDeploying] = useState(false);

  const fetchDeploymentState = useCallback(async () => {
    try {
      const res = await fetch('/api/deployment');
      if (res.ok) {
        const info = await res.json();
        if (info && info.contractAddress) {
          setDeployment(info);
        } else {
          setDeployment(null);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    fetchDeploymentState();
  }, [fetchDeploymentState]);

  const addLog = useCallback((msg: string) => {
    setLog(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 50));
  }, []);

  const deploy = useCallback(async (session: any, name: string, symbol: string, maxSupply: number) => {
    setIsDeploying(true);
    addLog('Starting collection deployment from your wallet...');

    try {
      addLog('Generating ZK proof and submitting to network...');

      const compiledContract = await getCompiledNFTContract();

      const deployTxData = await createUnprovenDeployTx(
        {
          zkConfigProvider: session.providers.zkConfigProvider,
          walletProvider: session.providers.walletProvider,
        },
        {
          compiledContract,
          args: [name, symbol, BigInt(maxSupply)],
          signingKey: sampleSigningKey(),
        },
      );

      addLog(`Contract address: ${deployTxData.public.contractAddress}`);

      const txId = await submitTxAsync(
        session.providers,
        {
          unprovenTx: deployTxData.private.unprovenTx,
        },
      );

      await session.providers.privateStateProvider.setContractAddress(deployTxData.public.contractAddress);
      await session.providers.privateStateProvider.setSigningKey(
        deployTxData.public.contractAddress,
        deployTxData.private.signingKey,
      );

      await fetch('/api/deployment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractAddress: deployTxData.public.contractAddress,
          name,
          symbol,
          maxSupply,
          network: 'preprod'
        })
      });

      addLog(`Deployment complete! TxID: ${txId}`);
      addLog('Collection deployed! 🎉');

      await fetchDeploymentState();
      return deployTxData.public.contractAddress;
    } catch (e: any) {
      addLog(`Error: ${e.message}`);
      throw e;
    } finally {
      setIsDeploying(false);
    }
  }, [addLog, fetchDeploymentState]);

  return {
    deployment,
    deploy,
    log,
    addLog,
    isDeploying,
    refreshDeployment: fetchDeploymentState,
  };
}
