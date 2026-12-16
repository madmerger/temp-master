import time
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

import aiosqlite
import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.main import (
    MeterDevice,
    MeterReading,
    TimeScale,
    app,
    data_store,
    init_database,
    save_reading_to_db,
)


@pytest.fixture
def client(reset_data_store) -> TestClient:
    return TestClient(app)


class TestHealthzEndpoint:
    def test_healthz_returns_ok(self, client):
        response = client.get("/healthz")
        
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}


class TestGetMetersEndpoint:
    def test_get_meters_empty(self, client):
        response = client.get("/api/meters")
        
        assert response.status_code == 200
        data = response.json()
        assert data["meters"] == []
        assert data["last_updated"] is None

    def test_get_meters_with_devices(self, client, reset_data_store):
        now = datetime.now(timezone.utc)
        data_store.devices["device-001"] = MeterDevice(
            device_id="device-001",
            device_name="Test Meter",
            device_type="Meter",
            current_temperature=25.5,
            current_humidity=60,
            battery=85,
            last_updated=now,
        )
        
        response = client.get("/api/meters")
        
        assert response.status_code == 200
        data = response.json()
        assert len(data["meters"]) == 1
        assert data["meters"][0]["device_id"] == "device-001"
        assert data["meters"][0]["device_name"] == "Test Meter"
        assert data["meters"][0]["current_temperature"] == 25.5

    def test_get_meters_multiple_devices(self, client, reset_data_store):
        now = datetime.now(timezone.utc)
        data_store.devices["device-001"] = MeterDevice(
            device_id="device-001",
            device_name="Meter 1",
            device_type="Meter",
            last_updated=now,
        )
        data_store.devices["device-002"] = MeterDevice(
            device_id="device-002",
            device_name="Meter 2",
            device_type="MeterPlus",
            last_updated=now - timedelta(hours=1),
        )
        
        response = client.get("/api/meters")
        
        assert response.status_code == 200
        data = response.json()
        assert len(data["meters"]) == 2


class TestGetMeterHistoryEndpoint:
    def test_get_meter_history_not_found(self, client):
        response = client.get("/api/meters/nonexistent-device/history")
        
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    async def test_get_meter_history_hour_scale(self, client, reset_data_store, temp_db_path):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            now = datetime.now(timezone.utc)
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
            )
            
            for i in range(5):
                reading = MeterReading(
                    timestamp=now - timedelta(minutes=i * 10),
                    temperature=25.0 + i,
                    humidity=60,
                )
                await save_reading_to_db("device-001", reading)
            
            response = client.get("/api/meters/device-001/history?time_scale=hour")
            
            assert response.status_code == 200
            data = response.json()
            assert data["device_id"] == "device-001"
            assert data["time_scale"] == "hour"
            assert len(data["history"]) == 5
        finally:
            main_module.DB_PATH = original_db_path

    async def test_get_meter_history_day_scale(self, client, reset_data_store, temp_db_path):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            now = datetime.now(timezone.utc)
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
            )
            
            for i in range(10):
                reading = MeterReading(
                    timestamp=now - timedelta(hours=i * 2),
                    temperature=25.0 + i,
                    humidity=60,
                )
                await save_reading_to_db("device-001", reading)
            
            response = client.get("/api/meters/device-001/history?time_scale=day")
            
            assert response.status_code == 200
            data = response.json()
            assert data["time_scale"] == "day"
        finally:
            main_module.DB_PATH = original_db_path

    async def test_get_meter_history_week_scale(self, client, reset_data_store, temp_db_path):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            now = datetime.now(timezone.utc)
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
            )
            
            for i in range(7):
                reading = MeterReading(
                    timestamp=now - timedelta(days=i),
                    temperature=25.0 + i,
                    humidity=60,
                )
                await save_reading_to_db("device-001", reading)
            
            response = client.get("/api/meters/device-001/history?time_scale=week")
            
            assert response.status_code == 200
            data = response.json()
            assert data["time_scale"] == "week"
            assert len(data["history"]) == 7
        finally:
            main_module.DB_PATH = original_db_path

    async def test_get_meter_history_month_scale(self, client, reset_data_store, temp_db_path):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            now = datetime.now(timezone.utc)
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
            )
            
            for i in range(30):
                reading = MeterReading(
                    timestamp=now - timedelta(days=i),
                    temperature=25.0,
                    humidity=60,
                )
                await save_reading_to_db("device-001", reading)
            
            response = client.get("/api/meters/device-001/history?time_scale=month")
            
            assert response.status_code == 200
            data = response.json()
            assert data["time_scale"] == "month"
        finally:
            main_module.DB_PATH = original_db_path

    async def test_get_meter_history_year_scale(self, client, reset_data_store, temp_db_path):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            now = datetime.now(timezone.utc)
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
            )
            
            for i in range(12):
                reading = MeterReading(
                    timestamp=now - timedelta(days=i * 30),
                    temperature=25.0,
                    humidity=60,
                )
                await save_reading_to_db("device-001", reading)
            
            response = client.get("/api/meters/device-001/history?time_scale=year")
            
            assert response.status_code == 200
            data = response.json()
            assert data["time_scale"] == "year"
        finally:
            main_module.DB_PATH = original_db_path

    async def test_get_meter_history_returns_device_info(self, client, reset_data_store, temp_db_path):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
                current_temperature=25.5,
            )
            
            response = client.get("/api/meters/device-001/history?time_scale=hour")
            
            assert response.status_code == 200
            data = response.json()
            assert data["device"] is not None
            assert data["device"]["device_id"] == "device-001"
            assert data["device"]["device_name"] == "Test Meter"
        finally:
            main_module.DB_PATH = original_db_path


