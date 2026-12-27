"use client";

/** Client-side sign out: destroys the Supabase session, then returns home. */
export function OpsSignOut() {
  return (
    <button
      type="button"
      className="text-sm text-ink-muted hover:text-brand"
      onClick={async () => {
        const { getSupabaseClient } = await import("@/lib/supabase-client");
        await getSupabaseClient().auth.signOut();
        window.location.assign("/");
      }}
    >
      Sign out
    </button>
  );
}
