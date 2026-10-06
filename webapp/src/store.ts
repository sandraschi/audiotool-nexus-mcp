import type { SyncedDocument } from "@audiotool/nexus";
/**
 * Global Zustand store for Nexus webapp state.
 *
 * Session data comes from the Python backend (GET/POST /api/*), never from a
 * fake in-browser SDK document. `doc` is kept (always null) only so older
 * components typecheck until they are migrated.
 */
import { create } from "zustand";
import { API_BASE, apiGet, apiPost } from "./lib/api";

export const ENTITY_TYPES = [
  "tonematrix",
  "stompboxDelay",
  "stompboxReverb",
  "stompboxDistortion",
  "heisenberg",
  "pulverisateur",
  "bassline",
  "noteTrack",
  "noteRegion",
  "desktopAudioCable",
] as const;

export type ConnectionMode = "disconnected" | "online" | "offline";

export interface EntityEntry {
  type: string;
  id: string;
  fields: Record<string, unknown>;
}

export interface LogEntry {
  ts: string;
  level: "info" | "warn" | "error";
  msg: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  ts: string;
}

export type LLMProvider = "ollama" | "lmstudio";

export interface NexusState {
  // Connection
  mode: ConnectionMode;
  projectUrl: string;
  clientId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  doc: SyncedDocument | null;
  connectedAt: string | null;

  // Entities
  entities: EntityEntry[];
  entityFilter: string;

  // Log
  logs: LogEntry[];
  msg: string;

  // UI
  page:
    | "connect"
    | "project"
    | "devices"
    | "timeline"
    | "cables"
    | "log"
    | "mixer"
    | "sampler"
    | "mastering"
    | "chat"
    | "settings";
  sidebarOpen: boolean;

  // AI / Local LLM
  llmProvider: LLMProvider;
  availableModels: string[];
  selectedModel: string;
  isLlmActive: boolean;
  chatHistory: ChatMessage[];

  // Actions
  setMode: (m: ConnectionMode) => void;
  setProjectUrl: (u: string) => void;
  setClientId: (id: string) => void;
  setDoc: (d: SyncedDocument | null) => void;
  setConnectedAt: (t: string | null) => void;
  setEntities: (e: EntityEntry[]) => void;
  setEntityFilter: (f: string) => void;
  addLog: (level: LogEntry["level"], msg: string) => void;
  clearLogs: () => void;
  setPage: (p: NexusState["page"]) => void;
  toggleSidebar: () => void;
  connect: (url: string) => Promise<void>;
  disconnectBackend: () => Promise<void>;
  refreshEntities: () => Promise<void>;
  createDevice: (
    deviceType: string,
    displayName: string,
    posX: number,
    posY: number,
  ) => Promise<string | null>;
  updateDeviceParam: (deviceId: string, paramName: string, value: unknown) => Promise<void>;
  backendOnline: boolean;
  checkBackend: () => Promise<void>;

  // AI Actions
  setLlmProvider: (p: LLMProvider) => void;
  setSelectedModel: (m: string) => void;
  refreshModels: () => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  clearChat: () => void;
}

