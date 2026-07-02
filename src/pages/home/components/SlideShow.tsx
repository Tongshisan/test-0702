import { useState, useMemo } from "react";
import StepVideoEmbed from "@/pages/home/components/StepVideoEmbed";

interface StepVideoProps {
  videoId: string;
  videoTitle: string;
}

const steps = [
  { id: 1,  label: "New Build",       color: "var(--color-warning)", videoId: "J53lSLndfCg", videoTitle: "DIY Solar Setup: Easy Step by Step Instructions" },
  { id: 2,  label: "Location",        color: "var(--color-success)", videoId: "u_B-QQurNWs", videoTitle: "How to Calculate Peak Sun Hours (Worldwide)" },
  { id: 3,  label: "Your Setup",      color: "var(--color-warning)", videoId: "Pd5IqeBq42k", videoTitle: "Build a 3000W Off-grid Solar System in 30 Min!" },
  { id: 4,  label: "Autonomy",        color: "var(--color-warning)", videoId: "-3dNJAe8XEc", videoTitle: "Top 10 Beginner Mistakes in DIY Solar" },
  { id: 5,  label: "Loads",           color: "var(--color-cool)", videoId: "X_0AecD6E1M", videoTitle: "Ultimate Guide to Install an Off-Grid Solar System" },
  { id: 6,  label: "Recommendations", color: "var(--color-learn)", videoId: "kF_cVEYxj3E", videoTitle: "Solar Charge Controller Buyers Guide — Beginner Friendly" },
  { id: 7,  label: "Products",        color: "var(--color-warning)", videoId: "xb_ixg1eilU", videoTitle: "12V Beginner Friendly Solar System Packages!" },
  { id: 8,  label: "Cables & Fuses",  color: "var(--color-secondary)", videoId: "cCH4IEs1Vzc", videoTitle: "Complete Solar Panel System Wiring Diagram" },
  { id: 9,  label: "Summary",         color: "var(--color-accent)", videoId: "vnjMQLhp6LE", videoTitle: "DIY Off-Grid Solar — Full Install & Wire Diagrams" },
  { id: 10, label: "Wiring Diagram",  color: "var(--color-success)", videoId: "X_0AecD6E1M", videoTitle: "Ultimate Guide to Install an Off-Grid Solar System" },
];

function PhoneFrame({ src, alt, accent, className = "", style = {} }: { src: string; alt: string; accent?: string; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`bg-[#1c1c1e] rounded-[2.5rem] overflow-hidden ${className}`}
      style={{ border: `1px solid ${accent ? accent + "40" : "rgba(255,255,255,0.10)"}`, boxShadow: accent ? `0 32px 80px color-mix(in srgb, #000 70%, transparent), 0 0 0 1px ${accent}25` : "0 32px 80px color-mix(in srgb, #000 70%, transparent)", ...style }}>
      <div className="flex justify-center pt-3 pb-1">
        <div className="w-20 h-1.5 bg-white/15 rounded-full" />
      </div>
      <img src={src} alt={alt} className="w-full" loading="lazy" />
      <div className="flex justify-center py-3">
        <div className="w-24 h-1 bg-white/20 rounded-full" />
      </div>
    </div>
  );
}

function Step1({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="p-8 md:p-12 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 text-[var(--color-warning)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-refresh-line" /> New Build or Upgrade
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Starting Fresh — or Already Have a System?</h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">
            Whether you're designing your first off-grid setup from scratch or upgrading an existing one, the app walks you through every step. Adding a bigger inverter, extra DC or AC loads, a new solar blanket — just tell it what you have and what you're adding, and it'll confirm your configuration is safe and correctly sized.
          </p>
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-warning)]/15 shrink-0">
                <i className="ri-sparkling-2-line text-[var(--color-warning)] text-lg" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Fresh Build</p>
                <p className="text-white/45 text-sm leading-relaxed">Start with a blank slate. Add all your planned loads, pick your location, and get a complete solar, battery, and charging recommendation ready to build.</p>
              </div>
            </div>
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#10b981]/15 shrink-0">
                <i className="ri-tools-line text-[#10b981] text-lg" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Upgrade Existing System</p>
                <p className="text-white/45 text-sm leading-relaxed">Enter what you already own — batteries, panels, inverter, chargers — then add what you're upgrading. The app validates the whole configuration and flags any issues before you buy.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col bg-gradient-to-br from-[#1a1a1a] to-[#0f0f0f]">
          <div className="relative flex items-center justify-center flex-1 p-8 md:p-10 min-h-[260px]">
            <div className="absolute w-56 h-56 rounded-full bg-[var(--color-warning)]/10 blur-3xl" />
            <div className="relative z-10 w-[200px] md:w-[240px]">
              <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/b6cdc66ef3064f3ff4e303a60cb9ed73.png" alt="New or Upgrade your off-grid system" />
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
      </div>
    </div>
  );
}

