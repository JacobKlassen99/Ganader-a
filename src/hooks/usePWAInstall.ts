// Hook de instalación PWA (Android / Desktop beforeinstallprompt + guía iOS) y actualización controlada sin recarga forzada

import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let swUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swNeedsRefreshState = false;
const swListeners = new Set<(needsRefresh: boolean) => void>();

let swRegistered = false;
export function ensureSwRegistered() {
  if (swRegistered || typeof window === 'undefined') return;
  swRegistered = true;
  try {
    swUpdateFn = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        window.addEventListener('online', () => {
          void registration.update();
        });
      },
      onNeedRefresh() {
        // Nunca recargar automáticamente mientras el usuario trabaja o llena formularios
        swNeedsRefreshState = true;
        for (const fn of swListeners) fn(true);
      },
      onOfflineReady() {
        // Aplicación lista para funcionar sin Internet
      },
    });
  } catch {
    // Entornos sin soporte de Service Worker
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(swNeedsRefreshState);

  useEffect(() => {
    ensureSwRegistered();
    swListeners.add(setNeedsRefresh);

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      swListeners.delete(setNeedsRefresh);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const applySwUpdate = async () => {
    if (swUpdateFn) {
      await swUpdateFn(true);
    }
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    needsRefresh,
    install,
    applySwUpdate,
  };
}
