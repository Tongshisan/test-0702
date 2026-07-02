import { useState } from "react";
import { LocationProfile, OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";

interface ClaudeDeleteWarning {
  severity: "high" | "medium" | "low";
  message: string;
  consequence: string;
}

interface LocationCardProps {
  profile: LocationProfile;
  system: OffGridSystem;
  isActive: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onSetActive: () => void;
  onPlanHere: () => void;
  planningDestSaving: boolean;
  planningDestSet: boolean;
}

// Region-based atmospheric photos — detailed keyword matching
function getLocationPhoto(locationName: string, country: string | null): string {
  const c = (country ?? "").toUpperCase();

  if (c === "AU") {
    if (/queensland|cairns|port douglas|airlie|whitsunday|townsville|tropical/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=tropical%20Queensland%20Australia%20lush%20rainforest%20meets%20turquoise%20Coral%20Sea%20coast%2C%20warm%20golden%20hour%20light%2C%20vivid%20saturated%20colors%2C%20dramatic%20sky%2C%20photorealistic%20wide%20angle%20landscape%20photography&width=800&height=320&seq=lcard-qld-01&orientation=landscape";
    if (/gold coast|surfers paradise|noosa|sunshine coast|byron bay/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=stunning%20Australian%20surf%20coast%20at%20golden%20hour%2C%20turquoise%20breaking%20waves%2C%20white%20sand%20beach%2C%20coastal%20Norfolk%20pine%20silhouettes%20against%20warm%20sunset%20sky%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-coast-01&orientation=landscape";
    if (/outback|alice springs|uluru|kimberley|pilbara|broome|coober pedy/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=vast%20Australian%20red%20outback%20desert%20landscape%2C%20ancient%20red%20earth%20and%20spinifex%20grass%20stretching%20to%20horizon%2C%20enormous%20dramatic%20sky%20with%20fiery%20sunset%20colors%2C%20photorealistic&width=800&height=320&seq=lcard-outback-01&orientation=landscape";
    if (/blue mountains|katoomba|wentworth falls/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Blue%20Mountains%20New%20South%20Wales%20Australia%20dramatic%20eucalyptus%20forest%20valleys%2C%20sandstone%20cliffs%20glowing%20orange%20at%20sunset%2C%20misty%20gorges%2C%20blue%20atmospheric%20haze%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-bluemtns-01&orientation=landscape";
    if (/tasmania|hobart|launceston|cradle mountain/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=wild%20Tasmania%20Australia%20dramatic%20wilderness%20landscape%2C%20ancient%20rainforest%2C%20mountain%20reflections%20in%20pristine%20lake%2C%20moody%20atmospheric%20light%2C%20rugged%20beauty%2C%20photorealistic&width=800&height=320&seq=lcard-tas-01&orientation=landscape";
    if (/perth|margaret river|ningaloo|exmouth|kalbarri/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Western%20Australia%20stunning%20Indian%20Ocean%20coastline%2C%20turquoise%20clear%20water%2C%20white%20limestone%20cliffs%2C%20golden%20afternoon%20sun%2C%20wildflowers%2C%20photorealistic%20wide%20angle%20landscape&width=800&height=320&seq=lcard-wa-01&orientation=landscape";
    if (/victoria|melbourne|great ocean road|grampians|yarra valley/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Victoria%20Australia%20Great%20Ocean%20Road%20dramatic%20coastal%20scenery%2C%20limestone%20stacks%20rising%20from%20Southern%20Ocean%2C%20green%20cliffs%2C%20golden%20sunset%20light%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-vic-01&orientation=landscape";
    if (/darwin|northern territory|kakadu|arnhem/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Northern%20Territory%20Australia%20tropical%20savanna%20at%20sunset%2C%20ancient%20red%20sandstone%20escarpments%2C%20billabong%20reflection%2C%20dramatic%20monsoon%20sky%2C%20photorealistic&width=800&height=320&seq=lcard-nt-01&orientation=landscape";
    if (/adelaide|flinders|barossa|kangaroo island/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=South%20Australia%20Flinders%20Ranges%20ancient%20ochre%20mountain%20landscape%2C%20dramatic%20ravine%20gorge%2C%20golden%20evening%20light%2C%20clear%20blue%20sky%2C%20wild%20remote%20beauty%2C%20photorealistic&width=800&height=320&seq=lcard-sa-01&orientation=landscape";
    if (/sydney|hunter valley/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=New%20South%20Wales%20Australia%20coastal%20headland%20landscape%2C%20golden%20sandstone%20cliffs%20dropping%20to%20turquoise%20Pacific%20Ocean%2C%20coastal%20heath%20in%20flower%2C%20clear%20blue%20sky%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-nsw-01&orientation=landscape";
    return "https://readdy.ai/api/search-image?query=beautiful%20Australian%20landscape%20golden%20eucalyptus%20bush%20and%20wide%20open%20sky%2C%20warm%20amber%20afternoon%20light%2C%20dramatic%20clouds%2C%20vast%20open%20nature%2C%20photorealistic%20scenic%20wide%20angle%20photography&width=800&height=320&seq=lcard-au-01&orientation=landscape";
  }

  if (c === "NZ") {
    if (/fiord|milford|queenstown|wanaka|mount cook|mackenzie/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=New%20Zealand%20dramatic%20Southern%20Alps%20landscape%2C%20mirror-still%20glacier%20lake%20reflecting%20snow%20capped%20peaks%2C%20pristine%20turquoise%20water%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-nz-south-01&orientation=landscape";
    return "https://readdy.ai/api/search-image?query=New%20Zealand%20dramatic%20wilderness%2C%20emerald%20green%20hills%20meeting%20rugged%20coastline%2C%20silver%20fern%20fronds%20in%20foreground%2C%20clear%20sky%2C%20photorealistic%20wide%20angle%20landscape&width=800&height=320&seq=lcard-nz-01&orientation=landscape";
  }

  if (c === "GB" || c === "UK") {
    if (/scotland|highland|skye|cairngorm|glencoe|loch/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Scottish%20Highlands%20dramatic%20landscape%2C%20misty%20purple%20heather%20moorland%2C%20ancient%20loch%20reflecting%20stormy%20mountain%20sky%2C%20moody%20atmospheric%20light%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-scotland-01&orientation=landscape";
    if (/wales|snowdon|brecon|pembroke/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Wales%20dramatic%20Snowdonia%20mountain%20landscape%2C%20emerald%20green%20valleys%2C%20ancient%20stone%20farmhouse%2C%20brooding%20cloudy%20sky%2C%20moody%20Welsh%20light%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-wales-01&orientation=landscape";
    return "https://readdy.ai/api/search-image?query=British%20countryside%20rolling%20green%20hills%2C%20dry%20stone%20walls%2C%20dramatic%20cloudy%20sky%2C%20golden%20afternoon%20light%20through%20clouds%2C%20photorealistic%20wide%20angle%20landscape%20photography&width=800&height=320&seq=lcard-uk-01&orientation=landscape";
  }

  if (c === "US") {
    if (/utah|moab|zion|canyonlands|arches|monument valley/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Utah%20red%20rock%20desert%20landscape%2C%20towering%20sandstone%20mesa%20formations%20at%20golden%20hour%2C%20dramatic%20deep%20blue%20sky%2C%20ancient%20geology%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-utah-01&orientation=landscape";
    if (/arizona|grand canyon|sedona|saguaro/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Arizona%20desert%20landscape%2C%20giant%20saguaro%20cactus%20silhouettes%20against%20vibrant%20orange%20sunset%20sky%2C%20warm%20desert%20glow%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-az-01&orientation=landscape";
    if (/california|big sur|yosemite|pacific coast|sierra nevada/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=California%20dramatic%20Pacific%20coastline%2C%20rugged%20Big%20Sur%20cliffs%20dropping%20to%20turquoise%20ocean%2C%20golden%20hour%20warm%20light%2C%20photorealistic%20wide%20angle%20landscape&width=800&height=320&seq=lcard-ca-01&orientation=landscape";
    if (/colorado|rocky mountain|denver|boulder|vail|aspen/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Colorado%20Rocky%20Mountain%20landscape%2C%20golden%20aspen%20trees%20glowing%20against%20snow%20capped%20peaks%2C%20crystal%20clear%20alpine%20sky%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-co-01&orientation=landscape";
    if (/pacific northwest|oregon|washington|cascade|rainier/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Pacific%20Northwest%20forest%20landscape%2C%20ancient%20cedar%20and%20fir%20trees%20draped%20in%20mist%2C%20mossy%20green%20forest%20floor%2C%20dramatic%20mountain%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-pnw-01&orientation=landscape";
    if (/alaska|denali|kenai|juneau/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Alaska%20wilderness%20dramatic%20landscape%2C%20snow%20capped%20mountain%20range%20reflected%20in%20pristine%20glacier%20lake%2C%20midnight%20sun%20golden%20light%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-ak-01&orientation=landscape";
    return "https://readdy.ai/api/search-image?query=American%20scenic%20landscape%2C%20dramatic%20open%20sky%2C%20mountain%20or%20desert%20backdrop%2C%20golden%20hour%20light%2C%20wide%20open%20spaces%2C%20photorealistic%20wide%20angle%20photography&width=800&height=320&seq=lcard-us-01&orientation=landscape";
  }

  if (c === "CA") {
    if (/banff|jasper|alberta|rockies/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Canadian%20Rockies%20landscape%20Banff%20turquoise%20glacial%20lake%20perfectly%20reflecting%20snow%20capped%20peaks%2C%20green%20pine%20forest%20foreground%2C%20clear%20blue%20sky%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-banff-01&orientation=landscape";
    if (/british columbia|vancouver|whistler|tofino/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=British%20Columbia%20Canada%20Pacific%20coast%20rainforest%2C%20ancient%20red%20cedar%20trees%2C%20misty%20fjord%20inlet%2C%20dramatic%20mountain%20backdrop%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-bc-01&orientation=landscape";
    return "https://readdy.ai/api/search-image?query=Canadian%20wilderness%20autumn%20maple%20forest%20landscape%2C%20vivid%20red%20orange%20foliage%2C%20pristine%20lake%20reflection%2C%20clear%20sky%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-ca-gen-01&orientation=landscape";
  }

  if (c === "ZA") {
    if (/cape town|western cape|garden route|hermanus|stellenbosch/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=Western%20Cape%20South%20Africa%20dramatic%20fynbos%20coastline%2C%20Table%20Mountain%20backdrop%2C%20turquoise%20Atlantic%20Ocean%2C%20protea%20flowers%20in%20foreground%2C%20golden%20afternoon%20light%2C%20photorealistic&width=800&height=320&seq=lcard-cape-01&orientation=landscape";
    if (/kruger|limpopo|bushveld|mpumalanga/i.test(locationName))
      return "https://readdy.ai/api/search-image?query=South%20African%20highveld%20savanna%20landscape%2C%20acacia%20thorn%20trees%20silhouetted%20against%20vast%20fiery%20sunset%20sky%2C%20golden%20African%20light%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-za-bush-01&orientation=landscape";
    return "https://readdy.ai/api/search-image?query=South%20African%20dramatic%20landscape%2C%20fynbos%20or%20savanna%2C%20golden%20African%20light%2C%20dramatic%20sky%2C%20photorealistic%20scenic%20wide%20angle&width=800&height=320&seq=lcard-za-01&orientation=landscape";
  }

  if (/norway|fjord/i.test(locationName))
    return "https://readdy.ai/api/search-image?query=Norway%20dramatic%20fjord%20landscape%2C%20sheer%20cliffs%20dropping%20to%20mirror%20calm%20deep%20blue%20water%2C%20snow%20capped%20mountains%2C%20golden%20hour%20light%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-norway-01&orientation=landscape";

  if (/alps|switzerland|dolomites|chamonix/i.test(locationName))
    return "https://readdy.ai/api/search-image?query=European%20Alps%20dramatic%20mountain%20landscape%2C%20snow%20capped%20jagged%20peaks%2C%20emerald%20alpine%20meadow%2C%20wooden%20mountain%20hut%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-alps-01&orientation=landscape";

  if (/mediterranean|spain|italy|greece|croatia|portugal/i.test(locationName))
    return "https://readdy.ai/api/search-image?query=Mediterranean%20coastal%20landscape%2C%20terracotta%20rooftops%2C%20crystal%20turquoise%20sea%2C%20ancient%20olive%20trees%2C%20warm%20golden%20light%2C%20photorealistic%20wide%20angle&width=800&height=320&seq=lcard-med-01&orientation=landscape";

  if (/bali|thailand|indonesia|philippines|malaysia|vietnam/i.test(locationName))
    return "https://readdy.ai/api/search-image?query=tropical%20Southeast%20Asian%20landscape%2C%20ancient%20rice%20terraces%20or%20jungle%20waterfall%2C%20lush%20green%20vegetation%2C%20warm%20golden%20light%20filtering%20through%20palm%20canopy%2C%20photorealistic&width=800&height=320&seq=lcard-sea-01&orientation=landscape";

  return "https://readdy.ai/api/search-image?query=beautiful%20dramatic%20scenic%20landscape%20at%20golden%20hour%2C%20wide%20open%20natural%20vista%2C%20dramatic%20sky%20with%20warm%20amber%20light%2C%20inspiring%20off-grid%20adventure%20location%2C%20photorealistic%20wide%20angle%20photography&width=800&height=320&seq=lcard-default-01&orientation=landscape";
}

const SEASON_ICONS: Record<string, string> = {
  summer: "ri-sun-fill",
  autumn: "ri-leaf-line",
  winter: "ri-snowy-line",
  spring: "ri-plant-line",
};

const SEASON_COLORS: Record<string, string> = {
  summer: "var(--color-warning)",
  autumn: "#eab308",
  winter: "#38bdf8",
  spring: "var(--color-success)",
};

export default function LocationCard({
  profile,
  system,
  isActive,
  onEdit,
  onDelete,
  onSetActive,
  onPlanHere,
  planningDestSaving,
  planningDestSet,
}: LocationCardProps) {
  const meta = SYSTEM_TYPE_META[system.type];
  const color = meta.color;
  const photo = getLocationPhoto(profile.locationName, profile.country);

  const [deleteStage, setDeleteStage] = useState<"idle" | "loading" | "warning">("idle");
  const [deleteWarning, setDeleteWarning] = useState<ClaudeDeleteWarning | null>(null);

  const handleDeleteClick = async () => {
    if (deleteStage === "warning") {
      onDelete();
      setDeleteStage("idle");
      setDeleteWarning(null);
      return;
    }

    setDeleteStage("loading");
    try {
      const res = await supabase.functions.invoke("location-smart-defaults", {
        body: {
          mode: "delete_impact",
          existingProfile: profile,
          isActiveProfile: isActive,
          allProfiles: [],
          systemType: system.type,
          systemName: system.name,
        },
      });
      if (res.data && !res.error) {
        setDeleteWarning(res.data as ClaudeDeleteWarning);
      }
    } catch {
      // fallback
      setDeleteWarning({
        severity: isActive ? "high" : "low",
        message: `This will permanently remove "${profile.name}" and all its solar data.`,
        consequence: "Component sizing will recalculate without this location.",
      });
    }
    setDeleteStage("warning");
    // Auto-clear after 8s
    setTimeout(() => { setDeleteStage("idle"); setDeleteWarning(null); }, 8000);
  };

  const cancelDelete = () => { setDeleteStage("idle"); setDeleteWarning(null); };

  const sunBadgeColor = profile.avgSunHours
    ? profile.avgSunHours >= 5 ? "var(--color-success)" : profile.avgSunHours >= 3.5 ? "#eab308" : "#ef4444"
    : null;

  return (
    <div
      className="rounded-2xl overflow-hidden border transition-all"
      style={isActive
        ? { borderColor: `${color}50`, boxShadow: `0 0 0 1px ${color}20` }
        : { borderColor: "#e8e3da" }
      }
    >
      {/* Photo header */}
      <div className="relative h-36 overflow-hidden">
        <img
          src={photo}
          alt={profile.locationName || profile.name}
          className="w-full h-full object-cover object-top"
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Active badge */}
        {isActive && (
          <div
            className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold text-white"
            style={{ backgroundColor: color }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse" />
            Active
          </div>
        )}

        {/* Sun hours badge */}
        {profile.avgSunHours && sunBadgeColor && (
          <div
            className="absolute top-3 right-3 flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold"
            style={{ backgroundColor: `${sunBadgeColor}20`, border: `1px solid ${sunBadgeColor}50`, color: sunBadgeColor, backdropFilter: "blur(8px)" }}
          >
            <i className="ri-sun-line text-[10px]" />
            {profile.avgSunHours}h/day
          </div>
        )}

        {/* Location name overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-3">
          <h3 className="text-sm font-bold text-white leading-tight truncate">{profile.name}</h3>
          {profile.locationName && profile.locationName !== profile.name && (
            <p className="text-[11px] text-white/70 flex items-center gap-1 mt-0.5">
              <i className="ri-map-pin-line text-[10px]" />
              {profile.locationName.split(",").slice(0, 2).join(", ")}
            </p>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="px-4 py-3 bg-white flex items-center gap-2 flex-wrap border-b" style={{ borderColor: "#f0ece4" }}>
        {/* Seasons */}
        {profile.selectedSeasons.length > 0 && (
          <div className="flex items-center gap-1">
            {profile.selectedSeasons.length === 4 ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">Year-round</span>
            ) : (
              profile.selectedSeasons.map((s) => (
                <span
                  key={s}
                  className="flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                  style={{ backgroundColor: `${SEASON_COLORS[s]}15`, color: SEASON_COLORS[s], border: `1px solid ${SEASON_COLORS[s]}30` }}
                >
                  <i className={`${SEASON_ICONS[s]} text-[9px]`} />
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </span>
              ))
            )}
          </div>
        )}

        {/* Divider */}
        {profile.selectedSeasons.length > 0 && <div className="w-px h-3 bg-gray-200 flex-shrink-0" />}

        {/* Autonomy */}
        <span className="text-[10px] font-semibold text-gray-500 flex items-center gap-1">
          <i className="ri-battery-2-charge-line text-[10px]" />
          {profile.autonomyDays}d
        </span>

        {/* Tilt */}
        <span className="text-[10px] font-semibold text-gray-500 flex items-center gap-1">
          <i className="ri-sun-line text-[10px]" />
          {profile.tilt}° tilt
        </span>

        {/* Shade */}
        {profile.shadeRisk && (
          <span className="text-[10px] font-semibold text-gray-500 flex items-center gap-1 capitalize">
            <i className="ri-cloud-line text-[10px]" />
            {profile.shadeRisk} shade
          </span>
        )}
      </div>

      {/* Delete warning */}
      {deleteStage === "warning" && deleteWarning && (
        <div
          className="px-4 py-3 border-b"
          style={{
            borderColor: deleteWarning.severity === "high" ? "rgba(239,68,68,0.3)" : "rgba(234,179,8,0.3)",
            background: deleteWarning.severity === "high" ? "rgba(239,68,68,0.05)" : "rgba(234,179,8,0.05)",
          }}
        >
          <div className="flex items-start gap-2">
            <i
              className="ri-ai-generate text-sm flex-shrink-0 mt-0.5"
              style={{ color: deleteWarning.severity === "high" ? "#dc2626" : "#b45309" }}
            />
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-semibold"
                style={{ color: deleteWarning.severity === "high" ? "#dc2626" : "#92400e" }}
              >
                {deleteWarning.message}
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: "#7a8a7c" }}>{deleteWarning.consequence}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2.5">
            <button
              onClick={onDelete}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer whitespace-nowrap bg-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_80%,transparent)] transition-colors"
            >
              Yes, delete it
            </button>
            <button
              onClick={cancelDelete}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap border transition-colors"
              style={{ borderColor: "#e8e3da", color: "#7a8a7c" }}
            >
              Keep it
            </button>
          </div>
        </div>
      )}

      {/* Action row */}
      <div className="px-3 py-2.5 bg-white flex items-center gap-2 flex-wrap">
        {/* Plan trip */}
        {profile.locationName && (
          <button
            onClick={onPlanHere}
            disabled={planningDestSaving}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-all disabled:opacity-60 flex-shrink-0"
            style={planningDestSet
              ? { borderColor: "rgba(34,197,94,0.4)", background: "rgba(34,197,94,0.06)", color: "#16a34a" }
              : { borderColor: `${color}30`, background: `${color}06`, color }
            }
          >
            {planningDestSaving ? (
              <><div className="w-3 h-3 border border-current/30 border-t-current rounded-full animate-spin" />Saving...</>
            ) : planningDestSet ? (
              <><i className="ri-checkbox-circle-fill text-xs" />Theme set!</>
            ) : (
              <><i className="ri-navigation-line text-xs" />Plan trip here</>
            )}
          </button>
        )}

        {/* Set active */}
        {!isActive && (
          <button
            onClick={onSetActive}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-all"
            style={{ borderColor: "#e8e3da", color: "#6b7c6e", background: "#faf8f4" }}
          >
            <i className="ri-checkbox-circle-line text-xs" />
            Set active
          </button>
        )}

        <div className="flex-1" />

        {/* Edit */}
        <button
          onClick={onEdit}
          className="w-8 h-8 flex items-center justify-center rounded-lg border cursor-pointer transition-all"
          style={{ borderColor: "#e8e3da", color: "#7a8a7c", background: "#faf8f4" }}
          title="Edit location"
        >
          <i className="ri-pencil-line text-xs" />
        </button>

        {/* Delete */}
        {deleteStage === "loading" ? (
          <div className="w-8 h-8 flex items-center justify-center rounded-lg border" style={{ borderColor: "#e8e3da" }}>
            <div className="w-3.5 h-3.5 border border-gray-300 border-t-red-400 rounded-full animate-spin" />
          </div>
        ) : (
          <button
            onClick={handleDeleteClick}
            className="w-8 h-8 flex items-center justify-center rounded-lg border cursor-pointer transition-all"
            style={deleteStage === "warning"
              ? { borderColor: "rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.08)", color: "#dc2626" }
              : { borderColor: "#e8e3da", color: "#a0a89e", background: "#faf8f4" }
            }
            title="Delete location"
          >
            <i className={`${deleteStage === "warning" ? "ri-alert-line" : "ri-delete-bin-line"} text-xs`} />
          </button>
        )}
      </div>
    </div>
  );
}