export const useNexusStore = create<NexusState>((set) => ({
  mode: "disconnected",
  projectUrl: "",
  clientId: "",
  doc: null,
  connectedAt: null,
  entities: [],
  entityFilter: "",
  logs: [],
  msg: "",
  page: "connect",
  sidebarOpen: true,
  backendOnline: false,

  checkBackend: async () => {
    const res = await apiGet("/api/health");
    set({ backendOnline: res.status === "ok" });
  },

  llmProvider: "ollama",
  availableModels: [],
  selectedModel: "",
  isLlmActive: false,
  chatHistory: [],

  setMode: (mode) => set({ mode }),
  setProjectUrl: (projectUrl) => set({ projectUrl }),
  setClientId: (clientId) => set({ clientId }),
  setDoc: (doc) => set({ doc }),
  setConnectedAt: (connectedAt) => set({ connectedAt }),
  setEntities: (entities) => set({ entities }),
  setEntityFilter: (entityFilter) => set({ entityFilter }),
  addLog: (level, msg) =>
    set((s) => ({
      logs: [...s.logs.slice(-199), { ts: new Date().toISOString(), level, msg }],
    })),
  clearLogs: () => set({ logs: [] }),
  setPage: (page) => set({ page }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

  connect: async (url) => {
    set({ mode: "offline", msg: "Establishing secure session...", projectUrl: url });
    const res = await apiPost("/api/connect", { project_url: url });
    if (!res.success) {
      const message = String(res.message ?? "Backend unreachable");
      set((s) => ({
        mode: "disconnected",
        msg: message,
        logs: [
          ...s.logs.slice(-199),
          { ts: new Date().toISOString(), level: "error", msg: `Connect failed: ${message}` },
        ],
      }));
      return;
    }
    const session = (res.session ?? {}) as {
      project_url?: string;
      connected_at?: string;
      mode?: string;
    };
    set({
      mode: (session.mode as ConnectionMode) ?? "offline",
      msg: "",
      projectUrl: session.project_url ?? url,
      connectedAt: session.connected_at ?? new Date().toISOString(),
      page: "project",
    });
    set((s) => ({
      logs: [
        ...s.logs.slice(-199),
        { ts: new Date().toISOString(), level: "info", msg: `Connected to ${url}` },
      ],
    }));
    await useNexusStore.getState().refreshEntities();
  },

  disconnectBackend: async () => {
    await apiPost("/api/disconnect", {});
    set({
      mode: "disconnected",
      projectUrl: "",
      connectedAt: null,
      entities: [],
      page: "connect",
    });
  },

  refreshEntities: async () => {
    const collected: EntityEntry[] = [];
    for (const t of ENTITY_TYPES) {
      const res = await apiGet(`/api/entities?entity_type=${encodeURIComponent(t)}`);
      if (res.success && Array.isArray(res.entities)) {
        for (const e of res.entities as Array<{
          type: string;
          id: string;
          fields: Record<string, unknown>;
        }>) {
          collected.push({ type: e.type, id: e.id, fields: e.fields ?? {} });
        }
      }
    }
    const cables = await apiGet("/api/cables");
    if (cables.success && Array.isArray(cables.cables)) {
      for (const c of cables.cables as Array<{
        type: string;
        id: string;
        fields: Record<string, unknown>;
      }>) {
        collected.push({ type: c.type, id: c.id, fields: c.fields ?? {} });
      }
    }
    set({ entities: collected });
  },

  createDevice: async (deviceType, displayName, posX, posY) => {
    const res = await apiPost("/api/devices", {
      device_type: deviceType,
      display_name: displayName,
      position_x: posX,
      position_y: posY,
      params: {},
    });
    if (!res.success) {
      const message = String(res.message ?? "Create failed");
      useNexusStore.getState().addLog("error", `Create device failed: ${message}`);
      return null;
    }
    useNexusStore
      .getState()
      .addLog("info", `Created device: ${deviceType} "${displayName}"`);
    await useNexusStore.getState().refreshEntities();
    return typeof res.created_id === "string" ? res.created_id : null;
  },

  updateDeviceParam: async (deviceId, paramName, value) => {
    const res = await apiPost("/api/parameters", {
      device_id: deviceId,
      param_name: paramName,
      value,
    });
    if (res.success) {
      useNexusStore.getState().addLog("info", `Updated ${paramName} = ${String(value)}`);
      await useNexusStore.getState().refreshEntities();
    } else {
      useNexusStore
        .getState()
        .addLog("error", `Failed to update param ${paramName}: ${String(res.message ?? "unknown")}`);
    }
  },

  setLlmProvider: (llmProvider) => set({ llmProvider, availableModels: [], selectedModel: "" }),
  setSelectedModel: (selectedModel) => set({ selectedModel }),

  refreshModels: async () => {
    const { llmProvider } = useNexusStore.getState();
    const endpoint =
      llmProvider === "ollama"
        ? "http://localhost:11434/api/tags"
        : "http://localhost:1234/v1/models";

    try {
      const resp = await fetch(endpoint);
      if (!resp.ok) throw new Error(`Provider ${llmProvider} unreachable`);

      const data = await resp.json();
      let models: string[] = [];

      if (llmProvider === "ollama") {
        models = data.models.map((m: any) => m.name);
      } else {
        models = data.data.map((m: any) => m.id);
      }

      set({ availableModels: models, isLlmActive: true });
      if (models.length > 0 && !useNexusStore.getState().selectedModel) {
        set({ selectedModel: models[0] });
      }
    } catch (err) {
      set({ availableModels: [], isLlmActive: false });
      console.error("LLM Refresh Error:", err);
    }
  },

  sendMessage: async (content) => {
    const { llmProvider, selectedModel, chatHistory, mode, projectUrl, connectedAt, entities } =
      useNexusStore.getState();
    if (!selectedModel) return;

    // Live backend context so the LLM reasons about the actual project,
    // not a generic DAW. Omitted when disconnected.
    const counts: Record<string, number> = {};
    const idsByType: Record<string, string[]> = {};
    for (const e of entities) {
      counts[e.type] = (counts[e.type] ?? 0) + 1;
      if (!idsByType[e.type]) idsByType[e.type] = [];
      idsByType[e.type].push(e.id);
    }
    const ctxLines = Object.entries(counts).map(
      ([t, n]) => `- ${t}: ${n} (${(idsByType[t] ?? []).slice(0, 5).join(", ")})`,
    );
    const liveContext =
      mode === "disconnected"
        ? null
        : [
            `[Live Nexus project context - backend ${API_BASE}]`,
            `mode: ${mode}, project: ${projectUrl || "(none)"}, connected: ${connectedAt ?? "-"}`,
            `entities: ${entities.length} total`,
            ...ctxLines,
          ].join("\n");
    const sysMsgs = liveContext ? [{ role: "system", content: liveContext }] : [];

    const userMsg: ChatMessage = { role: "user", content, ts: new Date().toISOString() };
    set((s) => ({ chatHistory: [...s.chatHistory, userMsg] }));

    const endpoint =
      llmProvider === "ollama"
        ? "http://localhost:11434/api/chat"
        : "http://localhost:1234/v1/chat/completions";

    try {
      const body =
        llmProvider === "ollama"
          ? {
              model: selectedModel,
              messages: [...sysMsgs, ...chatHistory, userMsg].map((m) => ({
                role: m.role,
                content: m.content,
              })),
              stream: false,
            }
          : {
              model: selectedModel,
              messages: [...sysMsgs, ...chatHistory, userMsg].map((m) => ({
                role: m.role,
                content: m.content,
              })),
            };

      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await resp.json();
      let reply = "";

      if (llmProvider === "ollama") {
        reply = data.message.content;
      } else {
        reply = data.choices[0].message.content;
      }

      set((s) => ({
        chatHistory: [
          ...s.chatHistory,
          { role: "assistant", content: reply, ts: new Date().toISOString() },
        ],
      }));
    } catch (err) {
      set((s) => ({
        chatHistory: [
          ...s.chatHistory,
          {
            role: "assistant",
            content: "Error: Could not reach LLM provider.",
            ts: new Date().toISOString(),
          },
        ],
      }));
    }
  },

  clearChat: () => set({ chatHistory: [] }),
}));
