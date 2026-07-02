import { useState } from "react";
import {
  type MarketplaceListing,
  CONDITION_LABELS,
  CONDITION_COLORS,
  CATEGORY_LABELS,
  CATEGORY_ICONS,
} from "@/mocks/marketplace";
import { useIsMobile } from "@/hooks/useMediaQuery";
import ReportListingModal from "@/pages/marketplace/components/ReportListingModal";
import InspectionChecklistModal from "@/pages/marketplace/components/InspectionChecklistModal";
import HandoverConfirmModal from "@/pages/marketplace/components/HandoverConfirmModal";
import TradeOfferModal from "@/pages/marketplace/components/TradeOfferModal";
import BuildJournalLinkModal from "@/pages/marketplace/components/BuildJournalLinkModal";

interface Props {
  listing: MarketplaceListing & { _distance?: number };
  buyerVoltage?: string;
  onClose: () => void;
  onExpressInterest: () => void;
  onMakeOffer: () => void;
  onAskQuestion: (q: string) => void;
}

export default function ListingDetailModal({
  listing,
  buyerVoltage,
  onClose,
  onExpressInterest,
  onMakeOffer,
  onAskQuestion,
}: Props) {
  const [activePhoto, setActivePhoto] = useState(0);
  const [questionText, setQuestionText] = useState("");
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [interestSent, setInterestSent] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showInspection, setShowInspection] = useState(false);
  const [showHandover, setShowHandover] = useState(false);
  const [showTradeOffer, setShowTradeOffer] = useState(false);
  const [showJournalLink, setShowJournalLink] = useState(false);
  const [journalLinked, setJournalLinked] = useState<string | null>(null);
  const isMobile = useIsMobile();

  const distance = listing._distance ?? 0;
  const isSameSuburb = distance < 5;
  const isCompatible = buyerVoltage && listing.voltage.includes(buyerVoltage.replace("V", ""));
  const mapEmbedUrl = `https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d50000!2d0!3d0!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2z${encodeURIComponent(listing.handover_suburb + ", " + listing.handover_state)}!5e0!3m2!1sen!2sau!4v1`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(listing.handover_suburb + ", " + listing.handover_state)}`;

  return (
    <>
      <div className="fixed inset-0 z-[200]" style={{ background: "color-mix(in srgb, #000 40%, transparent)" }} onClick={onClose}>
        {/* Side drawer on desktop, bottom sheet on mobile */}
        <div
          className={`fixed z-[201] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
            isMobile
              ? "bottom-0 left-0 right-0 max-h-[92vh] rounded-t-2xl"
              : "top-0 right-0 h-full w-full max-w-3xl"
          }`}
          style={{ background: "#fff", border: `1px solid #e0dbd0`, borderWidth: isMobile ? "1px 0 0 0" : "0 0 0 1px" }}
        >
          {isMobile && (
            <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
              <div className="w-10 h-1 rounded-full" style={{ background: "#e0dbd0" }} />
            </div>
          )}
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-learn-08)", color: "var(--color-learn)" }}>
                <i className={`${CATEGORY_ICONS[listing.category]} text-[8px]`} />
                {CATEGORY_LABELS[listing.category]}
              </span>
              {listing.from_verified_build && (
                <span className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                  <i className="ri-shield-check-line text-[8px]" />
                  Verified Build
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowReport(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer whitespace-nowrap"
                style={{ borderColor: "#fecaca", color: "#dc2626", background: "#fef2f2" }}
              >
                <i className="ri-flag-line text-[10px]" />
                Report
              </button>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ background: "#f0ece4", color: "#6b7c6e" }}
              >
                <i className="ri-close-line" />
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row">
            {/* Photos */}
            <div className="lg:w-[55%] flex-shrink-0">
              <div className="relative h-64 lg:h-80">
                <img src={listing.photos[activePhoto]} alt={listing.title} className="w-full h-full object-cover object-top" loading="lazy" />
                <div className="absolute bottom-3 right-3 px-2 py-1 rounded-lg text-[10px] font-bold bg-black/50 text-white">
                  {activePhoto + 1} / {listing.photos.length}
                </div>
              </div>
              {listing.photos.length > 1 && (
                <div className="flex gap-2 p-3 overflow-x-auto">
                  {listing.photos.map((photo, i) => (
                    <button key={i} onClick={() => setActivePhoto(i)} className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 cursor-pointer" style={{ borderColor: i === activePhoto ? "var(--color-learn)" : "transparent" }}>
                      <img src={photo} alt="" className="w-full h-full object-cover object-top" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Details */}
            <div className="flex-1 p-5 flex flex-col">
              <h2 className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>{listing.title}</h2>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl font-black" style={{ color: "var(--color-learn)" }}>${listing.price}</span>
                <span className="text-xs font-semibold" style={{ color: "#9aab9d" }}>{listing.currency}</span>
              </div>

              <div className="flex items-center gap-2 mb-3">
                <span className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border" style={{ borderColor: isSameSuburb ? "var(--color-success)" : "#e0dbd0", color: isSameSuburb ? "#16a34a" : "#6b7c6e", background: isSameSuburb ? "#f0fdf4" : "#fff" }}>
                  <i className="ri-map-pin-line text-[9px]" />
                  {isSameSuburb ? "Same suburb" : `${distance}km away`}
                </span>
                <span className="text-[10px]" style={{ color: "#9aab9d" }}>{listing.handover_suburb}, {listing.handover_state}</span>
              </div>

              {isCompatible !== undefined && (
                <div className="mb-3">
                  {isCompatible ? (
                    <span className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                      <i className="ri-check-double-line" />Compatible with your {buyerVoltage} system
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                      <i className="ri-alert-line" />Different voltage — check before buying
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 mb-3">
                <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-md" style={{ background: `${CONDITION_COLORS[listing.condition]}12`, color: CONDITION_COLORS[listing.condition] }}>
                  {CONDITION_LABELS[listing.condition]}
                </span>
                <span className="text-[9px] font-semibold px-2 py-1 rounded-md bg-stone-100 text-stone-600">{listing.origin_story}</span>
              </div>

              <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>{listing.description}</p>

              <div className="grid grid-cols-2 gap-2 mb-4">
                {listing.brand && <div className="px-3 py-2 rounded-lg" style={{ background: "#f8f6f1" }}><p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Brand</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{listing.brand}</p></div>}
                {listing.model && <div className="px-3 py-2 rounded-lg" style={{ background: "#f8f6f1" }}><p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Model</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{listing.model}</p></div>}
                {listing.voltage && <div className="px-3 py-2 rounded-lg" style={{ background: "#f8f6f1" }}><p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Voltage</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{listing.voltage}</p></div>}
                {listing.wattage && <div className="px-3 py-2 rounded-lg" style={{ background: "#f8f6f1" }}><p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Wattage</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{listing.wattage}W</p></div>}
                {listing.capacity_ah && <div className="px-3 py-2 rounded-lg" style={{ background: "#f8f6f1" }}><p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Capacity</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{listing.capacity_ah}Ah</p></div>}
                {listing.year_purchased && <div className="px-3 py-2 rounded-lg" style={{ background: "#f8f6f1" }}><p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "#a0b0a4" }}>Year</p><p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{listing.year_purchased}</p></div>}
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl mb-4" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
                <img src={listing.seller_avatar} alt={listing.seller_name} className="w-10 h-10 rounded-full object-cover" loading="lazy" />
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{listing.seller_name}</p>
                  <p className="text-[10px]" style={{ color: "#9aab9d" }}>{listing.seller_community_points} community points · {listing.seller_rig_count} verified rig{listing.seller_rig_count !== 1 ? "s" : ""}</p>
                </div>
                {listing.offer_count > 0 && (
                  <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-lg bg-stone-100 text-stone-600">
                    <i className="ri-heart-3-line text-[8px]" />{listing.offer_count} interested
                  </span>
                )}
              </div>

              <div className="flex items-start gap-2 p-3 rounded-xl mb-3 bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                <i className="ri-error-warning-line text-[var(--color-warning)] text-xs mt-0.5" />
                <p className="text-[10px] leading-relaxed text-[var(--color-warning)]">
                  <strong>Safety note:</strong> Inspect in person before purchase. Do not buy damaged or swollen batteries. All transactions are between users — we do not handle payments.
                </p>
              </div>

              {journalLinked && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] mb-3">
                  <i className="ri-book-open-line text-[var(--color-success)] text-xs" />
                  <p className="text-[10px] text-[var(--color-success)]"><strong>Provenance:</strong> From build journal — &ldquo;{journalLinked}&rdquo;</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col gap-2 mt-auto">
                {!interestSent ? (
                  <button
                    onClick={() => setShowInspection(true)}
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-learn)" }}
                  >
                    <i className="ri-heart-3-line" />Express Interest
                  </button>
                ) : (
                  <div className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                    <i className="ri-check-line" />Interest sent — seller will be notified
                  </div>
                )}
                <div className="flex gap-2">
                  <button onClick={() => setShowTradeOffer(true)} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "var(--color-ink)", background: "#fff" }}>
                    <i className="ri-exchange-line" />Make an Offer
                  </button>
                  <button onClick={() => setShowQuestionForm(!showQuestionForm)} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "var(--color-ink)", background: "#fff" }}>
                    <i className="ri-question-answer-line" />Ask a Question
                  </button>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowHandover(true)} className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-[10px] font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "var(--color-ink)", background: "#fff" }}>
                    <i className="ri-check-double-line" />Confirm Handover
                  </button>
                  <button onClick={() => setShowJournalLink(true)} className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-[10px] font-bold border cursor-pointer whitespace-nowrap" style={{ borderColor: "#e0dbd0", color: "var(--color-ink)", background: "#fff" }}>
                    <i className="ri-book-open-line" />Link Journal
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Question form */}
          {showQuestionForm && (
            <div className="px-5 pb-5 pt-2 border-t" style={{ borderColor: "#f0ece4" }}>
              <p className="text-xs font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Your question will be public — other buyers can see the answer</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="e.g. Does this include the VE.Direct cable?"
                  className="flex-1 px-3 py-2.5 rounded-xl text-xs border outline-none"
                  style={{ borderColor: "#e0dbd0", background: "#fff", color: "var(--color-ink)" }}
                  maxLength={200}
                />
                <button
                  onClick={() => { if (questionText.trim()) { onAskQuestion(questionText.trim()); setQuestionText(""); setShowQuestionForm(false); } }}
                  disabled={!questionText.trim()}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                  style={{ background: "var(--color-learn)" }}
                >
                  Post
                </button>
              </div>
            </div>
          )}

          {/* Q&A */}
          {listing.questions.length > 0 && (
            <div className="px-5 pb-5 pt-2 border-t" style={{ borderColor: "#f0ece4" }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#a0b0a4" }}>Questions & Answers</p>
              <div className="flex flex-col gap-3">
                {listing.questions.map((q) => (
                  <div key={q.id} className="flex flex-col gap-1.5">
                    <div className="flex items-start gap-2">
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--color-learn-12)" }}>
                        <i className="ri-question-mark text-[8px]" style={{ color: "var(--color-learn)" }} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{q.question}</p>
                        <p className="text-[9px]" style={{ color: "#9aab9d" }}>Asked by {q.asker_name}</p>
                      </div>
                    </div>
                    {q.answer && (
                      <div className="flex items-start gap-2 ml-7">
                        <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#f0ece4" }}>
                          <i className="ri-reply-line text-[8px]" style={{ color: "#6b7c6e" }} />
                        </div>
                        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{q.answer}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Map */}
          <div className="border-t" style={{ borderColor: "#f0ece4" }}>
            <div className="flex items-center justify-between px-5 py-3">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>Handover Location</p>
              <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                <i className="ri-direction-line" />Get Directions
              </a>
            </div>
            <div className="h-48 w-full">
              <iframe src={mapEmbedUrl} width="100%" height="100%" style={{ border: 0 }} allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" title={`Map showing ${listing.handover_suburb}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Sub-modals */}
      {showReport && (
        <ReportListingModal listingTitle={listing.title} onClose={() => setShowReport(false)} onSubmit={() => setShowReport(false)} />
      )}
      {showInspection && (
        <InspectionChecklistModal
          category={listing.category}
          listingTitle={listing.title}
          onClose={() => setShowInspection(false)}
          onProceed={() => { setShowInspection(false); onExpressInterest(); setInterestSent(true); }}
        />
      )}
      {showHandover && (
        <HandoverConfirmModal
          listingTitle={listing.title}
          role="buyer"
          otherPartyName={listing.seller_name}
          onClose={() => setShowHandover(false)}
          onConfirm={() => setShowHandover(false)}
        />
      )}
      {showTradeOffer && (
        <TradeOfferModal listing={listing} onClose={() => setShowTradeOffer(false)} onSubmit={() => { onMakeOffer(); setShowTradeOffer(false); }} />
      )}
      {showJournalLink && (
        <BuildJournalLinkModal
          listingTitle={listing.title}
          onClose={() => setShowJournalLink(false)}
          onLink={(_, title) => { setJournalLinked(title); setShowJournalLink(false); }}
        />
      )}
    </>
  );
}
