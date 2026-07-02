import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import OfflinePacksTab from "@/pages/settings/components/OfflinePacksTab";

export default function OfflinePacksPage() {
  return (
    <PageShell seoTitle="Offline Packs — Download Campsite Data for Offline Use" seoDescription="Download campsite solar data for offline use." seoKeywords="offline camping, offline solar data, van life offline" canonical="/offline-packs">
      <div>
        {/* Hero */}
        <div className="relative overflow-hidden" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
          <div className="max-w-4xl mx-auto px-6 py-12">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full" style={{ background: "rgba(249,115,22,0.15)", color: "#f97316", border: "1px solid rgba(249,115,22,0.25)" }}>
                Offline Mode
              </span>
            </div>
            <h1 className="text-3xl font-black text-white mb-3">Offline Packs</h1>
            <p className="text-sm text-white/60 max-w-xl leading-relaxed">
              Download campsite data for your region and use the app without internet. Solar scores, PSH data, and campsite details all work offline.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-6 py-8">
          <OfflinePacksTab />
        </div>
      </div>
    </PageShell>
  );
}