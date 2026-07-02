// ── Dev Auth Singleton ────────────────────────────────────────────────────────
//
// Previously used for forced dev login. Now disabled — real Supabase auth only.
// Keep the file as a no-op to avoid breaking imports in other modules.

export const DEV_FORCE_LOGIN = false;
export const DEV_USER_ID = "";

export async function getDevUserId(
  getSession: () => Promise<{ data: { session: { user: { id: string } } | null } }>
): Promise<string | null> {
  if (DEV_FORCE_LOGIN) return DEV_USER_ID;
  const { data: { session } } = await getSession();
  return session?.user?.id ?? null;
}
