"""Audiotool Nexus MCP - fleet-standard FastMCP + FastAPI dual surface.

REST for the webapp, MCP (stdio + streamable HTTP on /mcp) for agents.
Stateless offline-first bridge: no SQLite, so no stdio-proxy probe needed.
Online live-sync stays on the Node sidecar until the NEXUS SDK stabilises.
"""

from __future__ import annotations

import argparse
import logging
import time
from contextlib import asynccontextmanager
from dataclasses import asdict
from typing import Annotated, Any

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastmcp import FastMCP
from pydantic import BaseModel, Field

from .bridge import ALL_DEVICE_TYPES, KNOWN_ENTITY_TYPES, NexusBridge

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger("audiotool-nexus-mcp")

start_time = time.time()
mcp = FastMCP("audiotool-nexus-mcp")
bridge = NexusBridge()

_READ_ONLY = {"readOnlyHint": True}
_MUTATING = {"destructiveHint": False}


def _session_dict() -> dict | None:
    s = bridge.get_session()
    return asdict(s) if s is not None else None


def _offline_note() -> str:
    if bridge.has_token():
        return "AUDIOTOOL_PAT present, but live sync rides the Node sidecar - this build serves offline mirror."
    return "No AUDIOTOOL_PAT set. Offline mirror only - edits do not sync to Audiotool cloud."


# -- MCP tools (names mirror the Node server so clients do not break) --


@mcp.tool(annotations=_READ_ONLY)
async def nexus_status() -> dict:
    """Return Nexus session status: mode, project URL, token presence, entity counts.

    ## Return Format
    {success, connected, mode, has_token, session, note}

    ## Examples
    nexus_status()
    """
    return {
        "success": True,
        "connected": bridge.is_connected(),
        "mode": bridge.get_mode(),
        "has_token": bridge.has_token(),
        "session": _session_dict(),
        "note": _offline_note(),
    }


@mcp.tool(annotations=_MUTATING)
async def nexus_connect(
    project_url: Annotated[str, Field(description="Full Audiotool project URL")],
) -> dict:
    """Connect to an Audiotool project (offline mirror in this build).

    ## Return Format
    {success, message, session}

    ## Examples
    nexus_connect(project_url="https://beta.audiotool.com/studio?project=abc123")
    """
    session = bridge.connect(project_url)
    return {
        "success": True,
        "message": f"Connected offline to {session.project_url}",
        "session": asdict(session),
    }


@mcp.tool(annotations=_MUTATING)
async def nexus_disconnect() -> dict:
    """Disconnect the session and drop the local document.

    ## Return Format
    {success, message, disconnected_from}

    ## Examples
    nexus_disconnect()
    """
    prev = bridge.get_session()
    bridge.disconnect()
    return {
        "success": True,
        "message": "Disconnected",
        "disconnected_from": prev.project_url if prev else "(none)",
    }


@mcp.tool(annotations=_READ_ONLY)
async def nexus_get_project_info() -> dict:
    """Summarise the project: session, entity counts, known SDK types.

    ## Return Format
    {success, session, entity_counts, known_entity_types, sdk_version}

    ## Examples
    nexus_get_project_info()
    """
    session = bridge.get_session()
    if session is None:
        return {"success": False, "message": "No active session. Call nexus_connect first."}
    counts: dict[str, int] = {}
    for t in KNOWN_ENTITY_TYPES:
        found = bridge.query_by_type(t)
        if found:
            counts[t] = len(found)
    return {
        "success": True,
        "session": asdict(session),
        "entity_counts": counts,
        "known_entity_types": list(KNOWN_ENTITY_TYPES),
        "sdk_version": session.sdk_version,
    }


@mcp.tool(annotations=_READ_ONLY)
async def nexus_query_entities(
    entity_type: Annotated[str, Field(description="NEXUS entity type, e.g. heisenberg")],
) -> dict:
    """Query entities of a given type in the current project.

    ## Return Format
    {success, entity_type, count, entities}

    ## Examples
    nexus_query_entities(entity_type="heisenberg")
    """
    try:
        entities = bridge.query_by_type(entity_type)
    except RuntimeError as exc:
        return {"success": False, "message": str(exc)}
    return {
        "success": True,
        "entity_type": entity_type,
        "count": len(entities),
        "entities": entities,
    }


