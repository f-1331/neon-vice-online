import React from 'react';
import { Crown, UserX } from 'lucide-react';
import { getOutfitById } from '../config/outfits';

export default function ScoreboardModal({ roomMeta, players, selfId, onKickPlayer }) {
  const isHost = roomMeta?.hostId === selfId;
  const sorted = [...players].sort((a, b) => (b.kills || 0) - (a.kills || 0));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 pointer-events-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-[#110a24]/92 border border-[#00f0ff]/55 shadow-2xl overflow-hidden backdrop-blur-xl">
        <div className="px-5 py-4 bg-gradient-to-r from-[#ff2a85]/25 via-[#7c2ae8]/20 to-[#00f0ff]/20 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-wider uppercase text-white">
              {roomMeta?.name || 'Solmar Nights Server'}
            </h2>
            <p className="text-xs text-cyan-200/75">
              {players.length} / {roomMeta?.maxPlayers ?? 12} Players Connected
            </p>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 text-white/70">
            HOLD TAB
          </span>
        </div>

        <div className="p-4 max-h-[60vh] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-white/50 border-b border-white/10">
                <th className="pb-2 pl-2">Player</th>
                <th className="pb-2">Style</th>
                <th className="pb-2 text-center">Kills</th>
                <th className="pb-2 text-center">Deaths</th>
                {isHost && <th className="pb-2 text-right pr-2">Host</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {sorted.map((p) => {
                const outfit = getOutfitById(p.outfit);
                const playerIsHost = p.id === roomMeta?.hostId;
                const isSelf = p.id === selfId;
                return (
                  <tr
                    key={p.id}
                    className={isSelf ? 'bg-[#00f0ff]/10' : 'hover:bg-white/5'}
                  >
                    <td className="py-2.5 pl-2 font-medium flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                        style={{ backgroundColor: outfit.jacket }}
                      />
                      <span className={isSelf ? 'text-[#00f0ff] font-semibold' : 'text-white'}>
                        {p.nickname}
                      </span>
                      {playerIsHost && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#ffb347]/20 border border-[#ffb347]/50 text-[10px] font-bold text-[#ffb347]">
                          <Crown className="w-2.5 h-2.5" />
                          HOST
                        </span>
                      )}
                      {isSelf && (
                        <span className="text-[10px] font-mono text-cyan-300/80">(YOU)</span>
                      )}
                    </td>
                    <td className="py-2.5 text-xs text-white/65">{outfit.name}</td>
                    <td className="py-2.5 text-center font-mono text-white/90">{p.kills ?? 0}</td>
                    <td className="py-2.5 text-center font-mono text-white/65">{p.deaths ?? 0}</td>
                    {isHost && (
                      <td className="py-2.5 text-right pr-2">
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => onKickPlayer(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 border border-rose-400/50 text-rose-200 text-xs transition"
                          >
                            <UserX className="w-3 h-3" />
                            Kick
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