class TestRefreshMetersEndpoint:
    def test_refresh_meters_no_credentials(self, client):
        with patch.object(main_module, "SWITCHBOT_TOKEN", ""), \
             patch.object(main_module, "SWITCHBOT_SECRET", ""):
            response = client.post("/api/meters/refresh")
            
            assert response.status_code == 500
            assert "credentials not configured" in response.json()["detail"].lower()

    def test_refresh_meters_success(self, client, reset_data_store):
        with patch.object(main_module, "SWITCHBOT_TOKEN", "test-token"), \
             patch.object(main_module, "SWITCHBOT_SECRET", "test-secret"), \
             patch("app.main.collect_data", new_callable=AsyncMock) as mock_collect:
            
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
            )
            
            response = client.post("/api/meters/refresh")
            
            assert response.status_code == 200
            data = response.json()
            assert data["status"] == "ok"
            assert data["meters_count"] == 1
            mock_collect.assert_called_once()


class TestGetStatusEndpoint:
    def test_get_status_configured(self, client, reset_data_store):
        with patch.object(main_module, "SWITCHBOT_TOKEN", "test-token"), \
             patch.object(main_module, "SWITCHBOT_SECRET", "test-secret"):
            
            data_store.devices["device-001"] = MeterDevice(
                device_id="device-001",
                device_name="Test Meter",
                device_type="Meter",
            )
            
            response = client.get("/api/status")
            
            assert response.status_code == 200
            data = response.json()
            assert data["configured"] is True
            assert data["meters_count"] == 1
            assert data["collection_interval"] == 3600

    def test_get_status_not_configured(self, client, reset_data_store):
        with patch.object(main_module, "SWITCHBOT_TOKEN", ""), \
             patch.object(main_module, "SWITCHBOT_SECRET", ""):
            response = client.get("/api/status")
            
            assert response.status_code == 200
            data = response.json()
            assert data["configured"] is False

    def test_get_status_rate_limited(self, client, reset_data_store):
        data_store.backoff_until = time.time() + 60
        
        with patch.object(main_module, "SWITCHBOT_TOKEN", "test-token"), \
             patch.object(main_module, "SWITCHBOT_SECRET", "test-secret"):
            response = client.get("/api/status")
            
            assert response.status_code == 200
            data = response.json()
            assert data["is_rate_limited"] is True
            assert data["backoff_remaining"] > 0

    def test_get_status_not_rate_limited(self, client, reset_data_store):
        data_store.backoff_until = 0
        
        with patch.object(main_module, "SWITCHBOT_TOKEN", "test-token"), \
             patch.object(main_module, "SWITCHBOT_SECRET", "test-secret"):
            response = client.get("/api/status")
            
            assert response.status_code == 200
            data = response.json()
            assert data["is_rate_limited"] is False
            assert data["backoff_remaining"] == 0


def _valid_import_payload(**overrides):
    device = {
        "device_id": "device-001",
        "device_name": "Imported Meter",
        "device_type": "Meter",
        "readings": [],
    }
    device.update(overrides)
    return {"devices": [device]}


async def _assert_rejected_import_without_side_effects(response, expected_status):
    assert response.status_code == expected_status
    assert data_store.devices == {}
    async with aiosqlite.connect(main_module.DB_PATH) as db:
        async with db.execute("SELECT COUNT(*) FROM devices") as cursor:
            assert (await cursor.fetchone())[0] == 0
        async with db.execute("SELECT COUNT(*) FROM readings") as cursor:
            assert (await cursor.fetchone())[0] == 0


