"use client";

import useSWRInfinite from "swr/infinite";
import { useRef, useState } from "react";
import type { Photo } from "@/lib/client/types";
import { useApp } from "@/components/AppProvider";
import { Avatar } from "@/components/Members";
import { BottomSheet } from "@/components/BottomSheet";
import { IHeart, ITrash, IUpload } from "@/components/Icons";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import { resizeImage } from "@/lib/client/pwa";
import { dayKey, fromDayKey } from "@/lib/dates";

type Page = { photos: Photo[]; nextCursor: string | null };

export default function PhotosPage() {
  const { toast } = useApp();
  const { data, size, setSize, isLoading } = useSWRInfinite<Page>((i, prev: Page | null) => (i === 0 ? "/api/photos" : prev?.nextCursor ? `/api/photos?cursor=${prev.nextCursor}` : null));
  const photos = data?.flatMap((p) => p.photos) ?? [];
  const hasMore = Boolean(data?.[data.length - 1]?.nextCursor);
  const [onlyMilestones, setOnlyMilestones] = useState(false);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [draft, setDraft] = useState<{ file: File; url: string } | null>(null);
  const [meta, setMeta] = useState({ caption: "", takenOn: dayKey(new Date()), isMilestone: false });
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const shown = onlyMilestones ? photos.filter((p) => p.isMilestone) : photos;
  const cols = [shown.filter((_, i) => i % 2 === 0), shown.filter((_, i) => i % 2 === 1)];

  async function upload() {
    if (!draft) return;
    setUploading(true);
    try {
      const { blob, width, height } = await resizeImage(draft.file);
      const fd = new FormData();
      fd.append("file", blob, "photo.jpg");
      fd.append("caption", meta.caption);
      fd.append("takenOn", meta.takenOn);
      fd.append("isMilestone", String(meta.isMilestone));
      fd.append("width", String(width));
      fd.append("height", String(height));
      await api("/api/photos", { method: "POST", body: fd });
      toast("Memory saved 📸");
      URL.revokeObjectURL(draft.url);
      setDraft(null);
      refresh("/api/photos");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="px-3 pt-3">
      <div className="mb-3 flex items-center gap-2">
        <div className="grid flex-1 grid-cols-2 rounded-full bg-white p-1 shadow-[var(--shadow-card)]">
          {[false, true].map((m) => (
            <button key={String(m)} onClick={() => setOnlyMilestones(m)} className={`h-9 rounded-full text-sm font-semibold ${onlyMilestones === m ? "bg-ink text-white" : "text-ink-soft"}`}>
              {m ? "💕 Milestones" : "All memories"}
            </button>
          ))}
        </div>
        <button onClick={() => input.current?.click()} className="btn-primary h-11 px-4">
          <IUpload className="h-5 w-5" /> Add
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setMeta({ caption: "", takenOn: dayKey(new Date(file.lastModified || Date.now())), isMilestone: false });
            setDraft({ file, url: URL.createObjectURL(file) });
          }}
        />
      </div>

      {isLoading && !photos.length && <div className="h-80 animate-pulse rounded-2xl bg-white/70" />}
      {!isLoading && !shown.length && (
        <div className="py-16 text-center text-ink-soft">
          <p className="text-5xl">📷</p>
          <p className="mt-3 font-medium">No memories yet — add your first date-night pic!</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        {cols.map((col, ci) => (
          <div key={ci} className="space-y-2.5">
            {col.map((p) => (
              <button key={p.id} onClick={() => setViewing(p)} className="relative block w-full overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${p.id}/file`} alt={p.caption ?? "Memory"} loading="lazy" className="block w-full" style={{ aspectRatio: p.width && p.height ? `${p.width}/${p.height}` : undefined, objectFit: "cover" }} />
                {p.isMilestone && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-accent">💕 Milestone</span>}
                {p.caption && <p className="truncate px-2.5 py-2 text-left text-xs font-medium">{p.caption}</p>}
              </button>
            ))}
          </div>
        ))}
      </div>
      {hasMore && (
        <button onClick={() => setSize(size + 1)} className="btn-ghost mt-4 w-full">Load more</button>
      )}

      {/* Upload sheet */}
      <BottomSheet
        open={Boolean(draft)}
        onClose={() => setDraft(null)}
        title="New memory"
        footer={<button onClick={upload} disabled={uploading} className="btn-primary w-full">{uploading ? "Saving…" : "Save to our album"}</button>}
      >
        {draft && (
          <div className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={draft.url} alt="" className="max-h-72 w-full rounded-2xl object-cover" />
            <input className="field" placeholder="Add a caption" value={meta.caption} onChange={(e) => setMeta({ ...meta, caption: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="label">Date</span>
                <input type="date" className="field" value={meta.takenOn} onChange={(e) => setMeta({ ...meta, takenOn: e.target.value })} />
              </label>
              <button type="button" onClick={() => setMeta({ ...meta, isMilestone: !meta.isMilestone })} className={`mt-6 flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold ${meta.isMilestone ? "bg-[#f8dcd9] text-accent ring-2 ring-accent/40" : "bg-canvas text-ink-soft"}`}>
                <IHeart className="h-5 w-5" /> Milestone
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Viewer */}
      <BottomSheet open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing?.caption || "Memory"}>
        {viewing && (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${viewing.id}/file`} alt={viewing.caption ?? ""} className="w-full rounded-2xl" />
            <div className="flex items-center gap-2 text-sm text-ink-soft">
              <Avatar id={viewing.uploaderId} size={22} />
              {viewing.takenOn && fromDayKey(viewing.takenOn).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" })}
              <span className="flex-1" />
              <button
                onClick={async () => {
                  await api(`/api/photos/${viewing.id}`, { method: "PATCH", json: { isMilestone: !viewing.isMilestone } });
                  setViewing({ ...viewing, isMilestone: !viewing.isMilestone });
                  refresh("/api/photos");
                }}
                className={`grid h-10 w-10 place-items-center rounded-full ${viewing.isMilestone ? "bg-[#f8dcd9] text-accent" : "bg-canvas"}`}
                aria-label="Toggle milestone"
              >
                <IHeart className="h-5 w-5" />
              </button>
              <button
                onClick={async () => {
                  if (!confirm("Delete this photo for both of you?")) return;
                  await api(`/api/photos/${viewing.id}`, { method: "DELETE" });
                  setViewing(null);
                  refresh("/api/photos");
                }}
                className="grid h-10 w-10 place-items-center rounded-full bg-canvas text-rose-600"
                aria-label="Delete photo"
              >
                <ITrash className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
