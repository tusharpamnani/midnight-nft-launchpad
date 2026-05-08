import * as fs from 'node:fs';

const STATE_FILE = 'local-state.json';

export type Collection = {
  id: string,
  name: string,
  description: string,
  maxSupply: number,
  contractAddress: string,
  creatorAddress: string,
  createdAt: string
};

export type AppState = {
  collections: Collection[]
};

export function loadState(): AppState {
  if (fs.existsSync(STATE_FILE)) {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
  }
  return { collections: [] };
}

export function saveState(state: AppState) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

export function addCollection(collection: Collection) {
  const state = loadState();
  if (!state.collections) state.collections = [];
  state.collections.push(collection);
  saveState(state);
}

export function getCollections() {
  const state = loadState();
  return state.collections || [];
}
