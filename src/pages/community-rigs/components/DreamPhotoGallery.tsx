/**
 * DreamPhotoGallery
 * "Why we're doing this" — community dream photos with voting.
 * Monthly winner gets featured in the hero background.
 */
import { useState, useEffect } from "react";
import DreamPhotoSubmitModal from "./DreamPhotoSubmitModal";
import { safeParseJson } from "@/lib/safeStorage";

interface DreamPhoto {
  id: string;
  photoUrl: string;
  why: string;
  person: string;
  location: string;
  buildType: string;
  buildTypeIcon: string;
  votes: number;
  month: string;
  isWinner?: boolean;
  isCurrentMonth?: boolean;
}

// ── Mock dream photos — realistic, emotional, rig-invisible ──────────────────
const MOCK_DREAMS: DreamPhoto[] = [
  {
    id: "dream-01",
    photoUrl: "https://readdy.ai/api/search-image?query=breathtaking%20sunrise%20over%20misty%20Scottish%20highlands%20valley%2C%20golden%20light%20breaking%20through%20low%20clouds%20illuminating%20ancient%20heather%20moorland%2C%20dramatic%20sky%20with%20rays%20of%20light%2C%20no%20people%2C%20no%20vehicles%2C%20pure%20wilderness%20solitude%2C%20cinematic%20landscape%20photography%2C%20rich%20amber%20and%20purple%20tones%2C%20photorealistic&width=800&height=560&seq=dream-scotland-sunrise-v9&orientation=landscape",
    why: "First morning with no alarm, no commute, nowhere to be.",
    person: "Sarah T.",
    location: "Cairngorms, Scotland",
    buildType: "van",
    buildTypeIcon: "ri-car-line",
    votes: 312,
    month: "April 2026",
    isWinner: true,
    isCurrentMonth: false,
  },
  {
    id: "dream-02",
    photoUrl: "https://readdy.ai/api/search-image?query=remote%20Australian%20outback%20campsite%20at%20dusk%2C%20vast%20red%20earth%20plain%20stretching%20to%20horizon%20under%20enormous%20orange%20and%20purple%20sunset%20sky%2C%20lone%20campfire%20glowing%20warmly%2C%20no%20people%20visible%2C%20ancient%20desert%20landscape%2C%20cinematic%20wide%20angle%20photography%2C%20rich%20ochre%20and%20crimson%20tones%2C%20photorealistic&width=800&height=560&seq=dream-outback-dusk-v9&orientation=landscape",
    why: "200km from the nearest town, running on nothing but sun.",
    person: "Matt K.",
    location: "Nullarbor Plain, WA",
    buildType: "ute",
    buildTypeIcon: "ri-truck-line",
    votes: 287,
    month: "March 2026",
    isCurrentMonth: false,
  },
  {
    id: "dream-03",
    photoUrl: "https://readdy.ai/api/search-image?query=peaceful%20English%20canal%20at%20golden%20hour%2C%20ancient%20stone%20bridge%20reflected%20in%20perfectly%20still%20water%2C%20weeping%20willows%20trailing%20in%20the%20water%2C%20warm%20amber%20evening%20light%2C%20lush%20green%20English%20countryside%2C%20no%20people%2C%20cinematic%20landscape%20photography%2C%20rich%20greens%20and%20warm%20golds%2C%20photorealistic&width=800&height=560&seq=dream-canal-golden-v9&orientation=landscape",
    why: "We sold the house. Best decision we ever made.",
    person: "Sarah & Jim",
    location: "Oxford Canal, England",
    buildType: "marine",
    buildTypeIcon: "ri-ship-line",
    votes: 241,
    month: "February 2026",
    isCurrentMonth: false,
  },
  {
    id: "dream-04",
    photoUrl: "https://readdy.ai/api/search-image?query=dramatic%20Montana%20mountain%20wilderness%20at%20dawn%2C%20snow-capped%20peaks%20reflected%20in%20a%20perfectly%20still%20alpine%20lake%2C%20dense%20pine%20forest%20surrounding%20the%20water%2C%20mist%20rising%20from%20the%20surface%2C%20no%20people%2C%20cinematic%20landscape%20photography%2C%20deep%20forest%20greens%20and%20cool%20blues%2C%20photorealistic&width=800&height=560&seq=dream-montana-dawn-v9&orientation=landscape",
    why: "My kids grew up knowing what silence sounds like.",
    person: "Jake R.",
    location: "Glacier National Park, MT",
    buildType: "cabin",
    buildTypeIcon: "ri-home-3-line",
    votes: 198,
    month: "May 2026",
    isCurrentMonth: true,
  },
  {
    id: "dream-05",
    photoUrl: "https://readdy.ai/api/search-image?query=stunning%20Bavarian%20alpine%20meadow%20in%20summer%2C%20wildflowers%20in%20foreground%2C%20dramatic%20snow-capped%20mountain%20peaks%20behind%2C%20golden%20afternoon%20light%2C%20no%20people%2C%20cinematic%20landscape%20photography%2C%20rich%20greens%20and%20warm%20amber%20tones%2C%20photorealistic&width=800&height=560&seq=dream-bavaria-meadow-v9&orientation=landscape",
    why: "Three months through Europe. Never paid for a campsite.",
    person: "Lukas B.",
    location: "Berchtesgaden, Bavaria",
    buildType: "van",
    buildTypeIcon: "ri-car-line",
    votes: 176,
    month: "May 2026",
    isCurrentMonth: true,
  },
  {
    id: "dream-06",
    photoUrl: "https://readdy.ai/api/search-image?query=remote%20New%20Zealand%20fjord%20at%20sunset%2C%20dramatic%20steep%20cliffs%20plunging%20into%20dark%20still%20water%2C%20golden%20and%20pink%20sky%20reflected%20perfectly%2C%20ancient%20rainforest%20on%20cliff%20faces%2C%20no%20people%2C%20cinematic%20landscape%20photography%2C%20deep%20greens%20and%20warm%20sunset%20tones%2C%20photorealistic&width=800&height=560&seq=dream-nz-fjord-v9&orientation=landscape",
    why: "The storm lasted 4 days. We were warm the whole time.",
    person: "Aroha W.",
    location: "Fiordland, New Zealand",
    buildType: "rv",
    buildTypeIcon: "ri-caravan-line",
    votes: 154,
    month: "May 2026",
    isCurrentMonth: true,
  },
  {
    id: "dream-07",
    photoUrl: "https://readdy.ai/api/search-image?query=vast%20Saharan%20desert%20landscape%20at%20night%2C%20infinite%20star%20field%20above%2C%20milky%20way%20clearly%20visible%2C%20ancient%20sand%20dunes%20in%20foreground%2C%20no%20people%2C%20cinematic%20astrophotography%2C%20deep%20indigo%20and%20silver%20tones%2C%20photorealistic&width=800&height=560&seq=dream-sahara-stars-v9&orientation=landscape",
    why: "I retired early. This is what I retired for.",
    person: "Bernard L.",
    location: "Sahara, Morocco",
    buildType: "rv",
    buildTypeIcon: "ri-caravan-line",
    votes: 143,
    month: "May 2026",
    isCurrentMonth: true,
  },
  {
    id: "dream-08",
    photoUrl: "https://readdy.ai/api/search-image?query=remote%20Tasmanian%20wilderness%20at%20golden%20hour%2C%20ancient%20pandani%20trees%20and%20buttongrass%20moorland%2C%20dramatic%20orange%20sky%2C%20pristine%20wilderness%20with%20no%20signs%20of%20civilisation%2C%20cinematic%20landscape%20photography%2C%20warm%20amber%20and%20deep%20green%20tones%2C%20photorealistic&width=800&height=560&seq=dream-tasmania-wild-v9&orientation=landscape",
    why: "My daughter asked if we could stay one more week. We did.",
    person: "Ange M.",
    location: "Southwest Tasmania",
    buildType: "van",
    buildTypeIcon: "ri-car-line",
    votes: 128,
    month: "May 2026",
    isCurrentMonth: true,
  },
];

