// ── Bluetooth BMS Panel — Real Web Bluetooth only, no fake data ──────────
// Honest state: shows "Connect your BMS" or "Bluetooth not available".
// No simulation. No Math.random. Real data or nothing.

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/contexts/ToastContext";

interface BMSReading {
  voltage: number;
  current: number;
  soc: number;
  temperature: number;
  cellMinV: number | null;
  cellMaxV: number | null;
  cycleCount: number | null;
  timestamp: Date;
}

interface Props {
  expectedVoltage: number;
  onReading?: (reading: BMSReading) => void;
}

const BMS_BRANDS = [
  { id: "jbd", name: "JBD (Jiabaida)", icon: "ri-battery-2-charge-line", serviceUuid: "0xff00", rxChar: "0xff01", txChar: "0xff02" },
  { id: "daly", name: "Daly", icon: "ri-battery-line", serviceUuid: "0xfff0", rxChar: "0xfff1", txChar: "0xfff2" },
  { id: "jk", name: "JK BMS", icon: "ri-flashlight-line", serviceUuid: "0xFFE0", rxChar: "0xFFE1", txChar: "0xFFE2" },
  { id: "xiaoxiang", name: "Xiaoxiang", icon: "ri-cpu-line", serviceUuid: "0xffe0", rxChar: "0xffe1", txChar: "0xffe2" },
];

