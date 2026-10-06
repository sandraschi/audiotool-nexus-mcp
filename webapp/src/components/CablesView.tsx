import { motion } from "framer-motion";
import { AlertTriangle, Cable, CheckCircle2, Info, Loader2 } from "lucide-react";
/**
 * CablesView - create audio routing between device sockets.
 */
import { useState } from "react";
import { useNexusStore } from "../store";
import { apiPost } from "../lib/api";

export function CablesView() {
  const { mode, addLog, refreshEntities } = useNexusStore();

  const [fromSocket, setFromSocket] = useState("");
  const [toSocket, setToSocket] = useState("");
  const [status, setStatus] = useState<"idle" | "busy" | "ok" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function handleCreate() {
    if (!fromSocket.trim() || !toSocket.trim()) {
      setMsg("Both from and to device IDs are required.");
      setStatus("error");
      return;
    }
    if (mode === "disconnected") {
      setMsg("Not connected. Connect to a project first.");
      setStatus("error");
      return;
    }
    setStatus("busy");
    setMsg("");
    const res = await apiPost("/api/cables", {
      from_id: fromSocket.trim(),
      to_id: toSocket.trim(),
      label: "",
    });
    if (res.success) {
      const cableId = String(res.created_id ?? "unknown");
      setMsg(`Created cable id=${cableId}`);
      addLog("info", `Created cable: ${fromSocket} → ${toSocket} [id=${cableId}]`);
      setStatus("ok");
      setFromSocket("");
      setToSocket("");
      await refreshEntities();
    } else {
      const m = String(res.message ?? "Create failed");
      setMsg(m);
      addLog("error", `Cable create failed: ${m}`);
      setStatus("error");
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-100">Audio Cables</h1>
        <p className="text-zinc-500 text-sm mt-0.5">Route audio between device sockets.</p>
      </div>

      {/* Info */}
      <div className="flex items-start gap-2 p-3 bg-zinc-900 border border-zinc-800 rounded-lg">
        <Info size={13} className="text-zinc-500 mt-0.5 flex-shrink-0" />
        <p className="text-xs text-zinc-500 leading-relaxed">
          Patch cables between two device entity IDs. Get them from the Project view
          entity list or the Devices view - they look like{" "}
          <code className="text-zinc-400 mono">nexus/heisenberg/ab12cd34</code>.
        </p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
          <Cable size={15} className="text-amber-400" />
          Create Cable
        </h2>

        <div>
          <label className="text-xs text-zinc-500 block mb-1.5">From device ID (output)</label>
          <input
            type="text"
            value={fromSocket}
            onChange={(e) => setFromSocket(e.target.value)}
            placeholder="nexus/heisenberg/ab12cd34"
            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm
              text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-amber-500 mono"
          />
        </div>

        {/* Arrow indicator */}
        <div className="flex items-center justify-center gap-3 text-zinc-600 text-xs">
          <div className="flex-1 h-px bg-zinc-800" />
          <span>↓ routes to</span>
          <div className="flex-1 h-px bg-zinc-800" />
        </div>

        <div>
          <label className="text-xs text-zinc-500 block mb-1.5">To device ID (input)</label>
          <input
            type="text"
            value={toSocket}
            onChange={(e) => setToSocket(e.target.value)}
            placeholder="nexus/stompboxDelay/ef56gh78"
            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm
              text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-amber-500 mono"
          />
        </div>

        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex items-start gap-2 p-3 rounded-lg text-sm
              ${
                status === "ok"
                  ? "bg-green-500/10 border border-green-500/20 text-green-300"
                  : "bg-red-500/10 border border-red-500/20 text-red-300"
              }`}
          >
            {status === "ok" ? (
              <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" />
            ) : (
              <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
            )}
            <span className="mono text-xs">{msg}</span>
          </motion.div>
        )}

        <button
          onClick={handleCreate}
          disabled={status === "busy"}
          className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400
            disabled:bg-zinc-700 disabled:text-zinc-500 text-zinc-950 font-semibold
            px-4 py-2.5 rounded-lg text-sm transition-colors"
        >
          {status === "busy" ? <Loader2 size={14} className="animate-spin" /> : <Cable size={14} />}
          {status === "busy" ? "Creating..." : "Create Cable"}
        </button>

        {mode === "offline" && (
          <p className="text-xs text-zinc-600">Offline mode - cable is local only.</p>
        )}
      </div>
    </div>
  );
}