@mcp.tool(annotations=_READ_ONLY)
async def nexus_list_devices() -> dict:
    """List devices grouped into instruments and effects.

    ## Return Format
    {success, total, instruments, effects}

    ## Examples
    nexus_list_devices()
    """
    try:
        result = bridge.list_devices()
    except RuntimeError as exc:
        return {"success": False, "message": str(exc)}
    return {"success": True, **result}


@mcp.tool(annotations=_MUTATING)
async def nexus_create_device(
    device_type: Annotated[str, Field(description=f"One of: {', '.join(ALL_DEVICE_TYPES)}")],
    display_name: Annotated[str, Field(description="Label shown in the DAW")] = "",
    position_x: Annotated[float, Field(description="Canvas X in px")] = 100,
    position_y: Annotated[float, Field(description="Canvas Y in px")] = 150,
    params: Annotated[dict[str, Any], Field(description="Extra device params")] | None = None,
) -> dict:
    """Create a device in the local project document.

    ## Return Format
    {success, device_type, created_id, note}

    ## Examples
    nexus_create_device(device_type="heisenberg", display_name="lead-1")
    """
    try:
        created = bridge.create_device(
            device_type, display_name, position_x, position_y, params or {}
        )
    except (RuntimeError, ValueError) as exc:
        return {"success": False, "message": str(exc)}
    return {
        "success": True,
        "device_type": device_type,
        "created_id": created["id"],
        "note": "Offline mirror - not synced to Audiotool cloud.",
    }


@mcp.tool(annotations=_MUTATING)
async def nexus_set_parameter(
    device_id: Annotated[str, Field(description="Target device id")] = "",
    param_name: Annotated[str, Field(description="Parameter name")] = "",
    value: Annotated[Any, Field(description="New value")] = None,
) -> dict:
    """Set a parameter on an existing device.

    ## Return Format
    {success, message}

    ## Examples
    nexus_set_parameter(device_id="nexus/heisenberg/ab12cd34", param_name="mix", value=0.5)
    """
    try:
        bridge.set_parameter(device_id, param_name, value)
    except (RuntimeError, KeyError) as exc:
        return {"success": False, "message": str(exc)}
    return {"success": True, "message": f"Updated {device_id}: {param_name}={value}"}


@mcp.tool(annotations=_MUTATING)
async def nexus_create_cable(
    from_id: Annotated[str, Field(description="Source entity id")] = "",
    to_id: Annotated[str, Field(description="Target entity id")] = "",
    label: Annotated[str, Field(description="Cable label")] = "",
) -> dict:
    """Patch a cable between two entities.

    ## Return Format
    {success, created_id}

    ## Examples
    nexus_create_cable(from_id="a", to_id="b")
    """
    try:
        created = bridge.create_cable(from_id, to_id, label)
    except (RuntimeError, KeyError) as exc:
        return {"success": False, "message": str(exc)}
    return {"success": True, "created_id": created["id"]}


@mcp.tool(annotations=_READ_ONLY)
async def show_nexus_status_card() -> dict:
    """Show Nexus session status as a rich Prefab card.

    ## Return Format
    PrefabApp card (in-chat rich UI) or dict fallback if prefab_ui unavailable.

    ## Examples
    show_nexus_status_card()
    """
    stats = {
        "mode": bridge.get_mode(),
        "connected": bridge.is_connected(),
        "has_token": bridge.has_token(),
        "session": _session_dict(),
    }
    try:
        from prefab_ui import PrefabApp, ToolResult  # type: ignore[import-not-found]

        card = PrefabApp()
        card.add_header("Audiotool Nexus - Session", subtitle=f"Mode: {stats['mode']}")  # type: ignore[attr-defined]
        card.add_stat_grid(  # type: ignore[attr-defined]
            [
                ("Connected", "Yes" if stats["connected"] else "No"),
                ("Mode", str(stats["mode"])),
                ("PAT", "Set" if stats["has_token"] else "Missing"),
            ]
        )
        return ToolResult(content=str(card), structured_content=card)
    except ImportError:
        return {"success": True, "message": "Nexus session status", **stats}