function isWebBluetoothAvailable(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

export default function BluetoothBMSPanel({ expectedVoltage, onReading }: Props) {
  const { showToast } = useToast();
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [pairingState, setPairingState] = useState<"idle" | "scanning" | "found" | "connecting" | "connected" | "error">("idle");
  const [reading, setReading] = useState<BMSReading | null>(null);
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const bluetoothDeviceRef = useRef<BluetoothDevice | null>(null);
  const bluetoothServerRef = useRef<BluetoothRemoteGATTServer | null>(null);
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const brand = BMS_BRANDS.find((b) => b.id === selectedBrand);

  const connectRealBluetooth = useCallback(async () => {
    if (!brand) return;
    if (!isWebBluetoothAvailable()) {
      setErrorMessage("Web Bluetooth not available. Use Chrome on Android, macOS, or Windows with a compatible BMS.");
      setPairingState("error");
      return;
    }

    setPairingState("scanning");
    setErrorMessage(null);

    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [
          { namePrefix: "JBD" },
          { namePrefix: "Daly" },
          { namePrefix: "JK" },
          { namePrefix: "Xiaoxiang" },
          { services: [brand.serviceUuid] },
        ],
        optionalServices: [brand.serviceUuid],
      });

      bluetoothDeviceRef.current = device;
      setDeviceName(device.name ?? "Unknown BMS");
      setPairingState("connecting");

      const server = await device.gatt?.connect();
      if (!server) throw new Error("GATT server unavailable");
      bluetoothServerRef.current = server;

      const service = await server.getPrimaryService(brand.serviceUuid);
      const txCharacteristic = await service.getCharacteristic(brand.txChar);

      const command = getBMSCommand(brand.id);
      await txCharacteristic.writeValueWithoutResponse(new Uint8Array(command));

      const rxCharacteristic = await service.getCharacteristic(brand.rxChar);
      await rxCharacteristic.startNotifications();

      rxCharacteristic.addEventListener("characteristicvaluechanged", (event) => {
        const value = (event.target as BluetoothRemoteGATTCharacteristic).value;
        if (!value) return;
        const parsed = parseBMSResponse(brand.id, value);
        if (parsed) {
          setReading(parsed);
          onReading?.(parsed);
          setPairingState("connected");
        }
      });

      refreshIntervalRef.current = setInterval(async () => {
        try {
          await txCharacteristic.writeValueWithoutResponse(new Uint8Array(command));
        } catch { /* ignore */ }
      }, 5000);

      showToast(`Connected to ${device.name}`, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection failed";
      setErrorMessage(msg);
      setPairingState("error");
      showToast(msg, "error");
    }
  }, [brand, onReading, showToast]);

  const disconnect = useCallback(() => {
    if (refreshIntervalRef.current) {
      clearInterval(refreshIntervalRef.current);
      refreshIntervalRef.current = null;
    }
    if (bluetoothServerRef.current) {
      bluetoothServerRef.current.disconnect();
      bluetoothServerRef.current = null;
    }
    bluetoothDeviceRef.current = null;
    setPairingState("idle");
    setReading(null);
    setDeviceName(null);
    setErrorMessage(null);
    showToast("BMS disconnected", "info");
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
      if (bluetoothServerRef.current) bluetoothServerRef.current.disconnect();
    };
  }, []);

  const hasRealBluetooth = isWebBluetoothAvailable();
  const voltageDiff = reading ? Math.abs(reading.voltage - expectedVoltage) : 0;
  const voltageMismatch = voltageDiff > 0.5;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Bluetooth BMS</span>
          {pairingState === "connected" && (
            <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
              Live Bluetooth
            </span>
          )}
        </div>
        {pairingState === "connected" && (
          <button
            onClick={disconnect}
            className="text-[10px] font-bold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line mr-0.5" />Disconnect
          </button>
        )}
      </div>

      {/* Bluetooth availability notice */}
      {pairingState === "idle" && (
        <div className="rounded-xl border p-3" style={{ background: hasRealBluetooth ? "rgba(34,197,94,0.04)" : "rgba(249,115,22,0.04)", borderColor: hasRealBluetooth ? "rgba(34,197,94,0.15)" : "rgba(249,115,22,0.15)" }}>
          <div className="flex items-start gap-2">
            <i className={`${hasRealBluetooth ? "ri-bluetooth-line" : "ri-information-line"} text-sm flex-shrink-0`} style={{ color: hasRealBluetooth ? "var(--color-success)" : "var(--color-warning)" }} />
            <div>
              <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                {hasRealBluetooth ? "Web Bluetooth available" : "Web Bluetooth not available"}
              </p>
              <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                {hasRealBluetooth
                  ? "Your browser supports direct Bluetooth pairing with JBD, Daly, JK, and Xiaoxiang BMS units."
                  : "Use Chrome on Android, macOS, or Windows 10+ for real Bluetooth. This device/browser doesn't support Web Bluetooth."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Brand selection */}
      {pairingState === "idle" && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BMS_BRANDS.map((b) => (
            <button
              key={b.id}
              onClick={() => setSelectedBrand(b.id)}
              className="flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all cursor-pointer"
              style={{
                background: selectedBrand === b.id ? "rgba(45,106,79,0.08)" : "var(--color-card)",
                borderColor: selectedBrand === b.id ? "var(--color-learn)" : "var(--color-surface-border)",
              }}
            >
              <i className={`${b.icon} text-lg`} style={{ color: selectedBrand === b.id ? "var(--color-learn)" : "var(--color-ink-faint)" }} />
              <span className="text-[10px] font-semibold" style={{ color: selectedBrand === b.id ? "var(--color-learn)" : "var(--color-ink-muted)" }}>{b.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Pairing flow */}
      {pairingState !== "idle" && pairingState !== "connected" && (
        <div className="rounded-xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "rgba(45,106,79,0.1)" }}>
            <i className={`ri-${pairingState === "scanning" ? "bluetooth-line animate-pulse" : pairingState === "connecting" ? "bluetooth-connect-line" : "error-warning-line"} text-xl`} style={{ color: "var(--color-learn)" }} />
          </div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
            {pairingState === "scanning" && "Scanning for BMS via Bluetooth..."}
            {pairingState === "found" && "BMS found — connecting..."}
            {pairingState === "connecting" && "Negotiating protocol..."}
            {pairingState === "error" && "Connection failed"}
          </p>
          <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            {pairingState === "scanning" && "Ensure your BMS is powered and Bluetooth is enabled on your device"}
            {pairingState === "connecting" && "Establishing secure connection and requesting battery status..."}
            {errorMessage && (
              <span className="block mt-2 text-[9px]" style={{ color: "var(--color-danger)" }}>{errorMessage}</span>
            )}
          </p>
          {pairingState === "error" && (
            <div className="flex gap-2 justify-center mt-3">
              <button
                onClick={connectRealBluetooth}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ background: "var(--color-learn)" }}
              >
                Retry
              </button>
            </div>
          )}
        </div>
      )}

      {/* Connected device name */}
      {deviceName && pairingState === "connected" && (
        <div className="flex items-center gap-2">
          <i className="ri-bluetooth-line text-[10px]" style={{ color: "var(--color-learn)" }} />
          <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{deviceName}</span>
        </div>
      )}

      {/* Live data */}
      {reading && (
        <div className="space-y-3">
          {/* Main gauges */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <BMSSingleGauge
              label="Voltage"
              value={reading.voltage.toFixed(2)}
              unit="V"
              expected={expectedVoltage}
              actual={reading.voltage}
              tolerance={0.5}
            />
            <BMSSingleGauge label="Current" value={reading.current.toFixed(1)} unit="A" />
            <BMSSingleGauge label="SOC" value={`${reading.soc}%`} unit="" />
            <BMSSingleGauge label="Temp" value={`${reading.temperature}°C`} unit="" />
          </div>

          {/* Mismatch alert */}
          {voltageMismatch && (
            <div className="rounded-xl border p-3 flex items-start gap-3" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.15)" }}>
              <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(239,68,68,0.1)" }}>
                <i className="ri-alert-line text-xs" style={{ color: "var(--color-danger)" }} />
              </div>
              <div>
                <p className="text-[11px] font-bold" style={{ color: "var(--color-danger)" }}>
                  Voltage mismatch: Expected {expectedVoltage}V, measured {reading.voltage.toFixed(2)}V
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  Possible causes: calibration drift, loose connection, cell imbalance, or incorrect expected value.
                </p>
              </div>
            </div>
          )}

          {/* Cell balance */}
          <div className="rounded-xl border p-3" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Cell Balance</p>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Min Cell</p>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{reading.cellMinV?.toFixed(3) ?? "—"}V</p>
              </div>
              <div className="flex-1">
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Max Cell</p>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{reading.cellMaxV?.toFixed(3) ?? "—"}V</p>
              </div>
              <div className="flex-1">
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Delta</p>
                <p className="text-sm font-bold" style={{ color: reading.cellMinV && reading.cellMaxV && (reading.cellMaxV - reading.cellMinV) > 0.05 ? "var(--color-danger)" : "var(--color-success)" }}>
                  {reading.cellMinV && reading.cellMaxV ? (reading.cellMaxV - reading.cellMinV).toFixed(3) : "—"}V
                </p>
              </div>
              <div className="flex-1">
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Cycles</p>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{reading.cycleCount ?? "—"}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connect button */}
      {pairingState === "idle" && (
        <button
          onClick={connectRealBluetooth}
          disabled={!selectedBrand || !hasRealBluetooth}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50 transition-all"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-bluetooth-line" />
          {selectedBrand
            ? hasRealBluetooth
              ? `Connect ${brand?.name} via Bluetooth`
              : "Bluetooth not available on this device"
            : "Select BMS Brand Above"
          }
        </button>
      )}
    </div>
  );
}

function BMSSingleGauge({ label, value, unit, expected, actual, tolerance }: {
  label: string; value: string; unit: string;
  expected?: number; actual?: number; tolerance?: number;
}) {
  const hasMismatch = expected !== undefined && actual !== undefined && tolerance !== undefined && Math.abs(actual - expected) > tolerance;

  return (
    <div
      className="rounded-xl border p-3 text-center"
      style={{
        background: hasMismatch ? "rgba(239,68,68,0.04)" : "var(--color-card)",
        borderColor: hasMismatch ? "rgba(239,68,68,0.15)" : "var(--color-surface-border)",
      }}
    >
      <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
      <p className="text-lg font-black mt-1" style={{ color: hasMismatch ? "var(--color-danger)" : "var(--color-ink)" }}>
        {value}{unit && <span className="text-xs font-bold ml-0.5">{unit}</span>}
      </p>
      {expected !== undefined && (
        <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
          Expected: {expected}V
        </p>
      )}
    </div>
  );
}

function getBMSCommand(brandId: string): number[] {
  switch (brandId) {
    case "jbd":
      return [0xdd, 0xa5, 0x03, 0x00, 0xff, 0xfd, 0x77];
    case "daly":
      return [0xd9, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
    case "jk":
      return [0xaa, 0x55, 0x90, 0xeb, 0x01, 0x00, 0x00, 0x00];
    case "xiaoxiang":
      return [0xdd, 0xa5, 0x03, 0x00, 0xff, 0xfd, 0x77];
    default:
      return [0x00];
  }
}

function parseBMSResponse(brandId: string, value: DataView): BMSReading | null {
  try {
    const bytes = new Uint8Array(value.buffer);

    switch (brandId) {
      case "jbd": {
        if (bytes.length < 20) return null;
        const voltage = ((bytes[4] << 8) + bytes[5]) * 0.01;
        const currentRaw = (bytes[6] << 8) + bytes[7];
        const current = currentRaw > 32768 ? (currentRaw - 65536) * 0.01 : currentRaw * 0.01;
        const soc = bytes[8];
        const temp = ((bytes[10] << 8) + bytes[11] - 2731) * 0.1;
        return {
          voltage: Math.round(voltage * 100) / 100,
          current: Math.round(current * 100) / 100,
          soc,
          temperature: Math.round(temp * 10) / 10,
          cellMinV: null, // Cell data requires separate request
          cellMaxV: null,
          cycleCount: null,
          timestamp: new Date(),
        };
      }
      case "daly": {
        if (bytes.length < 12) return null;
        const voltage = ((bytes[4] << 8) + bytes[5]) * 0.1;
        const current = ((bytes[6] << 8) + bytes[7]) * 0.1 - 30000;
        const soc = bytes[8];
        const temp = bytes[9] - 40;
        return {
          voltage,
          current,
          soc,
          temperature: temp,
          cellMinV: null,
          cellMaxV: null,
          cycleCount: null,
          timestamp: new Date(),
        };
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}