const MONTH_TABS = ["May 2026", "April 2026", "March 2026", "February 2026"];

function DreamCard({ photo, onVote, hasVoted, rank }: {
  photo: DreamPhoto;
  onVote: (id: string) => void;
  hasVoted: boolean;
  rank: number;
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="relative rounded-2xl overflow-hidden group cursor-pointer transition-all duration-300"
      style={{
        border: photo.isWinner ? "2px solid #ffd700" : "1px solid #e0dbd0",
        transform: hovered ? "translateY(-3px)" : "translateY(0)",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Image */}
      <div className="relative overflow-hidden" style={{ height: "220px" }}>
        {!imgLoaded && (
          <div className="absolute inset-0 animate-pulse" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }} />
        )}
        <img
          src={photo.photoUrl}
          alt={photo.why}
          className="w-full h-full object-cover transition-transform duration-700"
          style={{ opacity: imgLoaded ? 1 : 0, transform: hovered ? "scale(1.05)" : "scale(1)" }}
          onLoad={() => setImgLoaded(true)}
          loading="lazy"
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, #000 80%, transparent) 0%, color-mix(in srgb, #000 15%, transparent) 55%, transparent 100%)" }} />

        {/* Winner crown */}
        {photo.isWinner && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full" style={{ background: "color-mix(in srgb, #000 65%, transparent)", border: "1px solid rgba(255,215,0,0.5)" }}>
            <i className="ri-trophy-fill text-xs" style={{ color: "#ffd700" }} />
            <span className="text-[10px] font-black" style={{ color: "#ffd700" }}>Winner — {photo.month}</span>
          </div>
        )}

        {/* Current month badge */}
        {photo.isCurrentMonth && !photo.isWinner && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "color-mix(in srgb, #000 55%, transparent)", border: "1px solid rgba(255,255,255,0.2)" }}>
            <span className="text-[10px] font-bold text-white">Voting open</span>
          </div>
        )}

        {/* Rank */}
        {rank <= 3 && photo.isCurrentMonth && (
          <div
            className="absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-full text-xs font-black"
            style={{
              background: rank === 1 ? "#ffd700" : rank === 2 ? "#c0c0c0" : "#cd7f32",
              color: rank === 1 ? "#1c2b1e" : "white",
            }}
          >
            {rank}
          </div>
        )}

        {/* Build type */}
        <div className="absolute bottom-3 right-3">
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: "color-mix(in srgb, #000 55%, transparent)", color: "rgba(255,255,255,0.85)", border: "1px solid rgba(255,255,255,0.15)" }}>
            <i className={`${photo.buildTypeIcon} text-[9px]`} />
            {photo.buildType}
          </div>
        </div>

        {/* The why — overlaid on image */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-4">
          <p className="text-sm font-bold leading-snug text-white mb-1" style={{ textShadow: "0 1px 4px color-mix(in srgb, #000 50%, transparent)" }}>
            &ldquo;{photo.why}&rdquo;
          </p>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "rgba(255,255,255,0.65)" }}>
            <i className="ri-user-line text-[9px]" />
            <span>{photo.person}</span>
            {photo.location && (
              <>
                <span style={{ color: "rgba(255,255,255,0.35)" }}>·</span>
                <i className="ri-map-pin-line text-[9px]" />
                <span>{photo.location}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Vote footer */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ background: "#fff" }}
      >
        <button
          onClick={(e) => { e.stopPropagation(); onVote(photo.id); }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
          style={hasVoted
            ? { background: "color-mix(in srgb, var(--color-connect) 12%, transparent)", color: "var(--color-connect)", border: "1px solid color-mix(in srgb, var(--color-connect) 30%, transparent)" }
            : { background: "#f0ece4", color: "#5a6b5c", border: "1px solid #d0c9bc" }
          }
        >
          <i className={`${hasVoted ? "ri-heart-fill" : "ri-heart-line"} text-sm`} />
          {hasVoted ? "Voted" : "Vote for this"}
        </button>
        <div className="flex items-center gap-1.5 text-xs" style={{ color: "#a0a89e" }}>
          <i className="ri-heart-line text-xs" />
          <span className="font-bold" style={{ color: "#5a6b5c" }}>{photo.votes + (hasVoted ? 1 : 0)}</span>
          <span>votes</span>
        </div>
      </div>
    </div>
  );
}

