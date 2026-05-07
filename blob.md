# Migrating from Server Wallet to 1AM Wallet in Midnight dApps

## Overview

This document captures the complete migration journey of the **Midnight NFT Launchpad** from a server-managed wallet approach to the **1AM Wallet** browser extension integration. It serves as a technical reference for developers building or migrating Midnight dApps to use the 1AM wallet.

---

## Background: Why Migrate?

### Original Architecture (Server Wallet)
The initial implementation used a **server-side wallet pattern**:
- `levelPrivateStateProvider` for private state persistence
- `NodeZkConfigProvider` reading from local filesystem
- `httpClientProofProvider` pointing to a local proof server (`http://127.0.0.1:6300`)
- `WalletFacade` from `@midnight-ntwrk/wallet-sdk-facade` for transaction management

**Problems with this approach:**
1. **Not browser-compatible**: `levelPrivateStateProvider` and `NodeZkConfigProvider` require Node.js APIs
2. **Local proof server dependency**: Requires running a separate proof server locally
3. **No real user wallet**: Users can't use their own keys/wallets
4. **CORS issues**: Browser can't directly call local services

---

## The Migration Path: Server → 1AM Browser Extension

### What is 1AM Wallet?

**1AM** is a browser extension wallet for the Midnight blockchain (similar to MetaMask for Ethereum). It injects a `window.midnight['1am']` object that provides:
- `connect(network)`: Establish connection to the wallet
- `getConfiguration()`: Get network config
- `getUnshieldedAddress()`: Get user's public address
- `getShieldedAddresses()`: Get shielded address for private transactions
- `getProvingProvider()`: Get ZK proof generation capabilities
- `balanceUnsealedTransaction()`: Balance transactions with user's funds
- `submitTransaction()`: Submit signed transactions to the network

---

## Migration Steps

### Step 1: Detect and Connect to 1AM Extension

**File: `ui/hooks/useWallet.tsx`**

```typescript
// Before: Server-side wallet initialization
// const wallet = await WalletFacade(...)

// After: Browser extension detection
const wallet1AM = (window as any).midnight?.['1am'];
const walletLace = (window as any).midnight?.mnLace;

if (wallet1AM || walletLace) {
  const api = await wallet.connect(network);
  // ...
}
```

**Key Changes:**
- Detect wallet injection via `window.midnight['1am']`
- Use polling with timeout to wait for extension load
- Support fallback to Lace wallet (`window.midnight.mnLace`)

**Common Mistake #1:** Don't assume the wallet is immediately available. The extension might load after your app. Use a detection interval (we use 300ms checks for up to 6 seconds).

---

### Step 2: Create a Client-Side Session Manager

**File: `ui/lib/midnight.ts`**

The biggest challenge was replacing server-side providers with browser-compatible equivalents:

#### 2.1 ZK Config Provider (Critical!)

**Problem:** `NodeZkConfigProvider` reads from filesystem (not available in browsers).

**Solution:** Use `FetchZkConfigProvider` to load ZK artifacts via HTTP:

```typescript
// Before: Server-side (Node.js only)
const zkConfigProvider = new NodeZkConfigProvider(zkConfigPath);

// After: Browser-compatible fetch-based provider
const baseUrl = new URL('/contract/collection', window.location.origin).toString();
const zkConfigProvider = new FetchZkConfigProvider(baseUrl, window.fetch.bind(window));
```

**What this does:**
- Fetches `{baseUrl}/keys/{circuitId}.verifier` for verifier keys
- Fetches `{baseUrl}/zkir/{circuitId}.bzkir` for ZK IR (intermediate representation)

**Action Required:** Place your compiled contract artifacts in `public/contract/collection/`:
```
public/
  contract/
    collection/
      keys/
        mint.verifier
        transfer.verifier
        verifyOwnership.verifier
      zkir/
        mint.bzkir
        transfer.bzkir
        verifyOwnership.bzkir
```

**Common Mistake #2:** Forgetting to serve ZK artifacts. The `FetchZkConfigProvider` expects specific paths. If your files are in wrong directories, you'll get `Failed to fetch` errors during minting.

