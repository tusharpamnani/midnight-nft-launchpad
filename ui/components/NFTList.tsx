'use client';

import { useState } from 'react';
import { Tag, ShieldCheck, ArrowUpRight, ExternalLink } from 'lucide-react';
import { NFTInfo } from '../types/nft';

interface NFTListProps {
  nfts: NFTInfo[];
  onVerify?: (id: string) => Promise<any>;
  onTransfer: (id: string, recipient: string) => Promise<any>;
}

export default function NFTList({ nfts, onVerify, onTransfer }: NFTListProps) {
  const [selectedNFT, setSelectedNFT] = useState<string | null>(null);
  const [recipient, setRecipient] = useState('');
  const [verifying, setVerifying] = useState<Record<string, boolean>>({});

  const handleVerify = async (id: string) => {
    if (!onVerify) return;
    setVerifying(prev => ({ ...prev, [id]: true }));
    try { await onVerify(id); }
    finally { setVerifying(prev => ({ ...prev, [id]: false })); }
  };

  const handleTransfer = async (id: string) => {
    if (!recipient) return;
    try {
      await onTransfer(id, recipient);
      setSelectedNFT(null);
      setRecipient('');
    } catch (e) { console.error(e); }
  };

  if (nfts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 border border-dashed border-white/[0.04]">
        <Tag className="w-8 h-8 text-zinc-800 mb-4" />
        <p className="text-[10px] font-mono tracking-[0.2em] text-zinc-700 uppercase">No tokens in this collection</p>
        <p className="text-[10px] font-mono text-zinc-800 mt-1">Mint above to populate your inventory</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {nfts.map((nft, idx) => (
        <div
          key={nft.id || `nft-${idx}`}
          className="group relative flex flex-col border border-white/[0.05] bg-white/[0.01] hover:border-white/10 hover:bg-white/[0.02] transition-all duration-200"
        >
          <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-[#0000FE]/0 group-hover:border-[#0000FE]/40 transition-colors" />
          <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[#0000FE]/0 group-hover:border-[#0000FE]/40 transition-colors" />
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[#0000FE]/0 group-hover:border-[#0000FE]/40 transition-colors" />
          <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#0000FE]/0 group-hover:border-[#0000FE]/40 transition-colors" />

          <div className="p-5 flex-1 flex flex-col space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-bold font-mono text-white truncate">Token #{nft.id}</h4>
              </div>
              {onVerify && (
                <button
                  onClick={() => handleVerify(nft.id)}
                  disabled={verifying[nft.id]}
                  title="Query Owner"
                  className="w-7 h-7 border border-white/[0.05] flex items-center justify-center text-zinc-700 hover:text-emerald-400 hover:border-emerald-500/20 transition-all shrink-0"
                >
                  {verifying[nft.id]
                    ? <div className="w-3 h-3 border border-white/20 border-t-white rounded-full animate-spin" />
                    : <ShieldCheck className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {nft.tokenURI && (
              <div className="relative aspect-square w-full overflow-hidden bg-black/30">
                <img
                  src={nft.tokenURI}
                  alt={`Token #${nft.id}`}
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            )}

            {nft.owner && (
              <div className="space-y-1">
                <span className="text-[8px] tracking-[0.2em] font-mono text-zinc-700 uppercase">Owner</span>
                <p className="text-[9px] font-mono text-zinc-500 truncate">
                  {nft.owner.length > 20 ? `${nft.owner.slice(0, 10)}...${nft.owner.slice(-8)}` : nft.owner}
                </p>
              </div>
            )}

            <div className="pt-2 mt-auto">
              {selectedNFT === nft.id ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="mn_addr..."
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    className="w-full bg-black/50 border border-white/[0.06] px-3 py-2 text-[10px] font-mono text-zinc-300 placeholder:text-zinc-800 focus:outline-none focus:border-[#0000FE]/30 transition-all"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleTransfer(nft.id)}
                      className="flex-1 text-white text-[9px] font-mono tracking-widest uppercase py-2 transition-all hover:opacity-90"
                      style={{ background: '#0000FE' }}
                    >
                      Transfer
                    </button>
                    <button
                      onClick={() => setSelectedNFT(null)}
                      className="px-3 border border-white/[0.06] text-zinc-500 hover:text-zinc-300 text-[9px] font-mono py-2 transition-all"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setSelectedNFT(nft.id)}
                  className="w-full flex items-center justify-center gap-2 border border-white/[0.05] hover:border-white/10 text-zinc-600 hover:text-zinc-300 text-[9px] font-mono tracking-widest uppercase py-2 transition-all"
                >
                  <ArrowUpRight className="w-3 h-3" />
                  Transfer
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