class TestImportDataEndpoint:
    async def test_import_data_creates_devices(
        self, client, reset_data_store, temp_db_path, import_token
    ):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            import_data = {
                "devices": [
                    {
                        "device_id": "device-001",
                        "device_name": "Imported Meter",
                        "device_type": "Meter",
                        "current_temperature": 25.5,
                        "current_humidity": 60,
                        "battery": 85,
                        "last_updated": "2024-01-01T12:00:00Z",
                        "readings": [],
                    }
                ]
            }
            
            response = client.post("/api/import", json=import_data, headers=import_token)
            
            assert response.status_code == 200
            data = response.json()
            assert data["status"] == "ok"
            assert data["imported_devices"] == 1
            assert data["imported_readings"] == 0
            
            assert "device-001" in data_store.devices
            assert data_store.devices["device-001"].device_name == "Imported Meter"
        finally:
            main_module.DB_PATH = original_db_path

    async def test_import_data_creates_readings(
        self, client, reset_data_store, temp_db_path, import_token
    ):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            import_data = {
                "devices": [
                    {
                        "device_id": "device-001",
                        "device_name": "Imported Meter",
                        "device_type": "Meter",
                        "readings": [
                            {
                                "timestamp": "2024-01-01T11:00:00Z",
                                "temperature": 24.5,
                                "humidity": 58,
                                "battery": 86,
                            },
                            {
                                "timestamp": "2024-01-01T12:00:00Z",
                                "temperature": 25.5,
                                "humidity": 60,
                                "battery": 85,
                            },
                        ],
                    }
                ]
            }
            
            response = client.post("/api/import", json=import_data, headers=import_token)
            
            assert response.status_code == 200
            data = response.json()
            assert data["imported_devices"] == 1
            assert data["imported_readings"] == 2
            assert data_store.history["device-001"] == []
        finally:
            main_module.DB_PATH = original_db_path

    async def test_import_data_multiple_devices(
        self, client, reset_data_store, temp_db_path, import_token
    ):
        original_db_path = main_module.DB_PATH
        main_module.DB_PATH = temp_db_path
        
        try:
            await init_database()
            
            import_data = {
                "devices": [
                    {
                        "device_id": "device-001",
                        "device_name": "Meter 1",
                        "device_type": "Meter",
                        "readings": [],
                    },
                    {
                        "device_id": "device-002",
                        "device_name": "Meter 2",
                        "device_type": "MeterPlus",
                        "readings": [],
                    },
                ]
            }
            
            response = client.post("/api/import", json=import_data, headers=import_token)
            
            assert response.status_code == 200
            data = response.json()
            assert data["imported_devices"] == 2
            
            assert "device-001" in data_store.devices
            assert "device-002" in data_store.devices
        finally:
            main_module.DB_PATH = original_db_path

    def test_import_data_empty_devices(self, client, reset_data_store, import_token):
        import_data = {"devices": []}
        
        response = client.post("/api/import", json=import_data, headers=import_token)
        
        assert response.status_code == 200
        data = response.json()
        assert data["imported_devices"] == 0
        assert data["imported_readings"] == 0

    async def test_import_requires_authorization(self, client, reset_data_store, import_token):
        response = client.post("/api/import", json=_valid_import_payload())

        await _assert_rejected_import_without_side_effects(response, 401)
        assert response.headers["www-authenticate"] == "Bearer"

    async def test_import_rejects_wrong_token(self, client, reset_data_store, import_token):
        response = client.post(
            "/api/import",
            json=_valid_import_payload(),
            headers={"Authorization": "Bearer wrong-token"},
        )

        await _assert_rejected_import_without_side_effects(response, 401)

    async def test_import_is_disabled_without_configured_token(
        self, client, reset_data_store, import_token
    ):
        with patch("app.main.IMPORT_API_TOKEN", ""):
            response = client.post(
                "/api/import",
                json=_valid_import_payload(),
                headers=import_token,
            )

        await _assert_rejected_import_without_side_effects(response, 403)

    async def test_import_authenticates_before_parsing_body(
        self, client, reset_data_store, import_token
    ):
        response = client.post(
            "/api/import",
            content=b"{invalid json",
            headers={"Content-Type": "application/json"},
        )

        await _assert_rejected_import_without_side_effects(response, 401)

    async def test_import_rejects_too_many_devices(
        self, client, reset_data_store, import_token
    ):
        response = client.post(
            "/api/import",
            json={"devices": [_valid_import_payload()["devices"][0]] * (main_module.MAX_IMPORT_DEVICES + 1)},
            headers=import_token,
        )

        await _assert_rejected_import_without_side_effects(response, 422)

    async def test_import_rejects_too_many_readings(
        self, client, reset_data_store, import_token
    ):
        readings = [
            {
                "timestamp": "2024-01-01T12:00:00Z",
                "temperature": 25,
                "humidity": 60,
            }
        ] * (main_module.MAX_IMPORT_READINGS_PER_DEVICE + 1)
        response = client.post(
            "/api/import",
            json=_valid_import_payload(readings=readings),
            headers=import_token,
        )

        await _assert_rejected_import_without_side_effects(response, 422)

    @pytest.mark.parametrize(
        ("field", "value"),
        [
            ("current_temperature", 1000),
            ("current_humidity", 101),
            ("device_id", "../x"),
            ("device_name", "x" * 129),
        ],
    )
    async def test_import_rejects_invalid_device_fields(
        self, client, reset_data_store, import_token, field, value
    ):
        response = client.post(
            "/api/import",
            json=_valid_import_payload(**{field: value}),
            headers=import_token,
        )

        await _assert_rejected_import_without_side_effects(response, 422)

    async def test_import_rejects_future_timestamp(
        self, client, reset_data_store, import_token
    ):
        future_timestamp = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        response = client.post(
            "/api/import",
            json=_valid_import_payload(
                readings=[
                    {
                        "timestamp": future_timestamp,
                        "temperature": 25,
                        "humidity": 60,
                    }
                ]
            ),
            headers=import_token,
        )

        await _assert_rejected_import_without_side_effects(response, 422)

    async def test_import_rejects_oversized_body(
        self, client, reset_data_store, import_token
    ):
        with patch("app.main.IMPORT_MAX_BODY_BYTES", 1000):
            response = client.post(
                "/api/import",
                content=b"x" * 1001,
                headers={**import_token, "Content-Type": "application/json"},
            )

        await _assert_rejected_import_without_side_effects(response, 413)

    async def test_import_does_not_duplicate_readings(
        self, client, reset_data_store, import_token
    ):
        payload = _valid_import_payload(
            readings=[
                {
                    "timestamp": "2024-01-01T12:00:00Z",
                    "temperature": 25,
                    "humidity": 60,
                }
            ]
        )
        first_response = client.post("/api/import", json=payload, headers=import_token)
        second_response = client.post("/api/import", json=payload, headers=import_token)

        assert first_response.status_code == 200
        assert first_response.json()["imported_readings"] == 1
        assert second_response.status_code == 200
        assert second_response.json()["imported_readings"] == 0
        assert data_store.history["device-001"] == []
        async with aiosqlite.connect(main_module.DB_PATH) as db:
            async with db.execute("SELECT COUNT(*) FROM readings") as cursor:
                assert (await cursor.fetchone())[0] == 1

    async def test_import_preserves_timestamp_offset_when_deduplicating(
        self, client, reset_data_store, import_token
    ):
        timestamp = "2024-01-01T21:00:00+09:00"
        await save_reading_to_db(
            "device-001",
            MeterReading(
                timestamp=datetime.fromisoformat(timestamp),
                temperature=25,
                humidity=60,
            ),
        )
        response = client.post(
            "/api/import",
            json=_valid_import_payload(
                readings=[
                    {
                        "timestamp": timestamp,
                        "temperature": 25,
                        "humidity": 60,
                    }
                ]
            ),
            headers=import_token,
        )

        assert response.status_code == 200
        assert response.json()["imported_readings"] == 0
        async with aiosqlite.connect(main_module.DB_PATH) as db:
            async with db.execute("SELECT COUNT(*) FROM readings") as cursor:
                assert (await cursor.fetchone())[0] == 1

    async def test_import_rejects_invalid_timestamp(
        self, client, reset_data_store, import_token
    ):
        response = client.post(
            "/api/import",
            json=_valid_import_payload(
                readings=[
                    {
                        "timestamp": "not-a-timestamp",
                        "temperature": 25,
                        "humidity": 60,
                    }
                ]
            ),
            headers=import_token,
        )

        await _assert_rejected_import_without_side_effects(response, 422)

    @pytest.mark.parametrize(
        ("field", "value"),
        [
            ("current_temperature", "NaN"),
            ("current_temperature", "Infinity"),
            ("current_temperature", "1e400"),
            ("reading_temperature", "NaN"),
            ("reading_temperature", "Infinity"),
            ("reading_temperature", "1e400"),
        ],
    )
    async def test_import_rejects_non_finite_temperatures(
        self, client, reset_data_store, import_token, field, value
    ):
        if field == "current_temperature":
            device_values = f'"current_temperature":{value},"readings":[]'
        else:
            device_values = (
                '"readings":[{"timestamp":"2024-01-01T12:00:00Z",'
                '"temperature":' + value + ',"humidity":60}]'
            )
        body = (
            '{"devices":[{"device_id":"device-001","device_name":"Imported Meter",'
            f'"device_type":"Meter",{device_values}' + "}]}"
        )
        response = client.post(
            "/api/import",
            content=body.encode(),
            headers={**import_token, "Content-Type": "application/json"},
        )

        await _assert_rejected_import_without_side_effects(response, 422)
