"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, RefreshCw, Wifi, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaContextValue {
  isOnline: boolean;
  canInstall: boolean;
  isStandalone: boolean;
  promptInstall: () => Promise<void>;
}

const PwaContext = React.createContext<PwaContextValue>({
  isOnline: true,
  canInstall: false,
  isStandalone: false,
  promptInstall: async () => {},
});

export function usePwa(): PwaContextValue {
  return React.useContext(PwaContext);
}

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function getOnlineServerSnapshot(): boolean {
  return true;
}

function subscribeStandalone(callback: () => void): () => void {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    mq.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getStandaloneSnapshot(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as { standalone?: boolean }).standalone)
  );
}

function getStandaloneServerSnapshot(): boolean {
  return false;
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const isOnline = React.useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );
  const isStandalone = React.useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    getStandaloneServerSnapshot
  );

  const [reconnectedNotice, setReconnectedNotice] = React.useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedBanner, setDismissedBanner] = React.useState(false);

  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // SW registration may be skipped in restricted environments
      });
    }

    let noticeTimer: ReturnType<typeof setTimeout> | null = null;

    const handleOffline = () => {
      setReconnectedNotice(false);
    };

    const handleOnline = () => {
      setReconnectedNotice(true);
      router.refresh();
      if (noticeTimer) clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => setReconnectedNotice(false), 4000);
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      if (noticeTimer) clearTimeout(noticeTimer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [router]);

  const promptInstall = React.useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const value = React.useMemo(
    () => ({
      isOnline,
      canInstall: Boolean(deferredPrompt) && !isStandalone,
      isStandalone,
      promptInstall,
    }),
    [isOnline, deferredPrompt, isStandalone, promptInstall]
  );

  return (
    <PwaContext.Provider value={value}>
      {/* Offline / Reconnected Banner (Obeys Spec Section 8.2) */}
      {!isOnline ? (
        <div
          role="status"
          aria-live="assertive"
          className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-[#C18A43]/30 bg-[#FFF4E5] px-4 py-2.5 text-center text-xs font-medium text-[#7A531C] print:hidden"
        >
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            คุณกำลังออฟไลน์ — ยอดที่แสดงอาจไม่ใช่ข้อมูลล่าสุด
            และไม่สามารถส่งรายการทางการเงินได้จนกว่าจะกลับมาออนไลน์
          </span>
        </div>
      ) : reconnectedNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-[#39866A]/30 bg-[#EBF7F2] px-4 py-2 text-center text-xs font-medium text-[#2A6851] print:hidden"
        >
          <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>เชื่อมต่ออินเทอร์เน็ตแล้ว กำลังอัปเดตยอดล่าสุดจากระบบ...</span>
          <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        </div>
      ) : null}

      {/* Dismissible PWA Install Prompt Banner */}
      {value.canInstall && !dismissedBanner ? (
        <div className="border-b border-[#F0E4E8] bg-[#FBE8EF]/70 px-4 py-2.5 print:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <p className="text-xs font-medium text-[#382D32]">
              ติดตั้ง <strong>KongKlang (กองกลาง)</strong> ลงหน้าจอโฮมเพื่อเปิดใช้งานได้ไวขึ้นเหมือนแอป
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button size="md" onClick={promptInstall}>
                <Download className="h-4 w-4" aria-hidden="true" />
                ติดตั้งแอป
              </Button>
              <button
                type="button"
                aria-label="ปิดแถบแนะนำติดตั้งแอป"
                onClick={() => setDismissedBanner(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#82747A] hover:bg-white/70 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {children}
    </PwaContext.Provider>
  );
}
