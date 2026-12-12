/**
 * Shared helpers to establish a Supabase session from email links
 * (signup confirmation, password recovery, magic links).
 * Only one caller may exchange a code. A second exchange makes a valid
 * recovery link look expired.
 */

import { supabase } from "@/integrations/supabase/client";

export type AuthLinkResult = {
  session: boolean;
  /** signup | recovery | magiclink | invite | email_change | null */
  type: string | null;
  error: string | null;
};

let inFlight: Promise<AuthLinkResult> | null = null;

function readHashParams() {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.hash.replace(/^#/, ""));
}

async function consumeAuthLinkOnce(): Promise<AuthLinkResult> {
  if (typeof window === "undefined") return { session: false, type: null, error: null };

  const url = new URL(window.location.href);
  const hashParams = readHashParams();
  const linkType = hashParams.get("type") || url.searchParams.get("type");
  const hashError = hashParams.get("error_description") || hashParams.get("error");

  if (hashError && !hashParams.get("access_token")) {
    window.history.replaceState({}, document.title, url.pathname + url.search);
    return {
      session: false,
      type: linkType,
      error: decodeURIComponent(hashError.replace(/\+/g, " ")),
    };
  }

  const tokenHash = url.searchParams.get("token_hash");
  const otpType = url.searchParams.get("type");
  if (tokenHash && otpType) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType as "recovery" | "signup" | "invite" | "magiclink" | "email_change" | "email",
    });
    url.searchParams.delete("token_hash");
    url.searchParams.delete("type");
    window.history.replaceState({}, document.title, url.pathname + url.search);
    if (!error && data.session) return { session: true, type: otpType, error: null };
    return {
      session: false,
      type: otpType,
      error: error?.message ?? "This email link is invalid or expired.",
    };
  }

  const code = url.searchParams.get("code");
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    url.searchParams.delete("code");
    url.searchParams.delete("type");
    window.history.replaceState({}, document.title, url.pathname + url.search);
    if (!error && data.session) return { session: true, type: linkType, error: null };
    const { data: existing } = await supabase.auth.getSession();
    if (existing.session) return { session: true, type: linkType, error: null };
    return {
      session: false,
      type: linkType,
      error: error?.message ?? "Could not complete the email link.",
    };
  }

  const accessToken = hashParams.get("access_token");
  const refreshToken = hashParams.get("refresh_token") ?? "";
  if (accessToken) {
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    window.history.replaceState({}, document.title, url.pathname + url.search);
    if (!error && data.session) return { session: true, type: linkType, error: null };
    return {
      session: false,
      type: linkType,
      error: error?.message ?? "This email link is invalid or expired.",
    };
  }

  const { data } = await supabase.auth.getSession();
  return { session: !!data.session, type: linkType, error: null };
}

/**
 * Reads tokens from the current URL (hash or ?code=) and establishes a session.
 * Cleans the URL afterwards. Safe to call on any page.
 */
export function consumeAuthLink(): Promise<AuthLinkResult> {
  if (!inFlight) {
    inFlight = consumeAuthLinkOnce().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

/** True when a Supabase session exists after processing any tokens in the URL. */
export async function establishSessionFromUrl(): Promise<boolean> {
  const result = await consumeAuthLink();
  return result.session;
}
