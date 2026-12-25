"use client";

import { useEffect, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/fields";
import { FormError } from "@/components/ui/form-error";
import { Icon } from "@/components/ui/icon";
import { useSave } from "@/components/ui/use-save";
import { findBarcode, type BarcodeResult } from "./actions";
import { parseBarcode } from "./barcode";

type Camera = "starting" | "on" | "denied" | "missing" | "failed";
const messages: Record<Exclude<Camera, "starting" | "on">, string> = {
  denied: "The camera is not allowed. Turn it on for this site in your browser settings, or type the number.",
  missing: "No camera found. Type the number under the bars.",
  failed: "The camera did not start. Try again, or type the number.",
};
function reason(error: unknown): Camera {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  return name === "NotFoundError" || name === "OverconstrainedError" ? "missing" : "failed";
}

/** Live camera picture that reports the first valid barcode it reads. */
function Scanner({ onCode }: { onCode: (code: string, shortUs: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const report = useRef(onCode);
  useEffect(() => { report.current = onCode; });
  const [camera, setCamera] = useState<Camera>("starting");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stopped = false;
    let controls: IScannerControls | undefined;
    let stream: MediaStream | undefined;
    const stop = () => { stopped = true; controls?.stop(); stream?.getTracks().forEach((t) => t.stop()); };
    (async () => {
      try {
        // Browsers only offer the camera on a secure address.
        if (!navigator.mediaDevices?.getUserMedia) return setCamera("missing");
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } });
        const [{ BrowserMultiFormatOneDReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
        if (stopped) return stop();
        const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]]]);
        const reader = new BrowserMultiFormatOneDReader(hints, { delayBetweenScanAttempts: 150 });
        controls = await reader.decodeFromStream(stream, video.current!, (result) => {
          if (stopped || !result) return;
          const shortUs = result.getBarcodeFormat() === BarcodeFormat.UPC_E;
          if (!parseBarcode(result.getText(), { shortUs })) return;
          stop();
          report.current(result.getText(), shortUs);
        });
        if (stopped) return stop();
        setCamera("on");
      } catch (error) {
        stop();
        setCamera(reason(error));
      }
    })();
    return stop;
  }, [attempt]);

  if (camera !== "starting" && camera !== "on") return (
    <div className="flex flex-col gap-3 rounded-field bg-input p-4">
      <p role="status" className="flex items-start gap-2"><Icon name="camera" className="text-muted" />{messages[camera]}</p>
      <Button className="!bg-card" onClick={() => { setCamera("starting"); setAttempt((a) => a + 1); }}>Try the camera again</Button>
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-field bg-input">
        <video ref={video} muted playsInline aria-label="Camera picture" className="aspect-[4/3] w-full object-cover" />
        <div aria-hidden="true" className="absolute inset-x-8 inset-y-1/4 rounded-field border-2 border-text shadow-[0_0_0_999px_rgb(0_0_0/0.45)]" />
      </div>
      <p role="status" className="text-small text-muted">{camera === "on" ? "Hold the barcode inside the frame." : "Starting the camera"}</p>
    </div>
  );
}

export function BarcodeStep({ onFound, onCreate }: {
  onFound: (result: Exclude<BarcodeResult, { status: "not_found" | "unavailable" }>) => void; onCreate: () => void;
}) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string>();
  const [miss, setMiss] = useState<{ code: string; why: "not_found" | "unavailable" } | null>(null);
  const [scan, setScan] = useState(0);
  const { save, saving, error } = useSave();

  function look(code: string, shortUs = false) {
    setMiss(null);
    setText(code);
    if (!parseBarcode(code, { shortUs })) return setProblem("That number does not look right. Check the digits under the bars.");
    setProblem(undefined);
    save(() => findBarcode(code, shortUs), (result) => {
      if (result.status === "own" || result.status === "found") onFound(result);
      else setMiss({ code, why: result.status });
    });
  }

  const stuck = miss !== null || error !== null;
  return (
    <div className="flex flex-col gap-3.5">
      {/* After a scan the camera stays off until asked, so the same code is not looked up over and over. */}
      {!stuck && !saving && <Scanner key={scan} onCode={look} />}
      {saving && <p role="status" className="rounded-field bg-input p-4">Looking up {text}</p>}
      <FormError>{error}</FormError>
      {miss && <FormError>{miss.why === "not_found" ? `No product found for ${miss.code}. You can add the food yourself.` : "Open Food Facts did not answer. Try again, or add the food yourself."}</FormError>}
      {stuck && <Button onClick={() => { setMiss(null); setText(""); setScan((s) => s + 1); save(async () => ({ ok: true, data: null })); }}>Scan again</Button>}
      <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); look(text); }}>
        <TextInput label="Barcode number" inputMode="numeric" autoComplete="off" maxLength={20} placeholder="Digits under the bars" value={text} error={problem}
          onChange={(e) => { setText(e.target.value); setProblem(undefined); }} />
        <Button type="submit" variant="primary" disabled={saving}>Look it up</Button>
      </form>
      {stuck && <Button onClick={onCreate}><Icon name="plus" size={18} />Create a food</Button>}
    </div>
  );
}
