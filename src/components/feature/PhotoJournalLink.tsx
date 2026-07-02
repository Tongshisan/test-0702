import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface PhotoJournalLinkProps {
  systemId?: string;
  onJournalCreated?: () => void;
}

export default function PhotoJournalLink({ systemId, onJournalCreated }: PhotoJournalLinkProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [journalNote, setJournalNote] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast("Photo must be under 10MB", "error");
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setShowModal(true);
  };

  const handleUpload = async () => {
    if (!user || !selectedFile) return;
    setUploading(true);

    try {
      // Upload photo to storage
      const ext = selectedFile.name.split(".").pop() ?? "jpg";
      const path = `build_photos/${user.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("build_photos")
        .upload(path, selectedFile, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from("build_photos").getPublicUrl(path);
      const photoUrl = urlData.publicUrl;

      // Create journal entry with photo
      const { error: journalError } = await supabase.from("build_journal_entries").insert({
        user_id: user.id,
        system_id: systemId ?? "default",
        title: journalNote.trim() || "Photo upload",
        body: journalNote.trim() || `Photo uploaded on ${new Date().toLocaleDateString()}`,
        photo_urls: [photoUrl],
        entry_type: "photo",
        entry_date: new Date().toISOString().split("T")[0],
      });

      if (journalError) throw journalError;

      showToast("Photo added to journal", "success");
      setShowModal(false);
      setSelectedFile(null);
      setPreviewUrl(null);
      setJournalNote("");
      onJournalCreated?.();
    } catch {
      showToast("Failed to upload photo", "error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
        style={{ background: "rgba(249,115,22,0.1)", color: "#f97316", border: "1px solid rgba(249,115,22,0.2)" }}>
        <i className="ri-camera-line text-sm" />
        Upload Photo
        <input type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
      </label>

      {showModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="w-full max-w-md rounded-2xl overflow-hidden" style={{ background: "#fff" }}>
            <div className="px-5 py-4 border-b" style={{ borderColor: "#f0ece4" }}>
              <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Add to Journal</p>
              <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>This photo will be saved to your rig journal</p>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {previewUrl && (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#e8e3da" }}>
                  <img src={previewUrl} alt="Preview" className="w-full h-48 object-cover" loading="lazy" />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold mb-1.5" style={{ color: "#6b7c6e" }}>Journal note (optional)</label>
                <textarea
                  value={journalNote}
                  onChange={(e) => setJournalNote(e.target.value)}
                  placeholder="What are you documenting? e.g. 'Panel install day 1'"
                  rows={3}
                  maxLength={500}
                  className="w-full px-3 py-2.5 rounded-xl text-sm border focus:outline-none resize-none"
                  style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => { setShowModal(false); setSelectedFile(null); setPreviewUrl(null); setJournalNote(""); }}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                  style={{ background: "#f0ece4", color: "#6b7c6e" }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-40"
                  style={{ background: "#f97316" }}
                >
                  {uploading ? "Uploading..." : "Save to Journal"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}