function Step2({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="flex flex-col bg-gradient-to-br from-[#0f1a14] to-[#0f0f0f] order-2 lg:order-1">
          <div className="relative flex items-center justify-center flex-1 p-8 md:p-10 min-h-[260px]">
            <div className="absolute w-56 h-56 rounded-full bg-[#10b981]/10 blur-3xl" />
            <div className="relative z-10 w-[200px] md:w-[240px]">
              <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/835d89645f2ba69253569dafc56d4174.png" alt="Location and solar potential — seasonal sun hours" />
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
        <div className="p-8 md:p-12 flex flex-col justify-center order-1 lg:order-2">
          <div className="inline-flex items-center gap-2 bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 text-[var(--color-success)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-map-pin-2-line" /> Location Intelligence
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Your Location is the Foundation of Every Calculation</h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">
            We use geolocation to understand where your setup will live and which seasons you'll actually be using it. That context is the bedrock of your solar potential — so every panel, battery, and load recommendation is grounded in your real-world conditions, not averages.
          </p>
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-success)]/15 shrink-0">
                <i className="ri-sun-line text-[var(--color-success)] text-lg" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Seasonal Sun Hour Profiling</p>
                <p className="text-white/45 text-sm leading-relaxed">Pick the seasons you'll be off-grid and we'll calculate peak sun hours for each one — sizing your system against your worst-case window, not your best.</p>
              </div>
            </div>
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-warning)]/15 shrink-0">
                <i className="ri-alert-line text-[var(--color-warning)] text-lg" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Low Yield Detection &amp; Top-Up Suggestions</p>
                <p className="text-white/45 text-sm leading-relaxed">When your location shows a weak solar window, the app flags it and suggests smart ways to bridge the gap — extra panels, a generator top-up, or load shedding strategies tailored to your setup.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step3({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="p-8 md:p-12 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 text-[var(--color-warning)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-settings-3-line" /> Your Setup
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">We Build Your System Around How <span className="text-[var(--color-warning)]">You</span> Live</h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">Tell us your setup type — van, cabin, boat, or something else — along with your charging sources and any AC or DC loads. The app uses that picture to understand exactly what your system needs to deliver.</p>
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-warning)]/15 shrink-0">
                <i className="ri-caravan-line text-[var(--color-warning)] text-lg" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Setup Type &amp; Charging Sources</p>
                <p className="text-white/45 text-sm leading-relaxed">RV, cabin, boat, or shed — each has different wiring norms and load profiles. Add your solar, shore power, alternator, or generator inputs and we factor them all in.</p>
              </div>
            </div>
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-success)]/15 shrink-0">
                <i className="ri-compass-3-line text-[var(--color-success)] text-lg" />
              </div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Panel Angle, Direction &amp; Yield Optimisation</p>
                <p className="text-white/45 text-sm leading-relaxed">Once we know your setup, we ask about panel mounting — tilt angle, orientation, and shade exposure. That data feeds straight back into your solar yield calculation, giving you a number you can actually trust.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col bg-gradient-to-br from-[#1a0e05] to-[#0f0f0f]">
          <div className="relative flex items-center justify-center flex-1 min-h-[280px] overflow-hidden p-6 md:p-8">
            <div className="absolute w-64 h-64 rounded-full bg-[var(--color-warning)]/12 blur-3xl left-1/3 top-1/3 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute w-40 h-40 rounded-full bg-[#10b981]/10 blur-3xl right-6 bottom-10" />
            <div className="absolute z-10" style={{ transform: "translate(-52px, 8px) rotate(-6deg)", filter: "drop-shadow(0 24px 48px color-mix(in srgb, #000 80%, transparent))" }}>
              <div className="w-[160px] md:w-[185px]">
                <div className="bg-[#1c1c1e] rounded-[2.2rem] border border-white/8 overflow-hidden" style={{ boxShadow: "0 24px 60px color-mix(in srgb, #000 60%, transparent)" }}>
                  <div className="flex justify-center pt-3 pb-1"><div className="w-16 h-1.5 bg-white/12 rounded-full" /></div>
                  <img src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/d8eeb6ea4306c79c233758bfeeb4db45.png" alt="Setup type and charging sources" className="w-full opacity-70" loading="lazy" />
                  <div className="flex justify-center py-2.5"><div className="w-20 h-1 bg-white/15 rounded-full" /></div>
                </div>
              </div>
            </div>
            <div className="relative z-20" style={{ transform: "translate(44px, -8px) rotate(4deg)", filter: "drop-shadow(0 32px 64px color-mix(in srgb, #000 90%, transparent))" }}>
              <div className="w-[170px] md:w-[195px]">
                <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/76f93ea347471863715249759dc6f6f6.png" alt="Roof direction and panel angle optimisation" accent="#f97316" />
              </div>
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
      </div>
    </div>
  );
}

