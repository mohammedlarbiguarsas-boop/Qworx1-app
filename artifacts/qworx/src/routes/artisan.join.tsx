import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Camera, QrCode } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth, useUser } from "@clerk/react";

import { useI18n } from "@/lib/i18n";
import { useProfession } from "@/lib/profession";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/artisan/join")({ component: JoinWorkshop });

function JoinWorkshop() {
  const { dir } = useI18n();
  const { user } = useUser();
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { setProfession } = useProfession();
  const { state, action, isLoading } = useQworxState();
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const [token, setToken] = useState("");
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const authReturnTo = `/artisan/join${token ? `?token=${encodeURIComponent(token)}` : ""}`;

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);
  useEffect(() => {
    if (!authLoaded || !isSignedIn || isLoading || state?.profile?.role) return;
    if (token) {
      try {
        sessionStorage.setItem("qworx.pending-workshop-invite", token);
      } catch {
        setError("تعذر حفظ رمز الدعوة مؤقتاً. انسخه قبل متابعة إعداد الحساب.");
        return;
      }
    }
    void navigate({ to: "/onboarding", replace: true });
  }, [authLoaded, isLoading, isSignedIn, navigate, state?.profile?.role, token]);
  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | undefined;
    let cancelled = false;
    const scan = async () => {
      const Detector = (window as Window & { BarcodeDetector?: new (options: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        setError("تعذر تشغيل قارئ QR على هذا المتصفح. أدخل رمز الدعوة يدوياً.");
        setScanning(false);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video.current || cancelled) return;
        video.current.srcObject = stream;
        await video.current.play();
        const detector = new Detector({ formats: ["qr_code"] });
        const tick = async () => {
          if (cancelled || !video.current) return;
          const codes = await detector.detect(video.current);
          if (codes[0]?.rawValue) {
            const scanned = new URL(codes[0].rawValue, window.location.origin);
            setToken(scanned.searchParams.get("token") ?? codes[0].rawValue);
            setScanning(false);
            return;
          }
          window.setTimeout(tick, 350);
        };
        void tick();
      } catch {
        setError("لم نتمكن من فتح الكاميرا. تحقق من الإذن أو أدخل الرمز يدوياً.");
        setScanning(false);
      }
    };
    void scan();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [scanning]);

  const join = async () => {
    setError("");
    setMessage("");
    try {
      const response = await action.mutateAsync({
        data: {
          action: "joinWorkshop",
          data: { token: token.trim(), name: user?.fullName || user?.username || "Worker" },
        },
      });
      const workshopName = response.result?.["workshop"] as { name?: string } | undefined;
      setProfession("worker");
      setMessage(`تم الانضمام إلى ${workshopName?.name ?? "الورشة"} بنجاح.`);
      window.setTimeout(() => navigate({ to: "/workshop-market" }), 700);
    } catch {
      setError("تعذر الانضمام. تأكد من استخدام حساب حرفي ورمز QR صالح وغير منتهي.");
    }
  };

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background px-5 pb-12 pt-10">
      <Link to="/artisan/profile" className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground"><ArrowLeft className="size-4 rtl:rotate-180" /> رجوع</Link>
      <span className="mt-8 flex size-12 items-center justify-center rounded-2xl bg-surface"><QrCode className="size-6" /></span>
      <h1 className="mt-4 text-2xl font-extrabold text-foreground">الانضمام إلى ورشة</h1>
      <p className="mt-1 text-sm text-muted-foreground">امسح رمز الدعوة أو أدخل رمزه للارتباط بسوق الورشة.</p>
      {!user && (
        <div className="mt-4 space-y-2">
          <Link
            to="/sign-up"
            search={{ returnTo: authReturnTo }}
            className="flex w-full items-center justify-center rounded-xl bg-foreground py-3 text-sm font-bold text-background"
          >
            إنشاء حساب عامل
          </Link>
          <Link
            to="/sign-in"
            search={{ returnTo: authReturnTo }}
            className="flex w-full items-center justify-center rounded-xl border border-border bg-card py-3 text-sm font-bold"
          >
            تسجيل الدخول
          </Link>
        </div>
      )}
      {scanning ? <video ref={video} className="mt-5 aspect-square w-full rounded-2xl bg-black object-cover" /> : null}
      <button type="button" onClick={() => { setError(""); setScanning((value) => !value); }} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card py-3 text-sm font-bold">
        <Camera className="size-4" />{scanning ? "إيقاف المسح" : "مسح QR بالكاميرا"}
      </button>
      <label className="mt-4 block text-xs font-bold text-muted-foreground">كود ربط الورشة
        <input value={token} onChange={(event) => setToken(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground" placeholder="الصق كود الدعوة هنا" />
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">{message}</p>}
      <button type="button" disabled={!token.trim() || !user || action.isPending} onClick={() => void join()} className="mt-4 w-full rounded-xl bg-foreground py-3.5 text-sm font-bold text-background disabled:opacity-50">
        {action.isPending ? "جارٍ الربط…" : "تأكيد الانضمام"}
      </button>
    </main>
  );
}
