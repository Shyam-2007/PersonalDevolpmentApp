"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { useNotice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { useSave } from "@/components/ui/use-save";
import type { ActionResult } from "@/lib/db/result";
import { deletePhoto, photoLink, savePhoto } from "./actions";
import type { PhotoView } from "./data";
import { shrinkPhoto } from "@/lib/physique/shrink";

const angles = [["front", "Front"], ["side", "Side"], ["back", "Back"]] as const;
type Angle = (typeof angles)[number][0];

/** Front, side and back. checkInId is empty while today's check-in has not started, and the first photo starts it. */
export function Photos({ checkInId, photos }: { checkInId: string | null; photos: PhotoView[] }) {
  const router = useRouter();
  const notify = useNotice();
  const { save, saving, error } = useSave();
  const input = useRef<HTMLInputElement>(null);
  const [angle, setAngle] = useState<Angle>("front");
  const [view, setView] = useState<{ photo: PhotoView; url: string | null } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const retried = useRef(false);

  const choose = (next: Angle) => {
    setAngle(next);
    input.current!.click();
  };
  async function send(file: File): Promise<ActionResult> {
    const small = await shrinkPhoto(file).catch(() => null);
    if (!small) return { ok: false, error: "That file could not be read as a picture. Try a JPEG or PNG photo." };
    const form = new FormData();
    form.set("angle", angle);
    form.set("photo", new File([small], "photo.jpg", { type: "image/jpeg" }));
    if (checkInId) form.set("checkInId", checkInId);
    return savePhoto(form);
  }
  const open = (photo: PhotoView) => {
    setDeleting(false);
    setView({ photo, url: null });
    save(() => photoLink(photo.id), (url) => setView({ photo, url }));
  };
  const name = (a: Angle) => angles.find(([key]) => key === a)![1];

  // Everything behind an open sheet is switched off by the browser, so the file picker moves into the sheet with it.
  const picker = (
    <input ref={input} type="file" accept="image/*" hidden aria-label="Choose a photo"
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) save(() => send(file), () => { setView(null); notify({ text: `${name(angle)} photo saved` }); });
      }} />
  );

  return (
    <section aria-label="Photos" className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2">
        {angles.map(([key, title]) => {
          const photo = photos.find((p) => p.angle === key);
          const busy = saving && angle === key && !view;
          return photo ? (
            <button key={key} type="button" aria-label={`Open ${key} photo`} onClick={() => open(photo)} className="relative h-[104px] overflow-hidden rounded-button bg-input">
              {/* A private link that ends after 60 seconds cannot go through Next's image cache. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" className="size-full object-cover"
                onError={() => { if (!retried.current) { retried.current = true; router.refresh(); } }} />
              <span className="absolute inset-x-0 bottom-0 bg-bg/80 py-0.5 text-small">{busy ? "Saving" : title}</span>
            </button>
          ) : (
            <button key={key} type="button" aria-label={`Add ${key} photo`} disabled={saving} onClick={() => choose(key)}
              className="h-[104px] rounded-button bg-input text-muted">{busy ? "Saving" : title}</button>
          );
        })}
      </div>
      {!view && picker}
      <p className="text-small text-muted">Private to you, and never sent to an AI. Location details are removed before a photo is saved.</p>
      {!view && <FormError>{error}</FormError>}
      <Sheet open={view !== null} onClose={() => setView(null)} title={view ? `${name(view.photo.angle)} photo` : ""} guard={false}>
        {view && picker}
        <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-field bg-input">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {view?.url ? <img src={view.url} alt={`${name(view.photo.angle)} photo`} className="max-h-[55dvh] object-contain" /> : <p className="text-muted">Opening</p>}
        </div>
        <FormError>{error}</FormError>
        {view && (deleting ? (
          <>
            <p className="font-semibold">Delete this photo for good?</p>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => setDeleting(false)}>Keep it</Button>
              <Button variant="primary" className="flex-1" disabled={saving}
                onClick={() => save(() => deletePhoto(view.photo.id), () => { setView(null); notify({ text: "Photo deleted" }); })}>Delete photo</Button>
            </div>
          </>
        ) : (
          <div className="flex gap-2">
            <Button className="flex-1" disabled={saving} onClick={() => setDeleting(true)}>Delete</Button>
            <Button variant="primary" className="flex-1" disabled={saving} onClick={() => choose(view.photo.angle)}>{saving && view.url ? "Saving" : "Replace"}</Button>
          </div>
        ))}
      </Sheet>
    </section>
  );
}