function Step4({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="flex flex-col bg-gradient-to-br from-[#0f1510] to-[#0f0f0f] order-2 lg:order-1">
          <div className="relative flex items-center justify-center flex-1 p-8 md:p-10 min-h-[260px]">
            <div className="absolute w-56 h-56 rounded-full bg-[var(--color-warning)]/10 blur-3xl" />
            <div className="relative z-10 w-[200px] md:w-[240px]">
              <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/8e0bf247946939b37c31f5e8cbeb15d1.png" alt="Battery autonomy selection" />
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
        <div className="p-8 md:p-12 flex flex-col justify-center order-1 lg:order-2">
          <div className="inline-flex items-center gap-2 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 text-[var(--color-warning)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-battery-charge-line" /> Battery Autonomy
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">What Happens When the <span className="text-[var(--color-warning)]">Sun Doesn&apos;t Show Up?</span></h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">Off-grid doesn't mean the sun always cooperates. We ask how many consecutive cloudy days your battery bank should carry your loads — without needing to fire up the generator, plug into shore power, or go for a drive. That single answer directly determines your battery capacity.</p>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4 bg-white/4 border border-white/8 rounded-2xl px-4 py-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-warning)]/15 shrink-0"><span className="text-[var(--color-warning)] text-xs font-extrabold">1–2</span></div>
              <div><p className="text-white font-semibold text-sm">Sunny climates</p><p className="text-white/40 text-xs">Minimal backup — you rarely need more than a day of reserve</p></div>
            </div>
            <div className="flex items-center gap-4 bg-[var(--color-warning)]/8 border border-[var(--color-warning)]/20 rounded-2xl px-4 py-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-warning)]/20 shrink-0"><span className="text-[var(--color-warning)] text-xs font-extrabold">2–3</span></div>
              <div><p className="text-white font-semibold text-sm">Most climates — recommended default</p><p className="text-white/40 text-xs">Good balance of battery size vs. weather resilience</p></div>
            </div>
            <div className="flex items-center gap-4 bg-white/4 border border-white/8 rounded-2xl px-4 py-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-warning)]/15 shrink-0"><span className="text-[var(--color-warning)] text-xs font-extrabold">4–5</span></div>
              <div><p className="text-white font-semibold text-sm">Variable &amp; overcast regions</p><p className="text-white/40 text-xs">Extended winter use or remote locations — maximum self-sufficiency</p></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step5({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="p-8 md:p-12 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 bg-[var(--color-cool)]/10 border border-[var(--color-cool)]/30 text-[var(--color-cool)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-plug-line" /> DC &amp; AC Loads
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Everything You Plug In — <span style={{ color: "var(--color-cool)" }}>Accounted For</span></h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">Choose from a comprehensive list of common 12V DC and AC appliances, or add your own. Every item ships with sensible defaults — watts, hours per day, duty cycle — but you can tweak each one to match exactly how you use it. As you build your list, the app assembles a real load profile and shows your total daily draw in real time.</p>
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-cool)]/15 shrink-0"><i className="ri-list-check-3 text-[var(--color-cool)] text-lg" /></div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Common DC &amp; AC Appliance Library</p>
                <p className="text-white/45 text-sm leading-relaxed">Fridges, pumps, lights, laptops, inverter ACs and more — pre-loaded with real-world watt and duty-cycle defaults so you&apos;re not starting from scratch.</p>
              </div>
            </div>
            <div className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-success)]/15 shrink-0"><i className="ri-save-3-line text-[var(--color-success)] text-lg" /></div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">Save Multiple Load Profiles</p>
                <p className="text-white/45 text-sm leading-relaxed">Create a Summer profile with the air con running and a Winter profile without it. Switch between them instantly to see how your system handles each scenario — no re-entering data.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col bg-gradient-to-br from-[#091515] to-[#0f0f0f]">
          <div className="relative flex items-center justify-center flex-1 min-h-[280px] overflow-hidden p-6 md:p-8">
            <div className="absolute w-64 h-64 rounded-full bg-[var(--color-cool)]/10 blur-3xl left-1/3 top-1/3 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute w-40 h-40 rounded-full bg-[var(--color-success)]/8 blur-3xl right-6 bottom-10" />
            <div className="absolute z-10" style={{ transform: "translate(-52px, 8px) rotate(-6deg)", filter: "drop-shadow(0 24px 48px color-mix(in srgb, #000 80%, transparent))" }}>
              <div className="w-[160px] md:w-[185px]">
                <div className="bg-[#1c1c1e] rounded-[2.2rem] border border-white/8 overflow-hidden" style={{ boxShadow: "0 24px 60px color-mix(in srgb, #000 60%, transparent)" }}>
                  <div className="flex justify-center pt-3 pb-1"><div className="w-16 h-1.5 bg-white/12 rounded-full" /></div>
                  <img src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/22ab8fc7c82317112e9ae4ec12f84bf5.png" alt="DC loads list" className="w-full opacity-70" loading="lazy" />
                  <div className="flex justify-center py-2.5"><div className="w-20 h-1 bg-white/15 rounded-full" /></div>
                </div>
              </div>
            </div>
            <div className="relative z-20" style={{ transform: "translate(44px, -8px) rotate(4deg)", filter: "drop-shadow(0 32px 64px color-mix(in srgb, #000 90%, transparent))" }}>
              <div className="w-[170px] md:w-[195px]">
                <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/85f20dda9981779f4a2a647ecf1465c8.png" alt="AC loads selection" accent="var(--color-cool)" />
              </div>
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
      </div>
    </div>
  );
}

