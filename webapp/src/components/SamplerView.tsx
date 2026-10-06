import { motion } from "framer-motion";
import {
  Disc,
  FastForward,
  FolderOpen,
  MoreVertical,
  Play,
  Rewind,
  Square,
  Waves,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNexusStore } from "../store";

/** FNV-1a hash - deterministic per-device seed so the visual is stable, not random. */
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function SamplerView() {
  const { entities, updateDeviceParam } = useNexusStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Live sampler sources: every non-cable entity from the backend.
  const sources = useMemo(
    () => entities.filter((e) => e.type !== "desktopAudioCable"),
    [entities],
  );
  const selected = sources.find((s) => s.id === selectedId) ?? sources[0] ?? null;
  const seed = hashStr(selected?.id ?? "nexus-empty");
  // Deterministic pseudo-random bars from the seed (illustrative visual, not audio data).
  const bar = (i: number) => {
    const x = Math.sin(seed + i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  const numericFields = useMemo(
    () =>
      Object.entries(selected?.fields ?? {}).filter(
        (entry): entry is [string, number] => typeof entry[1] === "number",
      ),
    [selected],
  );
  return (
    <div className="h-full flex gap-6">
      <div className="flex-1 flex flex-col space-y-6">
        <header className="px-1">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100 flex items-center gap-3">
            <Disc className="text-amber-500" size={24} />
            Nexus Sampler
          </h1>
          <p className="text-xs text-zinc-500 uppercase tracking-widest font-bold mt-1">
            Granular signal manipulation
          </p>
        </header>

        {/* Waveform Display */}
        <div className="glass-panel flex-1 relative overflow-hidden flex flex-col p-6 space-y-6">
          <div className="absolute top-0 right-0 p-4 flex gap-2">
            <div className="px-3 py-1 rounded bg-amber-500 text-zinc-950 text-[10px] font-bold uppercase tracking-widest">
              {sources.length} live sources
            </div>
            <div className="px-3 py-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-500 text-[10px] font-bold uppercase tracking-widest">
              {selected ? selected.type : "no source"}
            </div>
          </div>

          <div className="flex-1 bg-zinc-950/80 rounded-2xl border border-zinc-900 relative overflow-hidden group">
            {/* Illustrative visual keyed off the selected device id - not audio data */}
            <div className="absolute inset-0 flex items-center justify-center p-8 gap-1">
              {[...Array(120)].map((_, i) => {
                const height = 4 + bar(i) * 80;
                return (
                  <motion.div
                    key={i}
                    initial={{ height: 2 }}
                    animate={{ height }}
                    className={`w-1 rounded-full ${i % 3 === 0 ? "bg-amber-500/60" : "bg-amber-500/20"} group-hover:bg-amber-400/80 transition-all`}
                  />
                );
              })}
            </div>

            {/* Position Indicators */}
            <div className="absolute inset-0 flex">
              <div className="w-[40%] border-r border-amber-500/40 bg-amber-500/5" />
              <div className="w-[10%] border-r border-zinc-100 overflow-hidden relative">
                <div className="absolute inset-0 bg-white/10 animate-pulse" />
              </div>
              <div className="w-[50%] bg-zinc-950/40" />
            </div>

            <div className="absolute bottom-4 left-4 right-4 flex justify-between">
              <span className="text-[10px] font-mono text-zinc-700">
                {selected ? selected.id : "connect a project to load sources"}
              </span>
              <span className="text-[10px] font-mono text-zinc-700">
                {selected
                  ? String(selected.fields.displayName ?? selected.type)
                  : "no selection"}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div
              className="flex items-center gap-2 opacity-50"
              title="No audio engine in the webapp - open the project in Audiotool to play"
            >
              <button
                disabled
                className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 cursor-not-allowed"
              >
                <Rewind size={20} />
              </button>
              <button
                disabled
                className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 cursor-not-allowed"
              >
                <Play size={28} fill="currentColor" />
              </button>
              <button
                disabled
                className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 cursor-not-allowed"
              >
                <Square size={20} fill="currentColor" />
              </button>
              <button
                disabled
                className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 cursor-not-allowed"
              >
                <FastForward size={20} />
              </button>
            </div>

            <div className="flex gap-4">
              <div className="text-right">
                <span className="text-[10px] text-zinc-600 block uppercase font-bold mb-1">
                  Selected
                </span>
                <span className="text-zinc-100 font-mono text-xl">
                  {selected ? selected.type : "-"}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-zinc-600 block uppercase font-bold mb-1">
                  Sources
                </span>
                <span className="text-zinc-100 font-mono text-xl">{sources.length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Live numeric params of the selected device - edits hit the backend */}
        <div className="grid grid-cols-4 gap-4">
          {numericFields.length === 0 && (
            <div className="col-span-4 glass-panel p-4 text-xs text-zinc-600">
              {selected
                ? "Selected device has no numeric params."
                : "Connect a project - device params appear here."}
            </div>
          )}
          {numericFields.slice(0, 4).map(([name, value]) => (
            <div key={name} className="glass-panel p-4 space-y-3">
              <span className="text-[10px] uppercase font-bold text-zinc-600 block truncate">
                {name}
              </span>
              <input
                type="number"
                step="any"
                value={value}
                onChange={(e) => {
                  if (!selected) return;
                  const v = Number(e.target.value);
                  if (!Number.isNaN(v)) void updateDeviceParam(selected.id, name, v);
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs text-zinc-200 font-mono focus:outline-none focus:border-amber-500"
              />
              <span className="text-xs text-zinc-400 font-mono">{String(value)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Sample Sidebar */}
      <div className="w-80 flex flex-col space-y-6">
        <div className="bg-zinc-900 border border-zinc-800/50 rounded-2xl p-6 space-y-6 h-full flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
              <FolderOpen size={16} className="text-amber-500" />
              Sources ({sources.length})
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 scrollbar-none">
            {sources.length === 0 && (
              <p className="text-xs text-zinc-600 p-3">
                No sources yet - connect a project and create devices.
              </p>
            )}
            {sources.map((s) => (
              <div
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`group p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                  selected?.id === s.id
                    ? "border-amber-500/30 bg-amber-500/5"
                    : "border-transparent hover:border-white/5 hover:bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Waves
                    size={14}
                    className="text-zinc-700 group-hover:text-amber-500/50 transition-colors"
                  />
                  <div>
                    <p className="text-[12px] font-medium text-zinc-400 group-hover:text-zinc-100 transition-colors truncate w-32">
                      {String(s.fields.displayName ?? s.id)}
                    </p>
                    <p className="text-[10px] text-zinc-600 font-bold uppercase">{s.type}</p>
                  </div>
                </div>
                <MoreVertical
                  size={14}
                  className="text-zinc-800 opacity-0 group-hover:opacity-100 transition-opacity"
                />
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-zinc-800/50 space-y-3">
            <div className="flex justify-between items-center px-1">
              <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">
                Backend entities
              </span>
              <span className="text-[10px] text-zinc-500 font-mono">{entities.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