---

#### 2.2 Proof Provider

**Problem:** `httpClientProofProvider` requires a running proof server.

**Solution:** Use the wallet's built-in proving provider:

```typescript
// Before: External proof server
const proofProvider = httpClientProofProvider(CONFIG.proofServer, zkConfigProvider);

// After: Wallet's native proving capability
const provingProvider = await api.getProvingProvider(zkConfigProvider);

const proofProvider = {
  async proveTx(unprovenTx: any, _config: any) {
    const { CostModel } = await import('@midnight-ntwrk/ledger-v8');
    return unprovenTx.prove(provingProvider, CostModel.initialCostModel());
  },
};
```

**Why this works:** The 1AM wallet extension includes a built-in ZK proof generator. You don't need a separate proof server.

**Common Mistake #3:** Not importing `CostModel` dynamically. The `ledger-v8` WASM module can't be bundled directly — use dynamic `import()` to avoid build errors.

---

#### 2.3 Private State Provider

**Problem:** `levelPrivateStateProvider` uses Node.js `level` database.

**Solution:** Create an in-memory provider:

```typescript
function createPrivateStateProvider() {
  let contractAddressScope = '';
  const stateStore = new Map<string, any>();

  return {
    setContractAddress(address: string) { contractAddressScope = address; },
    async set(privateStateId: string, state: any) {
      stateStore.set(`${contractAddressScope}:${privateStateId}`, state);
    },
    async get(privateStateId: string) {
      return stateStore.get(`${contractAddressScope}:${privateStateId}`) ?? null;
    },
    // ... additional methods for signing keys
  } as PrivateStateProvider<string, any>;
}
```

**Trade-off:** State is lost on page reload. For production, consider:
- IndexedDB persistence
- Syncing with wallet's private state

**Common Mistake #4:** Not scoping private state by contract address. If you deploy multiple contracts, state can leak between them.

---

#### 2.4 Wallet Provider (Transaction Balancing)

**Problem:** Server wallet used `WalletFacade.balanceTx()`. Browser wallet needs different approach.

**Solution:** Use the wallet's `balanceUnsealedTransaction`:

```typescript
const walletProvider: WalletProvider = {
  balanceTx: async (tx: any) => {
    const txHex = toHex(tx.serialize());
    const balanced = await api.balanceUnsealedTransaction(txHex);
    
    // Deserialize the balanced transaction
    const { Transaction } = await import('@midnight-ntwrk/ledger-v8');
    const bytes = new Uint8Array(balanced.tx.match(/.{2}/g).map((b: string) => parseInt(b, 16)));
    return Transaction.deserialize('signature', 'proof', 'binding', bytes);
  },
  getCoinPublicKey: () => shieldedAddress.shieldedCoinPublicKey,
  getEncryptionPublicKey: () => shieldedAddress.shieldedEncryptionPublicKey,
};
```

**Gotcha:** The wallet returns a hex string, but Midnight JS contracts expect a `Transaction` object. You must deserialize it.

---

#### 2.5 Midnight Provider (Transaction Submission)

**Problem:** Server used `WalletFacade.submitTx()`. Browser wallet has different API.

**Solution:** Use `api.submitTransaction()`:

```typescript
const midnightProvider: MidnightProvider = {
  submitTx: async (tx: any) => {
    const txHex = toHex(tx.serialize());
    const result = await api.submitTransaction(txHex);
    
    // Extract transaction ID from result
    const txId = (typeof result === 'string' ? result : result?.transactionId || result?.id) || '';
    return txId;
  },
};
```

**Common Mistake #5:** Not handling the return type of `submitTransaction()`. Different wallet versions return different shapes (`transactionId` vs `id` vs plain string).

---

### Step 3: Update Transaction Calling Pattern

**File: `ui/hooks/useLaunchpad.ts`**

The original code used `submitCallTx` directly. After migration, we use the providers from the connected session:

