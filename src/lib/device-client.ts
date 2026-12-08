// Browser-side device identity (F2.2). Stored in localStorage so it survives
// refreshes and closing/reopening the tab.
const TOKEN_KEY = "thq.deviceToken";
const NAME_KEY = "thq.lastName";
export const DEVICE_HEADER = "x-device-token";

function randomToken(): string {
  // getRandomValues works on plain-http LAN URLs too (randomUUID does not).
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function getDeviceToken(): string {
  let t = localStorage.getItem(TOKEN_KEY);
  if (!t) {
    t = randomToken();
    localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

export const getLastName = () => localStorage.getItem(NAME_KEY) ?? "";
export const setLastName = (n: string) => localStorage.setItem(NAME_KEY, n);

/** fetch() with the device token attached. */
export function deviceFetch(url: string, init: RequestInit = {}) {
  return fetch(url, {
    ...init,
    cache: "no-store",
    headers: { ...(init.headers ?? {}), [DEVICE_HEADER]: getDeviceToken(), "Content-Type": "application/json" },
  });
}
