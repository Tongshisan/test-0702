// buildPhotos.ts — Supabase Storage + DB for build support gallery photos.
import { supabase } from "@/lib/supabase";
import { safeJsonParse } from "@/lib/storageSchemas";
import { PhotoSlotsSchema, PhotoUrlMapSchema } from "@/lib/storageSchemas";

export interface BuildPhoto {
  id: string;
  systemId: string;
  slotId: string;
  storageUrl: string;
  publicUrl: string;
  qualityScore?: number;
  qualityFeedback?: string;
  parsedData?: Record<string, unknown>;
  createdAt: string;
  photo_context?: string;
  component_tags?: string[];
  issue_reference?: string;
  photo_source?: string;
  ai_analysis?: Record<string, unknown>;
  is_reference?: boolean;
}

const STORAGE_BUCKET = "build_photos";

function getTransformedUrl(publicUrl: string, width: number, quality = 80): string {
  try {
    const url = new URL(publicUrl);
    if (url.pathname.includes("/storage/v1/object/public/")) {
      const renderUrl = publicUrl.replace("/object/public/", "/render/image/public/");
      return `${renderUrl}?width=${width}&quality=${quality}&resize=cover`;
    }
  } catch { /* ignore */ }
  return publicUrl;
}

export { getTransformedUrl };

export async function uploadBuildPhoto(
  systemId: string,
  slotId: string,
  file: File,
  qualityScore?: number,
  qualityFeedback?: string,
  parsedData?: Record<string, unknown>,
  extraMetadata?: {
    photo_context?: string;
    component_tags?: string[];
    issue_reference?: string;
    photo_source?: string;
    ai_analysis?: Record<string, unknown>;
    is_reference?: boolean;
  },
): Promise<BuildPhoto | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return null;

  const userId = session.user.id;
  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${userId}/${systemId}/${slotId}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadErr) {
    console.error("Photo upload error:", uploadErr);
    return null;
  }

  const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  const publicUrl = urlData.publicUrl;

  const id = `photo-${systemId}-${slotId}`;
  const now = new Date().toISOString();

  const { error: dbErr } = await supabase.from("build_photos").upsert({
    id,
    user_id: userId,
    system_id: systemId,
    slot_id: slotId,
    storage_url: path,
    public_url: publicUrl,
    file_name: file.name,
    file_size: file.size,
    quality_score: qualityScore ?? null,
    quality_feedback: qualityFeedback ?? null,
    parsed_data: parsedData ?? null,
    updated_at: now,
    photo_context: extraMetadata?.photo_context ?? null,
    component_tags: extraMetadata?.component_tags ?? null,
    issue_reference: extraMetadata?.issue_reference ?? null,
    photo_source: extraMetadata?.photo_source ?? "build-journal",
    ai_analysis: extraMetadata?.ai_analysis ?? null,
    is_reference: extraMetadata?.is_reference ?? false,
  }, { onConflict: "user_id,system_id,slot_id" });

  if (dbErr) {
    console.error("Photo DB error:", dbErr);
    return null;
  }

  _updateLocalCache(systemId, slotId, publicUrl);

  return {
    id, systemId, slotId,
    storageUrl: path, publicUrl,
    qualityScore, qualityFeedback, parsedData,
    createdAt: now,
    photo_context: extraMetadata?.photo_context,
    component_tags: extraMetadata?.component_tags,
    issue_reference: extraMetadata?.issue_reference,
    photo_source: extraMetadata?.photo_source,
    ai_analysis: extraMetadata?.ai_analysis,
    is_reference: extraMetadata?.is_reference,
  };
}

export async function loadBuildPhotos(systemId: string): Promise<BuildPhoto[]> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return [];

  const { data, error } = await supabase
    .from("build_photos")
    .select("*")
    .eq("user_id", session.user.id)
    .eq("system_id", systemId)
    .order("created_at", { ascending: true });

  if (error || !data) return [];

  const photos = data.map((r) => ({
    id: r.id as string,
    systemId: r.system_id as string,
    slotId: r.slot_id as string,
    storageUrl: r.storage_url as string,
    publicUrl: r.public_url as string,
    qualityScore: r.quality_score as number | undefined,
    qualityFeedback: r.quality_feedback as string | undefined,
    parsedData: r.parsed_data as Record<string, unknown> | undefined,
    createdAt: r.created_at as string,
    photo_context: r.photo_context as string | undefined,
    component_tags: r.component_tags as string[] | undefined,
    issue_reference: r.issue_reference as string | undefined,
    photo_source: r.photo_source as string | undefined,
    ai_analysis: r.ai_analysis as Record<string, unknown> | undefined,
    is_reference: r.is_reference as boolean | undefined,
  }));

  const presentSlots = photos.map((p) => p.slotId);
  try {
    localStorage.setItem(`offgrid_photos_${systemId}`, JSON.stringify(presentSlots));
    const urlMap: Record<string, string> = {};
    photos.forEach((p) => { urlMap[p.slotId] = p.publicUrl; });
    localStorage.setItem(`offgrid_photo_urls_${systemId}`, JSON.stringify(urlMap));
  } catch { /* ignore */ }

  return photos;
}

