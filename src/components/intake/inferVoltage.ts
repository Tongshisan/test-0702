export type VoltageNum = 12 | 24 | 48;

export interface VoltageInference {
  voltage: VoltageNum;
  confidence: "confirmed" | "likely" | "suggested";
  reason: string;
  source: "battery" | "inverter" | "mppt" | "panels" | "text" | "build_type" | "default";
}

const TEXT_48V = /\b48\s*v(olt)?\b/i;
const TEXT_24V = /\b24\s*v(olt)?\b/i;
const TEXT_12V = /\b12\s*v(olt)?\b/i;
const PRODUCT_48V = /\b(48v|quattro|multiplus-?ii?\s+48|byd|pylontech|eg4|sol-?ark|server rack|rack battery)\b/i;
const PRODUCT_24V = /\b(multiplus.{0,10}24|victron\s+24|24v\s+battery|24v\s+inverter|24v\s+system)\b/i;

function mpptModelToVoltageHint(model: string): VoltageNum | null {
  const m = model.match(/(\d{2,3})\s*\/\s*\d+/);
  if (m) {
    const maxPv = Number(m[1]);
    if (maxPv >= 150) return 24;
    if (maxPv <= 75) return 12;
  }
  return null;
}

function panelVocToVoltageHint(vocPerPanel: number, qty: number): VoltageNum | null {
  if (vocPerPanel <= 0) return null;
  const totalVoc = vocPerPanel * qty;
  if (vocPerPanel >= 35 && vocPerPanel <= 45) return 24;
  if (vocPerPanel >= 18 && vocPerPanel <= 23 && qty >= 2) {
    if (totalVoc >= 36 && totalVoc <= 48) return 24;
  }
  if (vocPerPanel >= 18 && vocPerPanel <= 23 && qty === 1) return 12;
  if (totalVoc >= 90 && totalVoc <= 130) return 48;
  return null;
}

function totalWattsHint(watts: number, qty: number): VoltageNum | null {
  const total = watts * qty;
  if (total >= 1200) return 24;
  if (total >= 2000) return 48;
  return null;
}

function inverterWattsHint(watts: number): VoltageNum | null {
  if (watts >= 4000) return 48;
  if (watts >= 2000) return 24;
  if (watts >= 1000) return null;
  return 12;
}

export function inferVoltage(params: {
  buildType?: string | null;
  batteryVoltage?: number | null;
  batteryAh?: number | null;
  batteryQty?: number | null;
  inverterWatts?: number | null;
  inverterModel?: string | null;
  mpptModel?: string | null;
  mpptMaxPvV?: number | null;
  panelWatts?: number | null;
  panelQty?: number | null;
  panelVoc?: number | null;
  dcdcModel?: string | null;
  textDescription?: string | null;
}): VoltageInference {

  const {
    buildType, batteryVoltage,
    inverterWatts, mpptModel, mpptMaxPvV,
    panelWatts, panelQty, panelVoc,
    textDescription,
  } = params;

  if (batteryVoltage && [12, 24, 48].includes(batteryVoltage)) {
    return {
      voltage: batteryVoltage as VoltageNum,
      confidence: "confirmed",
      reason: `Battery is rated ${batteryVoltage}V — system voltage confirmed.`,
      source: "battery",
    };
  }

  const text = textDescription ?? "";

  if (TEXT_48V.test(text) || PRODUCT_48V.test(text)) {
    return { voltage: 48, confidence: "confirmed", reason: "48V mentioned in your description.", source: "text" };
  }
  if (TEXT_24V.test(text) || PRODUCT_24V.test(text)) {
    return { voltage: 24, confidence: "confirmed", reason: "24V mentioned in your description.", source: "text" };
  }
  if (TEXT_12V.test(text)) {
    return { voltage: 12, confidence: "confirmed", reason: "12V mentioned in your description.", source: "text" };
  }

  if (inverterWatts) {
    const hint = inverterWattsHint(inverterWatts);
    if (hint === 48) {
      return { voltage: 48, confidence: "likely", reason: `${inverterWatts}W inverter — almost always 48V input.`, source: "inverter" };
    }
    if (hint === 24) {
      return { voltage: 24, confidence: "likely", reason: `${inverterWatts}W inverter strongly suggests 24V system.`, source: "inverter" };
    }
  }

  const mpptPvMax = mpptMaxPvV ?? (mpptModel ? (() => {
    const m = mpptModel.match(/(\d{2,3})\s*\/\s*\d+/);
    return m ? Number(m[1]) : null;
  })() : null);

  if (mpptPvMax) {
    const hint = mpptModelToVoltageHint(`${mpptPvMax}/0`);
    if (hint) {
      return {
        voltage: hint,
        confidence: "likely",
        reason: `MPPT max PV input ${mpptPvMax}V suggests a ${hint}V battery system.`,
        source: "mppt",
      };
    }
  }

  if (panelVoc && panelQty) {
    const hint = panelVocToVoltageHint(panelVoc, panelQty);
    if (hint) {
      return {
        voltage: hint,
        confidence: "likely",
        reason: `Panel Voc of ${panelVoc}V × ${panelQty} panels suggests ${hint}V system.`,
        source: "panels",
      };
    }
  }

  if (panelWatts && panelQty) {
    const hint = totalWattsHint(panelWatts, panelQty);
    if (hint) {
      return {
        voltage: hint,
        confidence: "suggested",
        reason: `${panelWatts * panelQty}W total solar array — most builds this size run ${hint}V.`,
        source: "panels",
      };
    }
  }

  if (buildType === "ute") {
    return { voltage: 12, confidence: "confirmed", reason: "Utes always run 12V to match vehicle electrical system.", source: "build_type" };
  }
  if (buildType === "van" || buildType === "marine") {
    return { voltage: 12, confidence: "suggested", reason: "Most van and marine builds run 12V — wider accessory compatibility.", source: "build_type" };
  }
  if (buildType === "rv") {
    return { voltage: 12, confidence: "suggested", reason: "Most caravans run 12V. 24V if you have a large battery bank.", source: "build_type" };
  }
  if (buildType === "cabin" || buildType === "shed") {
    return { voltage: 24, confidence: "suggested", reason: "Cabins and sheds benefit from 24V — better efficiency over longer cable runs.", source: "build_type" };
  }

  return { voltage: 12, confidence: "suggested", reason: "12V is the most common choice — widest compatibility.", source: "default" };
}