export default function DreamPhotoGallery() {
  const [activeMonth, setActiveMonth] = useState("May 2026");
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [showSubmit, setShowSubmit] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("dream_photo_votes");
      if (stored) setVotedIds(new Set(safeParseJson(stored, [] as string[])));
    } catch { /* ignore */ }
  }, []);

  const handleVote = (id: string) => {
    if (votedIds.has(id)) return;
    const next = new Set(votedIds);
    next.add(id);
    setVotedIds(next);
    try { localStorage.setItem("dream_photo_votes", JSON.stringify([...next])); } catch { /* ignore */ }
  };

  const filtered = MOCK_DREAMS.filter((d) => d.month === activeMonth);
  const sorted = [...filtered].sort((a, b) => (b.votes + (votedIds.has(b.id) ? 1 : 0)) - (a.votes + (votedIds.has(a.id) ? 1 : 0)));

  const winner = MOCK_DREAMS.find((d) => d.isWinner);

  return (
    <section className="py-12 px-6" style={{ background: "#f0ece4", borderTop: "1px solid #e0dbd0", borderBottom: "1px solid #e0dbd0" }}>
      <div className="max-w-6xl mx-auto">

        {/* Section header */}
        <div className="flex items-start justify-between gap-4 mb-8 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "rgba(255,215,0,0.15)", border: "1px solid rgba(255,215,0,0.3)" }}>
                <i className="ri-image-line text-base" style={{ color: "#b8860b" }} />
              </div>
              <h2 className="text-xl font-extrabold" style={{ color: "#1c2b1e" }}>This is why people build</h2>
            </div>
            <p className="text-sm max-w-lg leading-relaxed" style={{ color: "#5a6b5c" }}>
              Not photos of rigs — photos of <strong>why</strong> people built them. The moments the system made possible. Community votes monthly. Winner gets a free Pro month and their photo becomes the hero background.
            </p>
          </div>
        </div>

        {/* Conversion CTA banner */}
        <div
          className="rounded-2xl p-5 mb-8 flex flex-col md:flex-row items-start md:items-center gap-4"
          style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(255,215,0,0.15)" }}>
            <i className="ri-lightbulb-flash-line text-lg" style={{ color: "#ffd700" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white mb-0.5">Every dream starts with a plan</p>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.6)" }}>
              Inspired by what you see? Size your rig in 60 seconds — we&apos;ll show you exactly what battery, solar and inverter you need.
            </p>
          </div>
          <a
            href="/new-rig"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all flex-shrink-0"
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-lightbulb-flash-line" />
            Size my rig in 60 seconds
          </a>
        </div>

        {/* Current winner spotlight */}
        {winner && activeMonth !== "May 2026" && (
          <div
            className="rounded-2xl overflow-hidden mb-8 flex flex-col md:flex-row"
            style={{ border: "2px solid #ffd700", background: "#fff" }}
          >
            <div className="relative md:w-2/5 flex-shrink-0" style={{ minHeight: "220px" }}>
              <img
                src={winner.photoUrl}
                alt={winner.why}
                className="w-full h-full object-cover"
                style={{ minHeight: "220px" }}
                loading="lazy"
              />
              <div className="absolute inset-0" style={{ background: "linear-gradient(to right, transparent 60%, rgba(255,255,255,0.95) 100%)" }} />
              <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "color-mix(in srgb, #000 65%, transparent)", border: "1px solid rgba(255,215,0,0.5)" }}>
                <i className="ri-trophy-fill text-sm" style={{ color: "#ffd700" }} />
                <span className="text-xs font-black" style={{ color: "#ffd700" }}>April Winner</span>
              </div>
            </div>
            <div className="flex-1 p-6 flex flex-col justify-center">
              <div className="flex items-center gap-2 mb-3">
                <i className="ri-trophy-fill text-lg" style={{ color: "#ffd700" }} />
                <span className="text-xs font-black uppercase tracking-widest" style={{ color: "#b8860b" }}>Dream of the Month — April 2026</span>
              </div>
              <p className="text-xl font-black leading-snug mb-3" style={{ color: "#1c2b1e" }}>
                &ldquo;{winner.why}&rdquo;
              </p>
              <div className="flex items-center gap-2 text-sm mb-4" style={{ color: "#7a8a7c" }}>
                <i className="ri-user-line text-xs" />
                <span className="font-semibold">{winner.person}</span>
                <span style={{ color: "#d0c9bc" }}>·</span>
                <i className="ri-map-pin-line text-xs" />
                <span>{winner.location}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold" style={{ background: "rgba(255,215,0,0.12)", color: "#b8860b", border: "1px solid rgba(255,215,0,0.3)" }}>
                  <i className="ri-heart-fill text-xs" />
                  {winner.votes} votes
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ background: "#f0ece4", color: "#5a6b5c" }}>
                  <i className="ri-image-line text-xs" />
                  Featured as hero background for April
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Month tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {MONTH_TABS.map((month) => {
            const isActive = activeMonth === month;
            const isCurrent = month === "May 2026";
            return (
              <button
                key={month}
                onClick={() => setActiveMonth(month)}
                className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: "#1c2b1e", borderColor: "#1c2b1e", color: "white" }
                  : { background: "#fff", borderColor: "#d0c9bc", color: "#5a6b5c" }
                }
              >
                {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)]/100 flex-shrink-0" />}
                {month}
                {isCurrent && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.15)", color: "#16a34a" }}>Voting open</span>}
              </button>
            );
          })}
        </div>

        {/* Voting callout — current month only */}
        {activeMonth === "May 2026" && (
          <div
            className="rounded-xl px-5 py-4 mb-6 flex items-center gap-4"
            style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(255,215,0,0.15)" }}>
              <i className="ri-trophy-line text-lg" style={{ color: "#ffd700" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white">Voting closes 31 May</p>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.55)" }}>
                Winner gets a free Pro month + their photo becomes the hero background for June. One vote per person.
              </p>
            </div>
            <div className="flex-shrink-0 text-right">
              <p className="text-xl font-black" style={{ color: "#ffd700" }}>{sorted[0]?.votes ?? 0}</p>
              <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.4)" }}>leading votes</p>
            </div>
          </div>
        )}

        {/* Photo grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {sorted.map((photo, i) => (
            <DreamCard
              key={photo.id}
              photo={photo}
              onVote={handleVote}
              hasVoted={votedIds.has(photo.id)}
              rank={i + 1}
            />
          ))}
        </div>

        {/* Submit nudge */}
        {submitted ? (
          <div className="rounded-2xl p-6 text-center" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
            <i className="ri-heart-line text-2xl mb-2 block" style={{ color: "var(--color-connect)" }} />
            <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>Your dream is in the running</p>
            <p className="text-xs" style={{ color: "#7a8a7c" }}>Community voting closes 31 May. We&apos;ll notify you if you win.</p>
          </div>
        ) : (
          <div
            className="rounded-2xl p-6 flex flex-col md:flex-row items-center gap-5"
            style={{ background: "#fff", border: "1px solid #e0dbd0" }}
          >
            <div className="flex-1 text-center md:text-left">
              <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>What&apos;s your dream?</p>
              <p className="text-xs leading-relaxed" style={{ color: "#7a8a7c" }}>
                One photo. One sentence. The moment your system made possible. Every build type, every budget — the playing field is completely level.
              </p>
            </div>
            <button
              onClick={() => setShowSubmit(true)}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all flex-shrink-0"
              style={{ background: "var(--color-connect)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              <i className="ri-image-add-line" />
              Share your dream
            </button>
          </div>
        )}
      </div>

      {showSubmit && (
        <DreamPhotoSubmitModal
          onClose={() => setShowSubmit(false)}
          onSubmitted={() => { setSubmitted(true); setShowSubmit(false); }}
        />
      )}
    </section>
  );
}