# -- REST surface for the webapp --


class ConnectBody(BaseModel):
    """Connect request body."""

    project_url: str = ""


class DeviceBody(BaseModel):
    """Create-device request body."""

    device_type: str
    display_name: str = ""
    position_x: float = 100
    position_y: float = 150
    params: dict[str, Any] = Field(default_factory=dict)


class ParamBody(BaseModel):
    """Set-parameter request body."""

    device_id: str
    param_name: str
    value: Any = None


class CableBody(BaseModel):
    """Create-cable request body."""

    from_id: str
    to_id: str
    label: str = ""


_mcp_http = mcp.http_app(path="/")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Fold the MCP sub-app lifespan into the parent (BUG-038)."""
    async with _mcp_http.router.lifespan_context(_mcp_http):
        yield


app = FastAPI(title="audiotool-nexus-mcp", version="0.3.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:11224", "http://localhost:11224"],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def api_health() -> dict:
    """Health probe for the fleet launcher."""
    return {"status": "ok", "uptime_s": round(time.time() - start_time, 1)}


@app.get("/api/status")
async def api_status() -> dict:
    """Session status for the webapp (mirrors nexus_status)."""
    return await nexus_status()


@app.post("/api/connect")
async def api_connect(body: ConnectBody) -> dict:
    """Open a session for a project URL."""
    return await nexus_connect(project_url=body.project_url)


@app.post("/api/disconnect")
async def api_disconnect() -> dict:
    """Close the session."""
    return await nexus_disconnect()


@app.get("/api/entities")
async def api_entities(entity_type: str = "") -> dict:
    """Query entities by type."""
    return await nexus_query_entities(entity_type=entity_type)


@app.get("/api/devices")
async def api_devices() -> dict:
    """List devices grouped by category."""
    return await nexus_list_devices()


@app.post("/api/devices")
async def api_create_device(body: DeviceBody) -> JSONResponse:
    """Create a device; 400 on unknown type."""
    result = await nexus_create_device(
        device_type=body.device_type,
        display_name=body.display_name,
        position_x=body.position_x,
        position_y=body.position_y,
        params=body.params,
    )
    status = 200 if result.get("success") else 400
    return JSONResponse(content=result, status_code=status)


@app.post("/api/parameters")
async def api_set_parameter(body: ParamBody) -> JSONResponse:
    """Set a device parameter."""
    result = await nexus_set_parameter(
        device_id=body.device_id, param_name=body.param_name, value=body.value
    )
    status = 200 if result.get("success") else 404
    return JSONResponse(content=result, status_code=status)


@app.post("/api/cables")
async def api_create_cable(body: CableBody) -> JSONResponse:
    """Patch a cable."""
    result = await nexus_create_cable(from_id=body.from_id, to_id=body.to_id, label=body.label)
    status = 200 if result.get("success") else 404
    return JSONResponse(content=result, status_code=status)


@app.get("/api/cables")
async def api_list_cables() -> dict:
    """List patched cables."""
    try:
        cables = bridge.list_cables()
    except RuntimeError as exc:
        return {"success": False, "message": str(exc)}
    return {"success": True, "count": len(cables), "cables": cables}


app.mount("/mcp", _mcp_http)


def main() -> None:
    """Dual transport: stdio for agents, http for the webapp/daemon."""
    parser = argparse.ArgumentParser(description="audiotool-nexus-mcp server")
    parser.add_argument("--mode", choices=["stdio", "http"], default="stdio")
    parser.add_argument("--port", type=int, default=11172)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()

    if args.mode == "stdio":
        mcp.run(transport="stdio")
        return

    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
