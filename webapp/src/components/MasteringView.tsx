import { motion } from "framer-motion";
import { Eye, Gauge, Layers, RefreshCcw, ShieldCheck, Zap } from "lucide-react";
import { useNexusStore } from "../store";

const EFFECT_TYPES = ["stompboxDelay", "stompboxReverb", "stompboxDistortion"];

export function MasteringView() {
  const { entities, mode, backendOnline, updateDeviceParam, refreshEntities, addLog } =
    useNexusStore();

  const counts: Record<string, number> = {};
  for (const e of entities) counts[e.type] = (counts[e.type] ?? 0) + 1;
  const types = Object.keys(counts).sort();
  const maxCount = Math.max(1, ...Object.values(counts));
  const effects = entities.filter((e) => EFFECT_TYPES.includes(e.type));
  const instruments = entities.filter((e) => !EFFECT_TYPES.includes(e.type));
  const cables = entities.filter((e) => e.type === "desktopAudioCable");

  async function snapshot() {
    await refreshEntities();
    const n = useNexusStore.getState().entities.length;
    addLog("info", `Mastering snapshot - ${n} entities on the rack`);
  }
  return (
    <div className="space-y-8 h-full flex flex-col">
      <header className="flex justify-between items-end px-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100 flex items-center gap-3">
            <Zap className="text-amber-500" size={24} />
            Mastering Suite
          </h1>
          <p className="text-xs text-zinc-500 uppercase tracking-widest font-bold mt-1">
            Final spectral polish & signal integrity
          </p>
        </div>
        <div className="flex gap-4">
          <div
            className={`px-4 py-2 rounded-xl border flex items-center gap-3 ${
              backendOnline
                ? "bg-green-500/5 border-green-500/20"
                : "bg-zinc-900 border-zinc-800"
            }`}
          >
            <ShieldCheck size={16} className={backendOnline ? "text-green-500" : "text-zinc-600"} />
            <span
              className={`text-[10px] font-bold uppercase tracking-widest leading-none ${
                backendOnline ? "text-green-500" : "text-zinc-600"
              }`}
            >
              {backendOnline ? `Backend live - ${entities.length} entities` : "Backend down"}
            </span>
          </div>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-12 gap-8">
        {/* Visualizer Main */}
        <div className="col-span-8 space-y-8">
          <div className="glass-panel h-[45vh] relative overflow-hidden flex flex-col">
            <div className="bg-zinc-950/50 border-b border-white/[0.02] p-4 flex justify-between items-center">
              <div className="flex items-center gap-4">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                  Project Spectrum - live entity distribution
                </span>
                <div className="h-4 w-px bg-zinc-800" />
                <span className="text-[10px] text-zinc-600 font-mono">
                  {types.length} types | {entities.length} entities | {mode}
                </span>
              </div>
              <Eye size={14} className="text-zinc-700" />
            </div>

            <div className="flex-1 relative flex items-end justify-center p-8 gap-2 overflow-hidden">
              {/* One bar per entity type, height scales with live count - no audio analysis here */}
              {types.length === 0 && (
                <p className="text-xs text-zinc-600 self-center">
                  No entities yet - connect a project and create devices.
                </p>
              )}
              {types.map((t) => {
                const h = Math.max(6, Math.round(((counts[t] ?? 0) / maxCount) * 100));
                return (
                  <div key={t} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      className="w-full rounded-t-sm bg-gradient-to-t from-amber-500/5 via-amber-500/20 to-amber-400"
                    />
                    <span className="text-[9px] text-zinc-600 font-mono truncate max-w-full">
                      {t} {counts[t]}
                    </span>
                  </div>
                );
              })}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent opacity-60 pointer-events-none" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="glass-panel p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
                  Stereo Width
                </h3>
                <Layers size={14} className="text-amber-500" />
              </div>
              <div className="h-32 bg-zinc-950/80 rounded-2xl border border-white/[0.02] flex items-center justify-center relative overflow-hidden">
                <div className="w-px h-full bg-zinc-900 absolute left-1/2" />
                <div className="h-px w-full bg-zinc-900 absolute top-1/2" />
                <motion.div
                  animate={{ scale: [1, 1.2, 0.9, 1.1, 1], rotate: [0, 5, -5, 2, 0] }}
                  transition={{ repeat: Number.POSITIVE_INFINITY, duration: 3 }}
                  className="w-20 h-20 rounded-full bg-amber-500/10 border border-amber-500/30 blur-sm shadow-[0_0_40px_rgba(245,158,11,0.1)]"
                />
              </div>
            </div>
            <div className="glass-panel p-6 space-y-6 flex flex-col justify-center">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
                  Signal Metrics
                </h3>
                <Gauge size={14} className="text-amber-500" />
              </div>
              <div className="space-y-4">
                {[
                  { label: "Devices", value: String(entities.length), percent: 100 },
                  {
                    label: "Instruments",
                    value: String(instruments.length),
                    percent:
                      entities.length > 0
                        ? Math.round((instruments.length / entities.length) * 100)
                        : 0,
                  },
                  {
                    label: "Effects",
                    value: String(effects.length),
                    percent:
                      entities.length > 0 ? Math.round((effects.length / entities.length) * 100) : 0,
                  },
                  {
                    label: "Cables",
                    value: String(cables.length),
                    percent:
                      entities.length > 0 ? Math.round((cables.length / entities.length) * 100) : 0,
                  },
                ].map((metric) => (
                  <div key={metric.label} className="space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-tight">
                      <span className="text-zinc-600">{metric.label}</span>
                      <span className="text-zinc-400 font-mono">{metric.value}</span>
                    </div>
                    <div className="h-1 bg-zinc-900 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${metric.percent}%` }}
                        className="h-full bg-amber-500/30 rounded-full"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Mastering Controls Sidebar */}
        <div className="col-span-4 space-y-8">
          <div className="glass-panel p-6 space-y-8 flex flex-col h-full">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">
                  Master Rack - {effects.length} live effects
                </h3>
                <button
                  onClick={() => void refreshEntities()}
                  title="Refresh from backend"
                  className="p-1 rounded hover:bg-white/5 transition-colors"
                >
                  <RefreshCcw size={14} className="text-zinc-700 hover:text-amber-500 transition-colors cursor-pointer" />
                </button>
              </div>

              <div className="space-y-3">
                {effects.length === 0 && (
                  <p className="text-xs text-zinc-600 p-3">
                    No effect devices - create a stompbox in Devices.
                  </p>
                )}
                {effects.map((fx) => {
                  const bypassed = fx.fields.bypass === true;
                  return (
                    <div
                      key={fx.id}
                      className={`p-4 rounded-xl border transition-all flex items-center justify-between group
                        ${!bypassed ? "bg-amber-500/5 border-amber-500/10" : "bg-zinc-950/20 border-zinc-800/30 grayscale opacity-40"}`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-2 h-2 rounded-full ${!bypassed ? "bg-amber-500" : "bg-zinc-700"}`}
                        />
                        <div>
                          <div
                            className={`text-[12px] font-bold ${!bypassed ? "text-zinc-100" : "text-zinc-600"}`}
                          >
                            {String(fx.fields.displayName ?? fx.type)}
                          </div>
                          <div className="text-[10px] text-zinc-600 font-mono">{fx.type}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => void updateDeviceParam(fx.id, "bypass", !bypassed)}
                        className={`text-[9px] uppercase font-bold transition-all px-2 py-1 rounded
                           ${!bypassed ? "text-amber-500 hover:bg-amber-500/10" : "text-zinc-700 hover:text-zinc-500"}`}
                      >
                        {!bypassed ? "Bypass" : "Enable"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-end">
              <button
                onClick={() => void snapshot()}
                className="primary-button w-full flex items-center justify-center gap-3 py-4 text-sm"
              >
                <Zap size={18} fill="currentColor" />
                Snapshot Rack State
              </button>
              <p className="text-[9px] text-zinc-600 text-center mt-3 font-bold uppercase tracking-tight">
                Refreshes from backend + logs entity counts
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
