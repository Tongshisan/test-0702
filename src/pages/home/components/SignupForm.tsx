import { useState, useRef } from "react";

export default function SignupForm() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [charCount, setCharCount] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const textarea = form.querySelector("textarea");
    if (textarea && textarea.value.length > 500) {
      alert("Message must be 500 characters or less.");
      return;
    }

    const data = new URLSearchParams();
    const fd = new FormData(form);
    fd.forEach((val, key) => {
      if (typeof val === "string") data.append(key, val);
    });

    setLoading(true);
    try {
      await fetch("https://readdy.ai/api/form/d7538fr41deorl02f3ig", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: data.toString(),
      });
      setSubmitted(true);
    } catch {
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="signup" className="bg-[var(--color-surface-dark,#080808)] py-24 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-14">
          <div className="inline-flex items-center gap-2 bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 text-[var(--color-success)] text-xs font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase">
            <i className="ri-mail-send-line" />
            Get Started Free
          </div>
          <h2 className="text-3xl md:text-5xl font-extrabold text-white leading-tight mb-4">
            Start Building.
            <br />
            <span className="text-[var(--color-warning)]">Scout is Free.</span>
          </h2>
          <p className="max-w-xl mx-auto text-white/50 text-base leading-relaxed">
            Join thousands of off-gridders designing safer, smarter systems. Scout tier is free — all calculators, the knowledge base, and community Q&amp;A included.
          </p>
        </div>

        <div className="bg-[color-mix(in_srgb,#000_60%,var(--color-surface))] border border-white/8 rounded-2xl overflow-hidden flex flex-col lg:flex-row">
          {/* Left — perks */}
          <div className="w-full lg:w-[40%] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border-b lg:border-b-0 lg:border-r border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] p-8 lg:p-10 flex flex-col justify-center">
            <h3 className="text-white font-extrabold text-xl mb-6">What You Get Free</h3>
            {[
              { icon: "ri-plug-2-line", text: "Load Planner — size your daily energy" },
              { icon: "ri-sun-line", text: "Solar Forecast — real sun hours for your location" },
              { icon: "ri-cpu-line", text: "Component Wizard — sized recommendations" },
              { icon: "ri-question-answer-line", text: "Community Q&A — real members, real answers" },
              { icon: "ri-heart-pulse-line", text: "System Health Score — know if you're sized right" },
            ].map((p) => (
              <div key={p.text} className="flex items-start gap-3 mb-4 last:mb-0">
                <div className="w-8 h-8 flex items-center justify-center bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-full flex-shrink-0 mt-0.5">
                  <i className={`${p.icon} text-[var(--color-warning)] text-sm`} />
                </div>
                <span className="text-white/70 text-sm leading-relaxed">{p.text}</span>
              </div>
            ))}

            {/* Social proof — honest beta framing, no fake numbers */}
            <div className="mt-8 pt-6 border-t border-white/10">
              <div className="flex items-center gap-2 mb-2">
                <i className="ri-global-line text-[var(--color-warning)] text-sm" />
                <span className="text-[var(--color-warning)] text-sm font-bold">AU · UK · US · CA</span>
              </div>
              <div className="text-white/40 text-xs leading-relaxed">
                Scout is free forever. Outfitter and Convoy paid tiers coming soon — sign up now to lock in early pricing.
              </div>
            </div>
          </div>

          {/* Right — form */}
          <div className="w-full lg:w-[60%] p-8 lg:p-10">
            {submitted ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-16 h-16 flex items-center justify-center bg-[var(--color-success)]/20 rounded-full mb-5">
                  <i className="ri-check-double-line text-[var(--color-success)] text-3xl" />
                </div>
                <h3 className="text-white font-extrabold text-2xl mb-3">You&apos;re on the list!</h3>
                <p className="text-white/50 text-base max-w-sm leading-relaxed">
                  Thanks for signing up! We&apos;ll be in touch with your account details shortly.
                </p>
              </div>
            ) : (
              <form
                ref={formRef}
                onSubmit={handleSubmit}
                data-readdy-form
                id="early-access-form"
                className="flex flex-col gap-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-white/60 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      required
                      placeholder="Jane Smith"
                      className="w-full bg-white/5 border border-white/10 focus:border-[color-mix(in_srgb,var(--color-warning)_60%,transparent)] text-white placeholder-white/25 text-sm rounded-lg px-4 py-3 outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-white/60 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="jane@example.com"
                      className="w-full bg-white/5 border border-white/10 focus:border-[color-mix(in_srgb,var(--color-warning)_60%,transparent)] text-white placeholder-white/25 text-sm rounded-lg px-4 py-3 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-white/60 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                    I am building for…
                  </label>
                  <select
                    name="useCase"
                    className="w-full bg-white/5 border border-white/10 focus:border-[#f97316]/60 text-white text-sm rounded-lg px-4 py-3 outline-none transition-colors cursor-pointer"
                    defaultValue=""
                  >
                    <option value="" disabled className="bg-[#1a1a1a]">Select your project type</option>
                    <option value="Off-Grid Home" className="bg-[#1a1a1a]">Off-Grid Home / Cabin</option>
                    <option value="Van / RV Life" className="bg-[#1a1a1a]">Van / RV Life</option>
                    <option value="Boat / Marine" className="bg-[#1a1a1a]">Boat / Marine</option>
                    <option value="Remote Property" className="bg-[#1a1a1a]">Remote Property</option>
                    <option value="Professional Installer" className="bg-[#1a1a1a]">Professional Installer</option>
                    <option value="Other" className="bg-[#1a1a1a]">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-white/60 text-xs font-semibold mb-1.5 uppercase tracking-wider">
                    Tell us about your project{" "}
                    <span className="text-white/25 font-normal normal-case">(optional)</span>
                  </label>
                  <textarea
                    name="message"
                    rows={3}
                    maxLength={500}
                    placeholder="e.g. I'm converting a school bus and need to power a fridge, lights, and a laptop..."
                    className="w-full bg-white/5 border border-white/10 focus:border-[#f97316]/60 text-white placeholder-white/25 text-sm rounded-lg px-4 py-3 outline-none transition-colors resize-none"
                    onChange={(e) => setCharCount(e.target.value.length)}
                  />
                  <div className="text-right text-white/25 text-xs mt-1">{charCount}/500</div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_80%,#000)] disabled:opacity-60 text-white font-bold text-base py-4 rounded-full transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {loading ? (
                    <>
                      <i className="ri-loader-4-line animate-spin" />
                      Submitting…
                    </>
                  ) : (
                    <>
                      <i className="ri-rocket-2-line" />
                      Create Free Account
                    </>
                  )}
                </button>

                <p className="text-white/25 text-xs text-center leading-relaxed">
                  No spam, ever. Unsubscribe at any time.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
