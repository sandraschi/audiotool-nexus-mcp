"""Bridge unit tests - offline mirror behaviour."""

from audiotool_nexus_mcp.bridge import ALL_DEVICE_TYPES, NexusBridge


def test_connect_disconnect_cycle():
    b = NexusBridge()
    assert b.get_mode() == "disconnected"
    s = b.connect("https://beta.audiotool.com/studio?project=x")
    assert s.mode == "offline"
    assert b.is_connected()
    b.disconnect()
    assert b.get_mode() == "disconnected"


def test_create_and_query_device():
    b = NexusBridge()
    b.connect("https://beta.audiotool.com/studio?project=x")
    created = b.create_device("heisenberg", "lead-1")
    assert created["type"] == "heisenberg"
    found = b.query_by_type("heisenberg")
    assert len(found) == 1
    assert found[0]["id"] == created["id"]


def test_rejects_unknown_device():
    b = NexusBridge()
    b.connect("https://beta.audiotool.com/studio?project=x")
    try:
        b.create_device("not-a-device")
    except ValueError:
        return
    msg = "unknown device type was accepted"
    raise AssertionError(msg)


def test_all_device_types_known():
    assert "heisenberg" in ALL_DEVICE_TYPES
    assert "stompboxDelay" in ALL_DEVICE_TYPES


def test_cable_roundtrip():
    b = NexusBridge()
    b.connect("https://beta.audiotool.com/studio?project=x")
    a = b.create_device("heisenberg")["id"]
    c = b.create_device("stompboxDelay")["id"]
    cable = b.create_cable(a, c, "lead-bus")
    assert cable["fields"]["from"] == a
    assert len(b.list_cables()) == 1
