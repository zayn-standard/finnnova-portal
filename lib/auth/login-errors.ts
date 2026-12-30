const LOGIN_ERRORS: Record<string, string> = {
  missing:
    "That login link is incomplete. Sign in with your email and password, or request a new login link.",
  expired:
    "That login link is invalid or expired. Sign in with your email and password, or request a new login link.",
  role: "This account does not have a portal role yet. Ask an admin to add your email, then try again.",
  password:
    "That email or password did not match. Try again, or use Forgot password to set a new one.",
  reset: "The password reset email could not be sent. Wait a minute, then try again.",
};

export function loginErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return (
    LOGIN_ERRORS[code] ||
    "Sign-in did not finish. Use your email and password, or request a new login link."
  );
}

const LOGIN_NOTICES: Record<string, string> = {
  other_browser:
    "That link could not finish here. It may be invalid or expired, or it was opened in a different browser than the one you signed up in. If you already created a password, sign in with it. Otherwise request a new link.",
};

export function loginNoticeMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return LOGIN_NOTICES[code] ?? null;
}
