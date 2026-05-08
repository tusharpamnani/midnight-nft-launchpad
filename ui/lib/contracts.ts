import { CompiledContract } from '@midnight-ntwrk/compact-js';

export async function getCompiledNFTContract() {
  const contractModule = await import('../src/contracts/collection/contract/index.js');

  const ContractCtor = contractModule.Contract as any;

  return CompiledContract.make('collection', ContractCtor).pipe(
    CompiledContract.withWitnesses({}),
    CompiledContract.withCompiledFileAssets(`/contracts/collection`),
  ) as any;
}

export async function getContractLedger() {
  const contractModule = await import('../src/contracts/collection/contract/index.js');
  return contractModule.ledger;
}