```typescript
// Before: Direct API call
const result = await submitCallTx(session.providers, {
  compiledContract,
  contractAddress,
  circuitId: 'mint',
  args: [metadataBytes],
});

// After: Use wallet's transaction submission
const result = await submitCallTx(session.providers, {
  compiledContract,
  contractAddress,
  circuitId: 'mint',
  args: [metadataBytes],
});
// ... then submit via midnightProvider inside submitCallTx
```

**Note:** The `submitCallTx` function now uses the `midnightProvider.submitTx` from your session, which calls `api.submitTransaction()` under the hood.

---

## Difficulties Encountered & Solutions

### Difficulty 1: WASM Module Compilation Warnings

**Symptom:**
```
Warning: async/await is not supported in the target environment
Failed to compile Compact circuit: target environment doesn't support WebAssembly
```

**Cause:** Next.js bundles `@midnight-ntwrk/ledger-v8` WASM module in both client and server bundles.

**Solution:** These are **non-blocking warnings**. The WASM module works at runtime in browsers. Suppress in build logs or use dynamic imports:
```typescript
const { CostModel } = await import('@midnight-ntwrk/ledger-v8');
```

---

### Difficulty 2: ZK Artifact Path Mismatch

**Symptom:** `Failed to fetch ZK config for circuit 'mint'`

**Cause:** `FetchZkConfigProvider` expects files at specific URLs, but our artifacts were in wrong directory.

**Solution:**
1. Compile contracts with `npm run compile` (from `contracts/` directory)
2. Copy output to `public/contract/collection/keys/` and `public/contract/collection/zkir/`
3. Verify URLs are accessible: visit `http://localhost:3000/contract/collection/keys/mint.verifier`

---

### Difficulty 3: Transaction Deserialization Failures

**Symptom:** `Error: balanceUnsealedTransaction returned invalid result`

**Cause:** The wallet's `balanceUnsealedTransaction` returns `{ tx: "hexstring" }`, but we expected a `Transaction` object.

**Solution:** Explicitly deserialize the hex string:
```typescript
const balanced = await api.balanceUnsealedTransaction(txHex);
const bytes = new Uint8Array(balanced.tx.match(/.{2}/g).map((b: string) => parseInt(b, 16)));
const balancedTx = Transaction.deserialize('signature', 'proof', 'binding', bytes);
```

---

### Difficulty 4: Wallet Connection Race Condition

**Symptom:** `Wallet not detected` even though 1AM extension is installed.

**Cause:** Extension injects `window.midnight` asynchronously, but app checks immediately.

**Solution:** Implement polling with timeout:
```typescript
const checkWallet = () => {
  const wallet = (window as any).midnight?.['1am'];
  if (wallet) { /* connected */ }
  if (Date.now() - startedAt >= DETECT_TIMEOUT_MS) { /* not found */ }
  return false; // continue polling
};

const intervalId = setInterval(() => {
  if (checkWallet()) clearInterval(intervalId);
}, DETECT_INTERVAL_MS);
```

---

### Difficulty 5: Multiple Contract Deployments & State Isolation

**Symptom:** Private state leaking between different collection contracts.

**Cause:** `PrivateStateProvider` wasn't scoping state by contract address.

**Solution:** Prefix all state keys with contract address:
```typescript
const scopedStateKey = (privateStateId: string) => `${contractAddressScope}:${privateStateId}`;
```

---

## Mistakes to Avoid (Checklist)

### ❌ Don't Use Server-Only Packages in Browser
- `levelPrivateStateProvider` → Use in-memory or IndexedDB
- `NodeZkConfigProvider` → Use `FetchZkConfigProvider`
- `httpClientProofProvider` → Use wallet's `getProvingProvider()`

### ❌ Don't Forget to Serve ZK Artifacts
- Place `.verifier` and `.bzkir` files in `public/contract/<contract-name>/`
- Verify with: `curl http://localhost:3000/contract/collection/keys/mint.verifier`

### ❌ Don't Assume Wallet is Immediately Available
- Use polling with timeout (6s is reasonable)
- Support both 1AM and Lace wallets

