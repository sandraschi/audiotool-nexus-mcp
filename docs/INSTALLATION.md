# Installation & Setup

This guide covers the technical setup for the **Audiotool Nexus MCP** node.

## 1. Prerequisites

- **Python**: 3.12 or higher (via `uv`).
- **Node.js**: v20.0.0 or higher (webapp only).
- **npm**: v10.0.0 or higher (webapp only).
- **Audiotool Account**: Required for obtaining a PAT (online Node-sidecar use only).

## 2. Installation

Clone the repository and install both stacks:

```powershell
git clone https://github.com/sandraschi/audiotool-nexus-mcp.git
cd audiotool-nexus-mcp
uv sync --extra dev
cd webapp
npm install
```

## 3. Configuration (`.env`)

Copy the example environment file and configure your credentials:

```powershell
cp .env.example .env
```

| Variable | Description | Required |
| :--- | :--- | :--- |
| `AUDIOTOOL_PAT` | Personal Access Token for the MCP server. | Yes (Online) |
| `AUDIOTOOL_TEST_PROJECT_URL` | Project URL used for integration tests. | Optional |

## 4. Authentication

### Personal Access Token (PAT)
The MCP server runs in a headless environment and requires a PAT for authentication.
1. Log in to the [Developer Dashboard](https://developer.audiotool.com).
2. Navigate to [Personal Access Tokens](https://developer.audiotool.com/personal-access-tokens).
3. Create a new token and paste it into your `.env` file as `AUDIOTOOL_PAT`.

### Webapp access
The local dashboard talks to the Python backend over `/api/*` - no OAuth, no Client ID. Just have the backend running (the launcher starts both). A PAT is only needed for online Node-sidecar sync.

## 5. Development Workflow

This project uses **Ruff** (Python) + **Biome** (webapp) for quality control and **Just** for task orchestration.

- **Check Style**: `just lint`
- **Run Tests**: `npm test` (webapp) and `uv run pytest` (backend)
- **Launch everything**: double-click `mcp-central-docs/starts/audiotool-nexus-start.bat` (backend **11172** + frontend **11224**)
