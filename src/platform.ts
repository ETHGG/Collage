/** Erkennt das Gerät, damit sich Bedienung und Speicherbedarf anpassen. */
const nav = typeof navigator === 'undefined' ? undefined : navigator;
const ua = nav?.userAgent ?? '';

// iPadOS gibt sich als Mac aus, hat aber einen Touchscreen
export const isIos = /iPad|iPhone|iPod/.test(ua) || (nav?.platform === 'MacIntel' && nav.maxTouchPoints > 1);
export const isAndroid = /Android/.test(ua);
/** Andere iOS-Browser können nicht wie Safari „Zum Home-Bildschirm“ anbieten. */
export const isIosSafari = isIos && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
/** Wenig Arbeitsspeicher (meldet nur Chrome, also vor allem Android). */
export const isLowMemory = ((nav as { deviceMemory?: number } | undefined)?.deviceMemory ?? 8) <= 4;

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (nav as { standalone?: boolean }).standalone === true;
