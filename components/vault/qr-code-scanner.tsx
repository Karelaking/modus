"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { CameraIcon, PhotoImageIcon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

function getBarcodeDetectorCtor(): BarcodeDetectorConstructor | null {
  if (typeof window === "undefined") return null;
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
    .BarcodeDetector;
  return typeof ctor === "function" ? ctor : null;
}

async function createQrDetector(): Promise<BarcodeDetectorLike | null> {
  const Ctor = getBarcodeDetectorCtor();
  if (!Ctor) return null;
  try {
    if (typeof Ctor.getSupportedFormats === "function") {
      const formats = await Ctor.getSupportedFormats();
      if (!formats.includes("qr_code")) return null;
    }
    return new Ctor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

export interface QrCodeScannerProps {
  label: string;
  expectedPrefix?: string;
  onDetected: (value: string) => void;
  onCancel: () => void;
}

export function QrCodeScanner({
  label,
  expectedPrefix = "MBP1:",
  onDetected,
  onCancel,
}: QrCodeScannerProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const detectorRef = React.useRef<BarcodeDetectorLike | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const scanTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const stoppedRef = React.useRef(false);
  const onDetectedRef = React.useRef(onDetected);

  const [status, setStatus] = React.useState<"starting" | "scanning" | "unsupported" | "error">(
    "starting",
  );
  const [message, setMessage] = React.useState<string | null>(null);
  const [hint, setHint] = React.useState<string | null>(null);

  React.useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  const stopMedia = React.useCallback(() => {
    stoppedRef.current = true;
    if (scanTimerRef.current !== null) {
      clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    const video = videoRef.current;
    if (video) {
      video.srcObject = null;
    }
  }, []);

  React.useEffect(() => {
    stoppedRef.current = false;

    const start = async () => {
      const detector = await createQrDetector();
      if (stoppedRef.current) return;
      if (!detector) {
        setStatus("unsupported");
        setMessage(
          "Live QR scanning is not supported in this browser (try Chrome or Edge), or paste the text code below.",
        );
        return;
      }
      detectorRef.current = detector;

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setMessage(
          typeof window !== "undefined" && !window.isSecureContext
            ? "Camera access requires HTTPS or localhost. Use a secure URL or paste the text code."
            : "Camera access is unavailable on this device. Scan from an image or paste the text code.",
        );
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch (err) {
        if (stoppedRef.current) return;
        const name = err instanceof DOMException ? err.name : "";
        setStatus("error");
        setMessage(
          name === "NotAllowedError" || name === "PermissionDeniedError"
            ? "Camera permission was denied. Allow camera access in browser settings or paste the text code."
            : name === "NotFoundError" || name === "DevicesNotFoundError"
              ? "No camera was found on this device. You can upload a QR screenshot or paste the text code."
              : "Could not start the camera. You can upload a QR screenshot or paste the text code.",
        );
        return;
      }

      if (stoppedRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopMedia();
        return;
      }

      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        // Autoplay promise may reject if closed mid-start; handled by stoppedRef below.
      }
      if (stoppedRef.current) return;
      setStatus("scanning");

      const scanLoop = async () => {
        if (stoppedRef.current) return;
        const currentVideo = videoRef.current;
        const activeDetector = detectorRef.current;
        if (currentVideo && activeDetector && currentVideo.readyState >= 2) {
          try {
            const barcodes = await activeDetector.detect(currentVideo);
            if (stoppedRef.current) return;
            for (const item of barcodes) {
              const raw = item.rawValue?.trim();
              if (!raw) continue;
              if (!expectedPrefix || raw.startsWith(expectedPrefix)) {
                stopMedia();
                onDetectedRef.current(raw);
                return;
              }
              setHint("That QR code is not a Threadboard pairing code.");
            }
          } catch {
            // Transient frame decode failures are normal while focusing.
          }
        }
        if (!stoppedRef.current) {
          scanTimerRef.current = setTimeout(() => {
            void scanLoop();
          }, 180);
        }
      };

      void scanLoop();
    };

    void start();
    return stopMedia;
  }, [expectedPrefix, stopMedia]);

  const handleImageSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setHint(null);

    const detector = detectorRef.current ?? (await createQrDetector());
    if (!detector) {
      setStatus("unsupported");
      setMessage(
        "QR decoding is not supported in this browser. Please paste the text code instead.",
      );
      return;
    }

    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const results = await detector.detect(bitmap);
      const match = results.find((item) => {
        const raw = item.rawValue?.trim();
        return Boolean(raw && (!expectedPrefix || raw.startsWith(expectedPrefix)));
      });
      const raw = match?.rawValue?.trim();
      if (raw) {
        stopMedia();
        onDetectedRef.current(raw);
      } else {
        setHint(
          results.length > 0
            ? "That image contains a QR code, but not a Threadboard pairing code."
            : "No QR code found in that image. Try a clearer screenshot.",
        );
      }
    } catch {
      setHint("Could not read that image. Try another photo or paste the text code.");
    } finally {
      bitmap?.close();
    }
  };

  return (
    <div className="flex min-w-0 flex-col items-center gap-3 rounded-xl border border-border bg-surface/50 p-3.5 sm:p-4">
      <div className="flex w-full items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-foreground">
          <PikaIcon icon={CameraIcon} className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 shrink-0 px-2.5 text-xs"
          onClick={() => {
            stopMedia();
            onCancel();
          }}
        >
          Close camera
        </Button>
      </div>

      {(status === "starting" || status === "scanning") && (
        <div className="relative aspect-square w-full max-w-[min(17rem,72vw)] overflow-hidden rounded-xl border border-border bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="size-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-white/75 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]"
          />
          {status === "starting" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs text-white">
              Opening camera…
            </div>
          )}
        </div>
      )}

      {message && (
        <p className="max-w-xs text-center text-xs leading-relaxed text-muted-foreground">
          {message}
        </p>
      )}

      {hint && (
        <p
          role="status"
          className="max-w-xs text-center text-xs leading-relaxed text-destructive"
        >
          {hint}
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleImageSelect(e)}
        className="sr-only"
        tabIndex={-1}
      />

      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        {status !== "unsupported" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 w-full gap-1.5 sm:h-8 sm:w-auto"
            onClick={() => fileInputRef.current?.click()}
          >
            <PikaIcon icon={PhotoImageIcon} className="size-3.5" aria-hidden="true" />
            <span>Scan image</span>
          </Button>
        )}
      </div>

      {status === "scanning" && (
        <p className="text-center text-[11px] text-muted-foreground">
          Hold the QR code inside the frame — it connects automatically.
        </p>
      )}
    </div>
  );
}
