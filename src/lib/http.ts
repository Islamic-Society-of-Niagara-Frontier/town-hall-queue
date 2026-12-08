import { NextResponse } from "next/server";

export function err(status: number, error: string, message: string) {
  return NextResponse.json({ error, message }, { status, headers: { "Cache-Control": "no-store" } });
}

export function ok<T>(body: T, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export const NO_DEVICE = () => err(400, "no_device", "Missing device token. Please reload the page.");
export const SERVER_ERROR = (e: unknown) => {
  console.error(e);
  return err(500, "server_error", "Something went wrong. Please try again.");
};
