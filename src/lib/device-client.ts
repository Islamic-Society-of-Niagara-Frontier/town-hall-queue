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

// Storage can be unavailable (strict privacy modes, blocked third-party
// storage). Fall back to sessionStorage, then memory, so the page still works —
// the spot just won't survive closing the tab in that case.
let memoryToken: string | null = null;
let memoryName = "";

function readStore(key: string): string | null {
  for (const store of [() => localStorage, () => sessionStorage]) {
    try {
      const v = store().getItem(key);
      if (v) return v;
    } catch {
      /* unavailable */
    }
  }
  return null;
}

function writeStore(key: string, value: string) {
  for (const store of [() => localStorage, () => sessionStorage]) {
    try {
      store().setItem(key, value);
      return;
    } catch {
      /* try next */
    }
  }
}

export function getDeviceToken(): string {
  let t = readStore(TOKEN_KEY) ?? memoryToken;
  if (!t) {
    t = randomToken();
    writeStore(TOKEN_KEY, t);
  }
  memoryToken = t;
  return t;
}

export const getLastName = () => readStore(NAME_KEY) ?? memoryName;
export const setLastName = (n: string) => {
  memoryName = n;
  writeStore(NAME_KEY, n);
};

/** fetch() with the device token attached. */
export function deviceFetch(url: string, init: RequestInit = {}) {
  return fetch(url, {
    ...init,
    cache: "no-store",
    headers: { ...(init.headers ?? {}), [DEVICE_HEADER]: getDeviceToken(), "Content-Type": "application/json" },
  });
}
