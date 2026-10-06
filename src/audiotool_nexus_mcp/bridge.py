"""NexusBridge - Python mirror of the Node @audiotool/nexus bridge.

Reality check (SDK v0.0.12): the JS SDK's login/OAuth flow is browser-only
and PAT-in-Node support is still TBD upstream. This bridge therefore runs
OFFLINE-first: a local in-memory document that supports all structural
operations (devices, cables, timeline, queries) for testing and development.

Online mode (live sync to Audiotool cloud) stays on the Node sidecar
(src/nexus-bridge.ts) until the SDK stabilises. When AUDIOTOOL_PAT is set
this bridge reports has_token=True and tells the caller exactly that -
it never pretends an offline edit was synced.
"""

from __future__ import annotations

import os
import time
import uuid
from dataclasses import dataclass, field

SDK_VERSION = "0.0.12"

INSTRUMENT_TYPES = ("heisenberg", "pulverisateur", "bassline", "tonematrix")
EFFECT_TYPES = ("stompboxDelay", "stompboxReverb", "stompboxDistortion")
ALL_DEVICE_TYPES = INSTRUMENT_TYPES + EFFECT_TYPES
KNOWN_ENTITY_TYPES = ALL_DEVICE_TYPES + (
    "noteTrack",
    "noteRegion",
    "desktopAudioCable",
)


@dataclass
class SessionInfo:
    """Active Nexus session metadata."""

    project_url: str
    mode: str  # offline | online
    connected_at: str
    entity_counts: dict[str, int] = field(default_factory=dict)
    sdk_version: str = SDK_VERSION


class NexusBridge:
    """In-memory Nexus document - offline mirror of the JS SDK surface."""

    def __init__(self) -> None:
        self._entities: dict[str, dict] = {}
        self._session: SessionInfo | None = None
        self._cables: dict[str, dict] = {}

    # -- auth / session --

    def has_token(self) -> bool:
        """Whether AUDIOTOOL_PAT is present in the environment."""
        return bool(os.getenv("AUDIOTOOL_PAT"))

    def get_session(self) -> SessionInfo | None:
        """Return the active session, if any."""
        return self._session

    def is_connected(self) -> bool:
        """Whether a session document is open."""
        return self._session is not None

    def get_mode(self) -> str:
        """disconnected | offline | online."""
        if self._session is None:
            return "disconnected"
        return self._session.mode

    def connect(self, project_url: str) -> SessionInfo:
        """Open (or re-open) a local offline document for a project URL."""
        self.disconnect()
        self._session = SessionInfo(
            project_url=project_url or "(offline)",
            mode="offline",
            connected_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            entity_counts=self._count_entities(),
        )
        return self._session

    def disconnect(self) -> None:
        """Close the session and drop the local document."""
        self._entities.clear()
        self._cables.clear()
        self._session = None

    def _require_session(self) -> None:
        if self._session is None:
            msg = "No active Nexus session. Call nexus_connect first with a project URL."
            raise RuntimeError(msg)

    # -- queries --

    def query_by_type(self, entity_type: str) -> list[dict]:
        """Return all entities of a given type as serialisable dicts."""
        self._require_session()
        out = []
        for eid, ent in self._entities.items():
            if ent["type"] == entity_type:
                out.append({"type": ent["type"], "id": eid, "fields": dict(ent["fields"])})
        for cid, cable in self._cables.items():
            if entity_type in ("desktopAudioCable", "cable") and cable["type"] == "cable":
                out.append(
                    {"type": "desktopAudioCable", "id": cid, "fields": dict(cable["fields"])}
                )
        return out

    def list_devices(self) -> dict:
        """List instruments and effects grouped by category."""
        self._require_session()
        instruments: list[dict] = []
        effects: list[dict] = []
        for eid, ent in self._entities.items():
            entry = {"type": ent["type"], "id": eid, "fields": dict(ent["fields"])}
            if ent["type"] in INSTRUMENT_TYPES:
                instruments.append({**entry, "category": "instrument"})
            elif ent["type"] in EFFECT_TYPES:
                effects.append({**entry, "category": "effect"})
        return {
            "total": len(instruments) + len(effects),
            "instruments": instruments,
            "effects": effects,
        }

    # -- mutations --

    def create_device(
        self,
        device_type: str,
        display_name: str = "",
        position_x: float = 100,
        position_y: float = 150,
        params: dict | None = None,
    ) -> dict:
        """Insert a device entity into the local document."""
        self._require_session()
        if device_type not in ALL_DEVICE_TYPES:
            msg = f"Unknown device type: {device_type!r}"
            raise ValueError(msg)
        eid = f"nexus/{device_type}/{uuid.uuid4().hex[:8]}"
        fields: dict = {
            "displayName": display_name or f"{device_type}-1",
            "positionX": position_x,
            "positionY": position_y,
        }
        fields.update(params or {})
        self._entities[eid] = {"type": device_type, "fields": fields}
        if self._session is not None:
            self._session.entity_counts = self._count_entities()
        return {"id": eid, "type": device_type, "fields": fields}

    def set_parameter(self, device_id: str, param_name: str, value: object) -> None:
        """Set a field value on an existing device."""
        self._require_session()
        ent = self._entities.get(device_id)
        if ent is None:
            msg = f"Entity not found: {device_id}"
            raise KeyError(msg)
        ent["fields"][param_name] = value

    def create_cable(self, from_id: str, to_id: str, label: str = "") -> dict:
        """Patch a cable between two entities (local mirror)."""
        self._require_session()
        if from_id not in self._entities:
            msg = f"Source entity not found: {from_id}"
            raise KeyError(msg)
        if to_id not in self._entities:
            msg = f"Target entity not found: {to_id}"
            raise KeyError(msg)
        cid = f"nexus/cable/{uuid.uuid4().hex[:8]}"
        fields = {"from": from_id, "to": to_id, "label": label}
        self._cables[cid] = {"type": "cable", "fields": fields}
        return {"id": cid, "fields": fields}

    def list_cables(self) -> list[dict]:
        """Return all patched cables."""
        self._require_session()
        return [
            {"type": "desktopAudioCable", "id": cid, "fields": dict(c["fields"])}
            for cid, c in self._cables.items()
        ]

    # -- internals --

    def _count_entities(self) -> dict[str, int]:
        counts: dict[str, int] = {}
        for ent in self._entities.values():
            counts[ent["type"]] = counts.get(ent["type"], 0) + 1
        if self._cables:
            counts["desktopAudioCable"] = len(self._cables)
        return counts
