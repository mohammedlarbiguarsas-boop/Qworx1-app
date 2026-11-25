import { Camera, CameraOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type DetectedQr = { rawValue: string };
type NativeQrDetector = {
  detect: (source: ImageBitmapSource) => Promise<DetectedQr[]>;
};
type NativeQrDetectorConstructor = new (options: { formats: string[] }) => NativeQrDetector;

export function WorkshopQrScanner({
  onScan,
  label = "مسح كود الورشة",
}: {
  onScan: (value: string) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let frameId = 0;
    let stream: MediaStream | undefined;
    const videoElement = videoRef.current;

    const stop = () => {
      if (frameId) cancelAnimationFrame(frameId);
      stream?.getTracks().forEach((track) => track.stop());
      stream = undefined;
    };

    const start = async () => {
      const Detector = (
        window as Window & {
          BarcodeDetector?: NativeQrDetectorConstructor;
        }
      ).BarcodeDetector;
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        setError("المسح بالكاميرا غير مدعوم هنا؛ أدخل الكود يدوياً.");
        setOpen(false);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled || !videoElement) {
          stop();
          return;
        }
        videoElement.srcObject = stream;
        await videoElement.play();
        const detector = new Detector({ formats: ["qr_code"] });
        const scanFrame = async () => {
          if (cancelled) return;
          try {
            const results = await detector.detect(videoElement);
            const code = results.find((result) => result.rawValue)?.rawValue;
            if (code) {
              onScanRef.current(code);
              setOpen(false);
              return;
            }
          } catch {
            // Continue scanning; the manual entry field remains available.
          }
          frameId = requestAnimationFrame(() => void scanFrame());
        };
        void scanFrame();
      } catch {
        setError("تعذر تشغيل الكاميرا. تحقق من الإذن أو أدخل الكود يدوياً.");
        setOpen(false);
      }
    };

    setError("");
    void start();
    return () => {
      cancelled = true;
      stop();
      if (videoElement) videoElement.srcObject = null;
    };
  }, [open]);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => {
          setError("");
          setOpen((current) => !current);
        }}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border px-3 text-xs font-bold"
        data-testid="button-scan-workshop-qr"
      >
        {open ? <CameraOff className="size-4" /> : <Camera className="size-4" />}
        {open ? "إيقاف المسح" : label}
      </button>
      {open ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="max-h-56 w-full rounded-xl bg-black object-cover"
          aria-label={`كاميرا ${label}`}
        />
      ) : null}
      {error ? (
        <p role="status" className="text-[11px] text-muted-foreground">
          {error}
        </p>
      ) : null}
    </div>
  );
}