export async function deleteBuildPhoto(systemId: string, slotId: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return;

  const userId = session.user.id;

  const { data } = await supabase
    .from("build_photos")
    .select("storage_url")
    .eq("user_id", userId)
    .eq("system_id", systemId)
    .eq("slot_id", slotId)
    .maybeSingle();

  if (data) {
    const path = (data as { storage_url: string }).storage_url;
    await supabase.storage.from(STORAGE_BUCKET).remove([path]);
  }

  await supabase
    .from("build_photos")
    .delete()
    .eq("user_id", userId)
    .eq("system_id", systemId)
    .eq("slot_id", slotId);

  try {
    const cached = safeJsonParse(localStorage.getItem(`offgrid_photos_${systemId}`), PhotoSlotsSchema, []);
    const updated = cached.filter((s) => s !== slotId);
    localStorage.setItem(`offgrid_photos_${systemId}`, JSON.stringify(updated));
    const urlMap = safeJsonParse(localStorage.getItem(`offgrid_photo_urls_${systemId}`), PhotoUrlMapSchema, {});
    delete urlMap[slotId];
    localStorage.setItem(`offgrid_photo_urls_${systemId}`, JSON.stringify(urlMap));
  } catch { /* ignore */ }
}

export function getBuildPhotoUrlsSync(systemId: string): Record<string, string> {
  return safeJsonParse(localStorage.getItem(`offgrid_photo_urls_${systemId}`), PhotoUrlMapSchema, {});
}

export function getPresentSlotsSync(systemId: string): string[] {
  return safeJsonParse(localStorage.getItem(`offgrid_photos_${systemId}`), PhotoSlotsSchema, []);
}

function _updateLocalCache(systemId: string, slotId: string, publicUrl: string): void {
  try {
    const cached = safeJsonParse(localStorage.getItem(`offgrid_photos_${systemId}`), PhotoSlotsSchema, []);
    if (!cached.includes(slotId)) {
      localStorage.setItem(`offgrid_photos_${systemId}`, JSON.stringify([...cached, slotId]));
    }
    const urlMap = safeJsonParse(localStorage.getItem(`offgrid_photo_urls_${systemId}`), PhotoUrlMapSchema, {});
    urlMap[slotId] = publicUrl;
    localStorage.setItem(`offgrid_photo_urls_${systemId}`, JSON.stringify(urlMap));
  } catch { /* ignore */ }
}

export interface WireTopology {
  batteryPositive: string;
  batteryNegative: string;
  mainFuse: string | null;
  busbars: string[];
  connections: string[];
  notes: string[];
}

export function generateWireTopology(
  batteryAh: number | null,
  batteryChemistry: string | null,
  mpptAmps: number | null,
  mpptModel: string | null,
  inverterWatts: number | null,
  dcdcAmps: number | null,
  voltage: number,
  hasAlternator: boolean,
): WireTopology {
  const connections: string[] = [];
  const notes: string[] = [];
  const fuseSizeMap = { 12: 300, 24: 200, 48: 100 };
  const fuseSize = fuseSizeMap[voltage as 12 | 24] ?? 200;

  if (batteryAh) {
    connections.push(`Battery+ \u2192 ${fuseSize}A ANL fuse \u2192 positive busbar`);
    connections.push(`Battery\u2212 \u2192 shunt (if fitted) \u2192 negative busbar`);
  }
  if (mpptAmps && mpptModel) {
    connections.push(`${mpptModel} output+ \u2192 positive busbar`);
    connections.push(`${mpptModel} output\u2212 \u2192 negative busbar`);
  } else if (mpptAmps) {
    connections.push(`MPPT output (${mpptAmps}A) \u2192 busbars`);
  }
  if (inverterWatts) {
    const invFuse = Math.round((inverterWatts / voltage) * 1.25 / 50) * 50;
    connections.push(`Positive busbar \u2192 ${invFuse}A fuse \u2192 inverter+ (${inverterWatts}W)`);
    connections.push(`Negative busbar \u2192 inverter\u2212`);
  }
  if (hasAlternator && dcdcAmps) {
    connections.push(`Vehicle alternator \u2192 DC-DC charger input (${dcdcAmps}A output \u2192 positive busbar)`);
  }

  if (batteryChemistry === "lifepo4") {
    notes.push("LiFePO4: BMS handles cell-level protection \u2014 verify BMS is rated for full load");
  }
  if (hasAlternator) {
    notes.push("Smart alternator: ensure DC-DC charger is isolation-compatible (not direct B2B without isolation)");
  }

  return {
    batteryPositive: "Battery+",
    batteryNegative: "Battery\u2212",
    mainFuse: batteryAh ? `${fuseSize}A ANL` : null,
    busbars: ["Positive busbar", "Negative busbar"],
    connections,
    notes,
  };
}