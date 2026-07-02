import { type MonitoringConnectivity } from "@/lib/atomicComponents";

/** Known dongle models required for brands using bluetoothModule */
const DONGLE_INFO: Record<string, { model: string; brand: string; productId: string }> = {
  Renogy: {
    model: "BT-2 Bluetooth Module",
    brand: "Renogy",
    productId: "51872245-7954-4440-958f-5ce41d18cf7d",
  },
  "Victron Energy": {
    model: "VE.Direct Bluetooth Smart Dongle",
    brand: "Victron Energy",
    productId: "d0fe8d2f-92b8-4dd8-a0e6-6af8ae2b64f6",
  },
  Epever: {
    model: "eBox-BT-01 RS-485 Bluetooth Adapter",
    brand: "Epever",
    productId: "",
  },
  Morningstar: {
    model: "MSC-USB Bluetooth Adapter",
    brand: "Morningstar",
    productId: "",
  },
  Redarc: {
    model: "RedVision Display / Manager30",
    brand: "Redarc",
    productId: "",
  },
};

export function getDongleInfo(brand: string): { model: string; brand: string; productId: string } | null {
  return DONGLE_INFO[brand] ?? null;
}

export function getConnectivityBadge(
  mc: MonitoringConnectivity | null | undefined,
): { label: string; icon: string; severity: "native" | "dongle" | "none" } | null {
  if (!mc) return null;
  if (mc.builtInBluetooth) {
    return { label: "BT Built-in", icon: "ri-bluetooth-line", severity: "native" };
  }
  if (mc.bluetoothModule) {
    return { label: "BT Dongle Req.", icon: "ri-bluetooth-connect-line", severity: "dongle" };
  }
  if (mc.wifi) {
    return { label: "WiFi", icon: "ri-wifi-line", severity: "native" };
  }
  if (mc.canBus) {
    return { label: "CANBus", icon: "ri-git-branch-line", severity: "native" };
  }
  return null;
}

export function getConnectivityPills(
  mc: MonitoringConnectivity | null | undefined,
): Array<{ label: string; icon: string; color: string }> {
  if (!mc) return [];
  const pills: Array<{ label: string; icon: string; color: string }> = [];

  if (mc.builtInBluetooth) {
    // Use CSS variable for BT built-in — green to avoid blue/purple
    pills.push({ label: "BT", icon: "ri-bluetooth-line", color: "var(--color-success)" });
  } else if (mc.bluetoothModule) {
    // Dongle required — amber/warning tone
    pills.push({ label: "BT Dongle", icon: "ri-bluetooth-connect-line", color: "var(--color-warning)" });
  }

  if (mc.wifi) {
    pills.push({ label: "WiFi", icon: "ri-wifi-line", color: "var(--color-success)" });
  }

  if (mc.canBus) {
    pills.push({ label: "CAN", icon: "ri-git-branch-line", color: "var(--color-learn)" });
  }

  return pills;
}