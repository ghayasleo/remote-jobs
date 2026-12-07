import "server-only";

import { isAdminEmail } from "./admins";
import { currentUser, type SessionUser } from "./session";

/** The signed-in user, if their email is in ADMIN_EMAILS (comma-separated). */
export async function currentAdmin(): Promise<SessionUser | null> {
  const user = await currentUser();
  return user && isAdminEmail(user.email) ? user : null;
}