### ❌ Don't Hardcode Network Endpoints
- Get network ID from `api.getConfiguration().networkId`
- Use `setNetworkId()` before any contract operations

### ❌ Don't Forget to Handle Transaction Hex Strings
- Wallet returns hex strings for balanced transactions
- Must deserialize to `Transaction` object before using with Midnight JS

### ❌ Don't Mix Server and Client Imports
- Mark `midnight.ts` with `'use client'` at top
- Use dynamic `import()` for WASM modules
- Keep server-only code in API routes (`app/api/`)

---

## Final Architecture (Post-Migration)

```
┌─────────────────────────────────────────────────────┐
│                    Browser (Client)                 │
│                                                     │
│  ┌──────────────┐     ┌──────────────────────────┐ │
│  │  1AM Wallet  │────▶│  ui/lib/midnight.ts     │ │
│  │  Extension   │     │  (createConnectedSession)│ │
│  └──────────────┘     └──────────────────────────┘ │
│         │                        │                   │
│         ▼                        ▼                   │
│  ┌──────────────┐     ┌──────────────────────────┐ │
│  │  Providers   │     │  hooks/useLaunchpad.ts   │ │
│  │  - zkConfig  │────▶│  (mint, transfer,       │ │
│  │  - proof     │     │   verify, deploy)        │ │
│  │  - wallet    │     └──────────────────────────┘ │
│  │  - midnight  │               │                   │
│  └──────────────┘               ▼                   │
│                        ┌──────────────────────┐      │
│                        │  components/         │      │
│                        │  (MintForm, NFTList) │      │
│                        └──────────────────────┘      │
└─────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────┐
│              Midnight Network (Preprod)              │
│  - RPC: https://rpc.preprod.midnight.network       │
│  - Indexer: https://indexer.preprod.midnight.network│
│  - Explorer: https://explorer.1am.xyz               │
└─────────────────────────────────────────────────────┘
```

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `ui/hooks/useWallet.tsx` | Wallet detection, connection, session management |
| `ui/lib/midnight.ts` | Provider setup, session creation, transaction helpers |
| `ui/hooks/useLaunchpad.ts` | Contract interactions (deploy, mint, transfer, verify) |
| `public/contract/collection/keys/*.verifier` | ZK verifier keys (served statically) |
| `public/contract/collection/zkir/*.bzkir` | ZK intermediate representation (served statically) |
| `contracts/` | Compact smart contracts and compilation output |

---

## Testing the Migration

After migration, verify these flows:

1. **Wallet Connection**
   - [ ] 1AM extension detected automatically
   - [ ] Lace wallet fallback works
   - [ ] Seed input mode works (for recovery/CLI users)

2. **Contract Deployment**
   - [ ] Can deploy new collection contract
   - [ ] Contract address shows in UI with explorer link
   - [ ] Multiple contracts can be deployed

3. **NFT Minting**
   - [ ] ZK proof generates without proof server
   - [ ] Transaction submits successfully
   - [ ] NFT appears in "Your NFTs" list

4. **NFT Management**
   - [ ] Transfer works with ZK verification
   - [ ] Verify ownership generates valid proof
   - [ ] Only NFTs from selected contract are shown

---

## Conclusion

Migrating from a server-managed wallet to 1AM browser extension is essential for production dApps. The key challenges are:
1. Replacing Node.js-specific providers with browser-compatible ones
2. Serving ZK artifacts statically
3. Handling wallet's hex-based transaction format
4. Properly scoping private state by contract

With the patterns documented here, future migrations should be straightforward. The 1AM wallet provides a much better user experience — users control their own keys and can sign transactions directly from their browser.

---

## Resources

- **1AM Wallet**: Available in Chrome/Brave extension store for Midnight
- **Midnight SDK Docs**: https://docs.midnight.network
- **Compact Language**: https://docs.midnight.network/compact
- **Example dApp**: This NFT Launchpad codebase (see `ui/lib/midnight.ts`)

---

*Last updated: May 2026*
