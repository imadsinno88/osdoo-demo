/**
 * Driver dashboard only — short chimes and optional browser notifications.
 * Not reliable in background; no service worker in this path.
 */
import {
  playAlarmTwice,
  stopRepeatingAlarm,
} from "./orderAlert";

let softBeepInFlight = false;

/** Works without /alert.mp3; best-effort if autoplay is blocked. */
export function playSoftBeep() {
  if (softBeepInFlight) {
    return;
  }
  softBeepInFlight = true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      softBeepInFlight = false;
      return;
    }
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = 880;
    g.gain.value = 0.06;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.12);
    o.onended = () => {
      try {
        ctx.close();
      } catch (e) {
        /* ignore */
      }
      softBeepInFlight = false;
    };
  } catch (e) {
    softBeepInFlight = false;
  }
}

/**
 * Play two short tones (reuses /alert.mp3 if available), fallback to Web Audio.
 */
export async function playNewAssignmentAlert({
  activeAudioInstancesRef,
  secondBeepTimeoutsRef,
}) {
  try {
    await playAlarmTwice({
      activeAudioInstancesRef,
      secondBeepTimeoutsRef,
    });
  } catch (e) {
    playSoftBeep();
    setTimeout(() => playSoftBeep(), 500);
  }
}

export function playReminderChime() {
  playSoftBeep();
}

/**
 * @returns {'granted'|'denied'|'default'|'unsupported'}
 */
export function getNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

/**
 * Call only from a user click handler (browser policy).
 */
export function requestNotificationPermission() {
  if (getNotificationPermission() === "unsupported") {
    return Promise.resolve("unsupported");
  }
  return Notification.requestPermission();
}

/**
 * Shallow notify; ignores failures. Use count=1 for a single order, count>1 for a grouped line.
 */
export function showDriverPendingNotification({ order, count = 1, tagSuffix } = {}) {
  if (getNotificationPermission() !== "granted") {
    return;
  }
  const n = Math.max(1, Number(count) || 1);
  const id = order?.id ?? "order";
  const label = order?.order_number || `Order #${id}`;
  try {
    if (n > 1) {
      new Notification("New delivery orders", {
        body: `You have ${n} new delivery orders. Open the driver app to accept or decline.`,
        tag: "osdoo-driver-pending-group",
        renotify: true,
      });
    } else {
      new Notification("New delivery — response needed", {
        body: `${label}. Open the driver app to accept or decline.`,
        tag: `osdoo-driver-pending-${tagSuffix || id}`,
        renotify: true,
      });
    }
  } catch (e) {
    /* empty */
  }
}

export { stopRepeatingAlarm } from "./orderAlert";
