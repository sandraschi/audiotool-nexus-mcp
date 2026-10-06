# Architecture & Design

This document outlines the technical architecture of the **Audiotool Nexus MCP** node.

## 1. System Overview

Three components serve the Audiotool NEXUS ecosystem:

1.  **Backend (Python)**: FastMCP + FastAPI on port **11172**. Owns session state and serves both the MCP surface (stdio for agents, streamable HTTP on `/mcp`) and the REST surface (`/api/*`) the dashboard consumes. See `src/audiotool_nexus_mcp/`.
2.  **Node sidecar**: The original `@audiotool/nexus` bridge (`src/nexus-bridge.ts`, stdio MCP). Retained for **online** live-sync to the Audiotool cloud until PAT-in-Node stabilises upstream.
3.  **Industrial Dashboard (React)**: Vite webapp on port **11224**. Talks to the Python backend over `/api/*` only - it never fakes a session.

## 2. The `NexusBridge` Pattern

Session logic lives in the Python `NexusBridge` (`src/audiotool_nexus_mcp/bridge.py`), an offline-first mirror of the JS SDK surface:

-   **Offline mode (default)**: A local in-memory document supports all structural operations (devices, cables, queries) for testing and development. Responses always say so - offline edits never pretend to sync.
-   **Online mode**: Live cloud sync rides the Node sidecar. When `AUDIOTOOL_PAT` is set the Python bridge reports `has_token: true` and tells the caller exactly that instead of faking it.

## 3. Tooling & Quality Stack (SOTA 14.1)

This project adheres to the **Industrial Fleet Standards** established in 2026:

-   **Quality Engine**: [Biome](https://biomejs.dev/) for the webapp, [Ruff](https://astral.sh/ruff/) for Python.
-   **Test Framework**: [Vitest](https://vitest.dev/) for the webapp, [pytest](https://pytest.org/) for the Python backend (`tests/`).
-   **Mocking Strategy**: No undeclared mocks. The Python bridge is genuinely offline-first; the dashboard's mixer/sampler visuals are labelled illustrative ambience, not measurements.

## 4. Port Configuration

| Port | Service | Protocol |
| :--- | :--- | :--- |
| **11172** | Backend (FastAPI + MCP HTTP on `/mcp`) | HTTP |
| **11224** | Webapp (Vite) | HTTP |

Agents can also reach the MCP server over stdio (`audiotool-nexus-mcp --mode stdio`). The old 10900 frontend port collided with teleoperator-mcp and is retired.