function Step6({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="flex flex-col bg-gradient-to-br from-[#0d1a0d] to-[#0f0f0f] order-2 lg:order-1">
          <div className="relative flex items-center justify-center flex-1 min-h-[320px] overflow-hidden p-6 md:p-8">
            <div className="absolute w-72 h-72 rounded-full bg-[var(--color-learn)]/8 blur-3xl left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute w-40 h-40 rounded-full bg-[var(--color-warning)]/6 blur-3xl right-4 bottom-8" />
            {[
              { img: "https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/c6ccacd2149e3494c682c2f78551c7c2.png", tx: -118, ty: 18, rot: -14, op: 35, w: "w-[100px] md:w-[120px]", z: 10, r: "1.8rem" },
              { img: "https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/88002b499d01ed24311a11fffede229d.png", tx: -65, ty: 5, rot: -7, op: 75, w: "w-[120px] md:w-[140px]", z: 20, r: "2rem" },
              { img: "https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/6e7def63cafdbd9fb6c4655a10fa26ee.png", tx: 0, ty: -10, rot: 0, op: 100, w: "w-[140px] md:w-[160px]", z: 30, r: "2.5rem", accent: "var(--color-learn)" },
              { img: "https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/eff523f71d1c818e10948d29a27ff91f.png", tx: 65, ty: 5, rot: 7, op: 75, w: "w-[120px] md:w-[140px]", z: 20, r: "2rem" },
              { img: "https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/bfbf0bec3ce0a67024b8ae06927a6aea.png", tx: 118, ty: 18, rot: 14, op: 35, w: "w-[100px] md:w-[120px]", z: 10, r: "1.8rem" },
            ].map((p, i) => (
              <div key={i} className={`${p.tx === 0 ? "relative" : "absolute"} z-${p.z}`} style={{ transform: `translate(${p.tx}px, ${p.ty}px) rotate(${p.rot}deg)`, filter: "drop-shadow(0 20px 40px color-mix(in srgb, #000 75%, transparent))" }}>
                <div className={p.w}>
                  <div className="bg-[#1c1c1e] overflow-hidden" style={{ borderRadius: p.r, border: (p as { accent?: string }).accent ? `1px solid ${(p as { accent?: string }).accent}40` : "1px solid rgba(255,255,255,0.08)", boxShadow: (p as { accent?: string }).accent ? `0 36px 90px color-mix(in srgb, #000 70%, transparent), 0 0 0 1px ${(p as { accent?: string }).accent}30` : "0 20px 50px color-mix(in srgb, #000 55%, transparent)" }}>
                    <div className="flex justify-center pt-2 pb-1"><div className="w-12 h-1 bg-white/10 rounded-full" /></div>
                    <img src={p.img} alt="Recommendations" className="w-full" style={{ opacity: p.op / 100 }} loading="lazy" />
                    <div className="flex justify-center py-2"><div className="w-14 h-0.5 bg-white/10 rounded-full" /></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
        <div className="p-8 md:p-12 flex flex-col justify-center order-1 lg:order-2">
          <div className="inline-flex items-center gap-2 bg-[var(--color-learn)]/10 border border-[var(--color-learn)]/30 text-[var(--color-learn)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-dashboard-3-line" /> System Recommendations
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Your Numbers — Every Single <span style={{ color: "var(--color-learn)" }}>Calculation Explained</span></h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">Once your loads, location, and autonomy are dialled in, the app surfaces four headline numbers that define your entire system. No black box — tap any figure to see exactly how we arrived at it, step by step.</p>
          <div className="grid grid-cols-2 gap-3 mb-6">
            {[
              { icon: "ri-flashlight-line", color: "var(--color-warning)", label: "Wh", title: "Daily Usage", desc: "Total watt-hours consumed every 24 hours across all your loads" },
              { icon: "ri-battery-charge-line", color: "var(--color-warning)", label: "Ah", title: "Battery Storage", desc: "Amp-hours of capacity needed to cover your autonomy window" },
              { icon: "ri-sun-line", color: "var(--color-success)", label: "W Charge", title: "Solar Panel Watts", desc: "Panel wattage required to fully replenish your batteries each day" },
              { icon: "ri-plug-line", color: "var(--color-cool)", label: "W AC", title: "Inverter Capacity", desc: "Peak AC demand your inverter must handle at maximum simultaneous load" },
            ].map((m) => (
              <div key={m.label} className="bg-white/4 border border-white/8 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg shrink-0" style={{ background: m.color + "25" }}>
                    <i className={`${m.icon} text-sm`} style={{ color: m.color }} />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wide" style={{ color: m.color }}>{m.label}</span>
                </div>
                <p className="text-white font-semibold text-sm mb-0.5">{m.title}</p>
                <p className="text-white/40 text-xs leading-snug">{m.desc}</p>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-4 bg-[var(--color-learn)]/8 border border-[var(--color-learn)]/20 rounded-2xl p-4">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-learn)]/15 shrink-0"><i className="ri-add-circle-line text-[var(--color-learn)] text-lg" /></div>
            <div>
              <p className="text-white font-semibold text-sm mb-1">Ready to Build? Add Your Products</p>
              <p className="text-white/45 text-sm leading-relaxed">Jump straight from your requirements into product selection — batteries, panels, inverters, cables, and fuses — all sized and matched to your exact numbers.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step7({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="p-8 md:p-12 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 text-[var(--color-warning)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-shopping-bag-3-line" /> Smart Product Selection
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Products Pre-Filtered to <span className="text-[var(--color-warning)]">Your Exact Numbers</span></h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">Every product shown has already been screened against your calculations — panel angles, azimuth yield, seasonal sun hours, autonomy requirements, and AC demand. No scrolling through incompatible gear. Quantities are automatically calculated too, so you know exactly how many units you need. For solar panels the app determines the optimal wiring mode — Series, Parallel, or Series-Parallel — and only shows charge controllers that are compatible with that configuration.</p>
          <div className="flex flex-col gap-3 mb-6">
            {[
              { n: "01", c: "#f97316", title: "AC Supply — Inverter or Inverter-Charger", sub: "Sized to peak AC demand — quantity auto-calculated, sets battery discharge rate", icon: "ri-flashlight-line" },
              { n: "02", c: "#f59e0b", title: "Batteries — LiFePO₄ or AGM", sub: "Matched to your Ah requirement — quantity auto-calculated, mix supported", icon: "ri-battery-charge-line" },
              { n: "03", c: "var(--color-learn)", title: "Solar Panels — Series, Parallel or Series-Parallel", sub: "Wiring mode matched to your requirements — panel count & compatible charge controllers auto-selected", icon: "ri-sun-line" },
            ].map((s) => (
              <div key={s.n} className="flex items-center gap-4 rounded-2xl px-4 py-3.5" style={{ background: s.n === "01" ? s.c + "14" : "rgba(255,255,255,0.04)", border: s.n === "01" ? `1px solid ${s.c}32` : "1px solid rgba(255,255,255,0.08)" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-lg shrink-0" style={{ background: s.c + "32" }}><span className="text-xs font-extrabold" style={{ color: s.c }}>{s.n}</span></div>
                <div className="flex-1"><p className="text-white font-semibold text-sm">{s.title}</p><p className="text-white/40 text-xs mt-0.5">{s.sub}</p></div>
                <div className="w-6 h-6 flex items-center justify-center rounded-full shrink-0" style={{ background: s.c + "25" }}><i className={`${s.icon} text-xs`} style={{ color: s.c }} /></div>
              </div>
            ))}
          </div>
          <div className="bg-white/4 border border-white/8 rounded-2xl p-4">
            <p className="text-white font-semibold text-sm mb-2 flex items-center gap-2"><i className="ri-charging-pile-2-line text-[#06b6d4]" /> Charging Controllers — Matched to Your Panel Wiring</p>
            <div className="flex flex-wrap gap-2 mb-3">
              <span className="bg-[var(--color-cool)]/10 border border-[var(--color-cool)]/25 text-[var(--color-cool)] text-xs font-semibold px-3 py-1 rounded-full">Dual DC-DC / MPPT</span>
              <span className="bg-white/6 border border-white/12 text-white/60 text-xs font-semibold px-3 py-1 rounded-full">DC-DC Charger</span>
              <span className="bg-white/6 border border-white/12 text-white/60 text-xs font-semibold px-3 py-1 rounded-full">AC Charger</span>
              <span className="bg-white/6 border border-white/12 text-white/60 text-xs font-semibold px-3 py-1 rounded-full">MPPT Controller</span>
            </div>
            <p className="text-white/40 text-xs leading-relaxed">Once your panel wiring mode is confirmed, the app filters charge controllers by VOC, ISC, and VMP compatibility. Only controllers that can safely handle your exact array configuration are shown.</p>
          </div>
        </div>
        <div className="flex flex-col bg-gradient-to-br from-[#1a0e05] to-[#0f0f0f]">
          <div className="relative flex items-center justify-center flex-1 min-h-[300px] overflow-hidden p-6 md:p-8">
            <div className="absolute w-64 h-64 rounded-full bg-[var(--color-warning)]/10 blur-3xl left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute w-40 h-40 rounded-full bg-[var(--color-warning)]/8 blur-3xl right-6 bottom-10" />
            <div className="absolute z-10" style={{ transform: "translate(-90px, 12px) rotate(-10deg)", filter: "drop-shadow(0 20px 40px color-mix(in srgb, #000 75%, transparent))" }}>
              <div className="w-[130px] md:w-[150px]">
                <div className="bg-[#1c1c1e] rounded-[2rem] border border-white/8 overflow-hidden" style={{ boxShadow: "0 20px 50px color-mix(in srgb, #000 55%, transparent)" }}>
                  <div className="flex justify-center pt-2.5 pb-1"><div className="w-14 h-1 bg-white/12 rounded-full" /></div>
                  <img src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/719059add2a30a5c31d2e1c09e97a079.png" alt="Battery selection" className="w-full opacity-70" loading="lazy" />
                  <div className="flex justify-center py-2"><div className="w-16 h-1 bg-white/12 rounded-full" /></div>
                </div>
                <div className="flex justify-center mt-2"><span className="bg-[var(--color-warning)]/15 border border-[var(--color-warning)]/25 text-[var(--color-warning)] text-xs font-bold px-2.5 py-1 rounded-full">02 Batteries</span></div>
              </div>
            </div>
            <div className="relative z-30" style={{ transform: "translate(0px, -12px)", filter: "drop-shadow(0 36px 72px color-mix(in srgb, #000 90%, transparent))" }}>
              <div className="w-[155px] md:w-[175px]">
                <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/6b6d9eeb46598b97a57f900de67c4b6d.png" alt="Inverters pre-filtered to your AC demand" accent="#f97316" />
                <div className="flex justify-center mt-2"><span className="bg-[var(--color-warning)]/15 border border-[var(--color-warning)]/25 text-[var(--color-warning)] text-xs font-bold px-2.5 py-1 rounded-full">01 AC Supply</span></div>
              </div>
            </div>
            <div className="absolute z-10" style={{ transform: "translate(90px, 12px) rotate(10deg)", filter: "drop-shadow(0 20px 40px color-mix(in srgb, #000 75%, transparent))" }}>
              <div className="w-[130px] md:w-[150px]">
                <div className="bg-[#1c1c1e] rounded-[2rem] border border-white/8 overflow-hidden" style={{ boxShadow: "0 20px 50px color-mix(in srgb, #000 55%, transparent)" }}>
                  <div className="flex justify-center pt-2.5 pb-1"><div className="w-14 h-1 bg-white/12 rounded-full" /></div>
                  <img src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/d41de41a814195c0920bdf40234e3406.png" alt="Solar panel selection" className="w-full opacity-70" loading="lazy" />
                  <div className="flex justify-center py-2"><div className="w-16 h-1 bg-white/12 rounded-full" /></div>
                </div>
                <div className="flex justify-center mt-2"><span className="bg-[#a3e635]/15 border border-[#a3e635]/25 text-[#a3e635] text-xs font-bold px-2.5 py-1 rounded-full">03 Solar · S / P / S-P</span></div>
              </div>
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
      </div>
    </div>
  );
}

function Step8({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="flex flex-col bg-gradient-to-br from-[#0f130a] to-[#0f0f0f] order-2 lg:order-1">
          <div className="relative flex items-center justify-center flex-1 min-h-[280px] overflow-hidden p-6 md:p-8">
            <div className="absolute w-64 h-64 rounded-full bg-[var(--color-secondary)]/8 blur-3xl left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute w-40 h-40 rounded-full bg-[var(--color-warning)]/6 blur-3xl right-6 bottom-10" />
            <div className="absolute z-10" style={{ transform: "translate(-60px, 10px) rotate(-8deg)", filter: "drop-shadow(0 20px 40px color-mix(in srgb, #000 75%, transparent))" }}>
              <div className="w-[140px] md:w-[160px]">
                <div className="bg-[#1c1c1e] rounded-[2.2rem] border border-white/8 overflow-hidden" style={{ boxShadow: "0 20px 50px color-mix(in srgb, #000 55%, transparent)" }}>
                  <div className="flex justify-center pt-2.5 pb-1"><div className="w-14 h-1 bg-white/12 rounded-full" /></div>
                  <img src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/ece873d76f4f39b9511decc06b54ab9d.png" alt="Battery Bank to Inverter cable run" className="w-full opacity-70" loading="lazy" />
                  <div className="flex justify-center py-2.5"><div className="w-18 h-1 bg-white/10 rounded-full" /></div>
                </div>
              </div>
            </div>
            <div className="relative z-20" style={{ transform: "translate(55px, -10px) rotate(7deg)", filter: "drop-shadow(0 36px 72px color-mix(in srgb, #000 90%, transparent))" }}>
              <div className="w-[155px] md:w-[180px]">
                <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/98ec6f86dfc848d8c780f7dd30b76444.png" alt="Solar to MPPT cable run — 4 AWG" accent="var(--color-secondary)" />
                <div className="flex justify-center mt-2"><span className="bg-[var(--color-secondary)]/15 border border-[var(--color-secondary)]/25 text-[var(--color-secondary)] text-xs font-bold px-2.5 py-1 rounded-full">Solar → MPPT · 4 AWG</span></div>
              </div>
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
        <div className="p-8 md:p-12 flex flex-col justify-center order-1 lg:order-2">
          <div className="inline-flex items-center gap-2 bg-[var(--color-secondary)]/10 border border-[var(--color-secondary)]/30 text-[var(--color-secondary)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-plug-2-line" /> Cables &amp; Fuses
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Right-Sized Cable &amp; Fuse for <span style={{ color: "var(--color-secondary)" }}>Every Connection</span></h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">Once your products are selected, the app knows every current path in your system. Just tell it the cable length and whether it's bundled in conduit or running free in air — and it instantly recommends the correct cable gauge and fuse rating, then shows you the exact voltage drop for that run.</p>
          <div className="flex flex-col gap-4 mb-8">
            {[
              { icon: "ri-route-line", color: "var(--color-secondary)", title: "Auto-Populated from Your Product Selection", desc: "Every cable run — Solar Array → MPPT, Battery → Busbar, Inverter → Battery — is pre-loaded based on the products you chose. You just supply the lengths." },
              { icon: "ri-stack-line", color: "var(--color-warning)", title: "Bundled / Conduit or Free Air", desc: "Running cables through conduit or loom? A 30% current derating is automatically applied. Switch to Free Air and the derating lifts instantly." },
              { icon: "ri-pulse-line", color: "var(--color-success)", title: "Voltage Drop Per Run — Instantly", desc: "See the percentage voltage drop for every cable size option — 6 AWG vs 4 AWG vs 2 AWG — so you can choose the right balance of wire cost vs. efficiency." },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0" style={{ background: f.color + "20" }}><i className={`${f.icon} text-lg`} style={{ color: f.color }} /></div>
                <div><p className="text-white font-semibold text-sm mb-1">{f.title}</p><p className="text-white/45 text-sm leading-relaxed">{f.desc}</p></div>
              </div>
            ))}
          </div>
          <div className="bg-[var(--color-secondary)]/6 border border-[var(--color-secondary)]/18 rounded-2xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--color-secondary)]/15 shrink-0"><i className="ri-shield-check-line text-[var(--color-secondary)] text-lg" /></div>
            <div><p className="text-white font-semibold text-sm mb-0.5">Fuse Rating Auto-Calculated</p><p className="text-white/45 text-xs leading-relaxed">Each cable run gets the correct fuse based on the maximum current for that circuit — no guessing, no under- or over-fusing.</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step9({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="p-8 md:p-12 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/30 text-[var(--color-accent)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-file-text-line" /> System Summary Report
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Everything Selected — One <span style={{ color: "var(--color-accent)" }}>Clean Summary Sheet</span></h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">Once you're done, the app assembles every decision you've made into a single ready-to-use report — products with quantities, every cable run with its recommended gauge and fuse rating, voltage drop per connection, and location metadata. Hand it to your installer or hit Print / PDF and build it yourself.</p>
          <div className="flex flex-col gap-4 mb-8">
            {[
              { icon: "ri-list-ordered-2", color: "var(--color-accent)", title: "Full Product List with Quantities", desc: "Every selected product — inverter-charger, batteries, solar panels, charge controllers — listed with exact quantities auto-calculated for your system requirements." },
              { icon: "ri-table-2", color: "var(--color-secondary)", title: "Cable & Fuse Spec Table", desc: "Every connection listed with current rating, cable length, recommended cable size, correct fuse type, and percentage voltage drop — all in one scannable table." },
              { icon: "ri-printer-line", color: "var(--color-success)", title: "Print / PDF — One Tap", desc: "Export the full report as a PDF to share with your electrician, file it with your rig documentation, or take it to the hardware store." },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0" style={{ background: f.color + "20" }}><i className={`${f.icon} text-lg`} style={{ color: f.color }} /></div>
                <div><p className="text-white font-semibold text-sm mb-1">{f.title}</p><p className="text-white/45 text-sm leading-relaxed">{f.desc}</p></div>
              </div>
            ))}
          </div>
          <div className="bg-white/4 border border-white/8 rounded-2xl p-4 flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--color-warning)]/12 shrink-0"><i className="ri-error-warning-line text-[var(--color-warning)] text-sm" /></div>
            <p className="text-white/40 text-xs leading-relaxed">Cable &amp; fuse sizes are calculated minimums. Verify with a qualified electrician before installation.</p>
          </div>
        </div>
        <div className="flex flex-col bg-gradient-to-br from-[#091515] to-[#0f0f0f]">
          <div className="relative flex items-center justify-center flex-1 p-8 md:p-10 min-h-[280px]">
            <div className="absolute w-72 h-72 rounded-full bg-[var(--color-accent)]/8 blur-3xl left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute w-48 h-48 rounded-full bg-[var(--color-secondary)]/6 blur-3xl right-6 bottom-10" />
            <div className="relative z-10" style={{ filter: "drop-shadow(0 40px 80px color-mix(in srgb, #000 85%, transparent))" }}>
              <div className="w-[200px] md:w-[230px]">
                <PhoneFrame src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/e36e2a2ddabdb46cb5d7ae423accbf1c.png" alt="System Report — full product list and cable spec table with Print PDF export" accent="var(--color-accent)" />
                <div className="flex justify-center mt-3">
                  <span className="bg-[var(--color-accent)]/12 border border-[var(--color-accent)]/22 text-[var(--color-accent)] text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5">
                    <i className="ri-checkbox-circle-line text-xs" /> System Report · Print / PDF
                  </span>
                </div>
              </div>
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
      </div>
    </div>
  );
}

function Step10({ videoId, videoTitle }: StepVideoProps) {
  return (
    <div className="bg-[#111111] border border-white/8 rounded-3xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        <div className="p-8 md:p-12 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 text-[var(--color-success)] text-xs font-bold px-4 py-1.5 rounded-full mb-6 w-fit tracking-widest uppercase">
            <i className="ri-node-tree" /> Wiring Diagram
          </div>
          <h3 className="text-2xl md:text-3xl font-extrabold text-white leading-snug mb-4">Your System, Drawn. <span style={{ color: "var(--color-success)" }}>Ready to Build.</span></h3>
          <p className="text-white/50 text-base leading-relaxed mb-8">And if things weren't already impressive enough — the app generates a comprehensive wiring diagram of your complete system, tailored to every product you selected. Every connection, every cable run, every fuse location — exactly as it should be wired. Hand it to your electrician or clip it to your workbench and go.</p>
          <div className="flex flex-col gap-4 mb-8">
            {[
              { icon: "ri-flow-chart", color: "var(--color-success)", title: "100% Custom to Your Build", desc: "Not a generic template — a real diagram generated from your exact product selections, wiring modes, and cable runs. Every component labelled, every connection mapped." },
              { icon: "ri-zoom-in-line", color: "var(--color-accent)", title: "Pinch to Zoom · Drag to Pan", desc: "Explore every section of your wiring diagram in detail — zoom into individual connections, pan across the full system, and reference vs. generated side-by-side." },
              { icon: "ri-share-box-line", color: "var(--color-warning)", title: "Export & Share", desc: "Save the diagram to your device, share it with your installer, or include it with your summary report PDF. Everything needed to hand off or build with confidence." },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-4 bg-white/4 border border-white/8 rounded-2xl p-4">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl shrink-0" style={{ background: f.color + "20" }}><i className={`${f.icon} text-lg`} style={{ color: f.color }} /></div>
                <div><p className="text-white font-semibold text-sm mb-1">{f.title}</p><p className="text-white/45 text-sm leading-relaxed">{f.desc}</p></div>
              </div>
            ))}
          </div>
          <div className="bg-[var(--color-success)]/8 border border-[var(--color-success)]/20 rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[var(--color-success)]/15 shrink-0"><i className="ri-flag-2-line text-[var(--color-success)] text-base" /></div>
              <p className="text-white font-bold text-sm">You&apos;re Ready to Install</p>
            </div>
            <p className="text-white/45 text-sm leading-relaxed">From your first load entry to a print-ready wiring diagram — every calculation verified, every component sized, every cable and fuse correct. Go enjoy the freedom that off-grid power provides.</p>
          </div>
        </div>
        <div className="flex flex-col bg-gradient-to-br from-[#091409] via-[#0d150d] to-[#0f0f0f]">
          <div className="relative flex items-center justify-center flex-1 p-8 md:p-10 min-h-[300px] overflow-hidden">
            <div className="absolute w-80 h-80 rounded-full bg-[var(--color-success)]/10 blur-3xl left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute w-52 h-52 rounded-full bg-[var(--color-accent)]/7 blur-3xl right-4 top-12" />
            <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "linear-gradient(#4ade80 1px, transparent 1px), linear-gradient(90deg, #4ade80 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
            <div className="relative z-10" style={{ filter: "drop-shadow(0 48px 96px color-mix(in srgb, #000 90%, transparent))" }}>
              <div className="w-[210px] md:w-[240px]">
                <div className="bg-[#1c1c1e] rounded-[2.8rem] overflow-hidden" style={{ border: "1px solid rgba(74,222,128,0.25)", boxShadow: "0 48px 120px color-mix(in srgb, #000 80%, transparent), 0 0 0 1px rgba(74,222,128,0.18), 0 0 80px rgba(74,222,128,0.06)" }}>
                  <div className="flex justify-center pt-3.5 pb-1"><div className="w-22 h-1.5 bg-white/10 rounded-full" /></div>
                  <img src="https://static.readdy.ai/image/0955843f8d55ea74a4dc81cf9573a254/faaaaab3415d092460741edfcc820e5f.png" alt="Generated wiring diagram — complete off-grid solar system schematic" className="w-full" loading="lazy" />
                  <div className="flex justify-center py-3.5"><div className="w-24 h-1 bg-white/20 rounded-full" /></div>
                </div>
                <div className="flex justify-center mt-4">
                  <span className="bg-[var(--color-success)]/12 border border-[var(--color-success)]/25 text-[var(--color-success)] text-xs font-bold px-4 py-1.5 rounded-full flex items-center gap-2">
                    <i className="ri-check-double-line text-xs" /> Your System · Ready to Build
                  </span>
                </div>
              </div>
            </div>
          </div>
          <StepVideoEmbed videoId={videoId} videoTitle={videoTitle} />
        </div>
      </div>
    </div>
  );
}

const stepComponents: React.ComponentType<StepVideoProps>[] = [Step1, Step2, Step3, Step4, Step5, Step6, Step7, Step8, Step9, Step10];

export default function SlideShow() {
  const [active, setActive] = useState(0);

  // Precompute visible step range (active + neighbours) for future lazy rendering
  const _visibleRange = useMemo(() => {
    const range = new Set<number>();
    range.add(active);
    if (active > 0) range.add(active - 1);
    if (active < steps.length - 1) range.add(active + 1);
    return range;
  }, [active]);
  void _visibleRange; // used for deferred optimisation

  const ActiveStep = stepComponents[active];
  const activeColor = steps[active].color;

  return (
    <section id="platform-wizard" className="bg-[var(--color-surface-dark,#0d0d0d)] py-24 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <div className="inline-flex items-center gap-2 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 text-[var(--color-warning)] text-xs font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase">
            <i className="ri-route-line" />
            How It Works
          </div>
          <h2 className="text-3xl md:text-5xl font-extrabold text-white leading-tight mb-4">
            10 Steps to Your
            <br />
            <span className="text-[var(--color-warning)]">Perfect Off-Grid System</span>
          </h2>
          <p className="max-w-xl mx-auto text-white/50 text-base leading-relaxed">
            Follow the guided wizard from your first load entry to a print-ready wiring diagram — every step explained, every calculation shown.
          </p>
        </div>

        {/* Desktop: sidebar + content */}
        <div className="hidden lg:flex gap-8 items-start">
          <div className="w-[240px] shrink-0 flex flex-col gap-1 sticky top-8">
            {steps.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setActive(i)}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl text-left transition-all duration-200 cursor-pointer group w-full"
                style={i === active
                  ? { background: `color-mix(in srgb, ${s.color} 9%, transparent)`, border: `1px solid color-mix(in srgb, ${s.color} 27%, transparent)` }
                  : { background: "transparent", border: "1px solid transparent" }}
              >
                <span className="w-7 h-7 flex items-center justify-center rounded-full text-xs font-extrabold shrink-0 transition-all duration-200"
                  style={i === active
                    ? { background: `color-mix(in srgb, ${s.color} 19%, transparent)`, color: s.color }
                    : { background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.35)" }}>
                  {s.id}
                </span>
                <span className="text-sm font-semibold leading-tight transition-colors duration-200"
                  style={{ color: i === active ? s.color : "rgba(255,255,255,0.45)" }}>
                  {s.label}
                </span>
                {i === active && (
                  <i className="ri-arrow-right-s-line ml-auto text-sm shrink-0" style={{ color: s.color }} />
                )}
              </button>
            ))}
          </div>

          <div className="flex-1 min-w-0">
            <ActiveStep videoId={steps[active].videoId} videoTitle={steps[active].videoTitle} />
            <div className="flex items-center justify-between mt-6">
              <button
                onClick={() => setActive((p) => Math.max(0, p - 1))}
                disabled={active === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed bg-white/5 border border-white/10 text-white/60 hover:bg-white/10 hover:text-white whitespace-nowrap"
              >
                <i className="ri-arrow-left-line" /> Previous
              </button>
              <div className="flex gap-1.5">
                {steps.map((s, i) => (
                  <button key={i} onClick={() => setActive(i)} className="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                    style={{ width: i === active ? "20px" : "6px", background: i === active ? activeColor : "rgba(255,255,255,0.2)" }} />
                ))}
              </div>
              <button
                onClick={() => setActive((p) => Math.min(steps.length - 1, p + 1))}
                disabled={active === steps.length - 1}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap"
                style={{ background: `color-mix(in srgb, ${activeColor} 13%, transparent)`, border: `1px solid color-mix(in srgb, ${activeColor} 27%, transparent)`, color: activeColor }}
              >
                Next <i className="ri-arrow-right-line" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile */}
        <div className="lg:hidden">
          <ActiveStep videoId={steps[active].videoId} videoTitle={steps[active].videoTitle} />
          <div className="flex items-center justify-between mt-6">
            <button
              onClick={() => setActive((p) => Math.max(0, p - 1))}
              disabled={active === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed bg-white/5 border border-white/10 text-white/60 whitespace-nowrap"
            >
              <i className="ri-arrow-left-line" /> Prev
            </button>
            <span className="text-white/30 text-xs font-semibold">{active + 1} / {steps.length}</span>
            <button
              onClick={() => setActive((p) => Math.min(steps.length - 1, p + 1))}
              disabled={active === steps.length - 1}
              className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap"
              style={{ background: `color-mix(in srgb, ${activeColor} 13%, transparent)`, border: `1px solid color-mix(in srgb, ${activeColor} 27%, transparent)`, color: activeColor }}
            >
              Next <i className="ri-arrow-right-line" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
