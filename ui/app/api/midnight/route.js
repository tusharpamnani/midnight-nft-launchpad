"use server";

import fs from "fs";
import path from "path";
import { config } from "dotenv";
import crypto from "crypto";

config({ path: path.resolve(process.cwd(), "..", ".env") });

const ROOT_DIR = path.resolve(process.cwd(), "..");
const STATE_FILE = path.join(ROOT_DIR, 'local-state.json');
const DEPLOY_FILE = path.join(ROOT_DIR, 'deployment.json');

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  try {
    switch (action) {
      case 'collections': {
        const collections = [];
        if (fs.existsSync(STATE_FILE)) {
          const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
          if (state.collections) {
            for (const col of state.collections) {
              collections.push({
                address: col.address || col.contractAddress,
                name: col.name || 'Unnamed',
                description: col.description || '',
                symbol: col.symbol || '',
                maxSupply: col.maxSupply || 0,
              });
            }
          }
        }
        return new Response(JSON.stringify(collections));
      }

      case 'deployment': {
        if (fs.existsSync(DEPLOY_FILE)) {
          return new Response(JSON.stringify(JSON.parse(fs.readFileSync(DEPLOY_FILE, 'utf-8'))));
        }
        return new Response(JSON.stringify(null));
      }

      default:
        return new Response(JSON.stringify({ error: 'Invalid action' }), { status: 400 });
    }
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { action, ...params } = body;

    switch (action) {
      case 'add-collection': {
        const { address, name, description, maxSupply } = params;
        let state = { collections: [] };
        if (fs.existsSync(STATE_FILE)) {
          state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
        }
        if (!state.collections) state.collections = [];
        state.collections.push({
          id: crypto.randomUUID(),
          name: name || 'Unnamed',
          description: description || '',
          symbol: params.symbol || 'NFT',
          maxSupply: maxSupply || 0,
          contractAddress: address,
          creatorAddress: '',
          createdAt: new Date().toISOString()
        });
        fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
        return new Response(JSON.stringify({ success: true }));
      }

      default:
        return new Response(JSON.stringify({ error: 'Invalid action' }), { status: 400 });
    }
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}
