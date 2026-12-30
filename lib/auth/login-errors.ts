const LOGIN_ERRORS: Record<string, string> = {
  missing:
    "That sign-in link is incomplete. Sign in with your email and password, or request a new email link.",
  expired:
    "That sign-in link is invalid or expired. Sign in with your email and password, or request a new email link.",
  role: "This account does not have a portal role yet. Ask an admin to add your email, then try again.",
  password:
    "That email or password did not match. Try again, or use Forgot password to set a new one.",
  reset: "The password reset email could not be sent. Wait a minute, then try again.",
};

export function loginErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return (
    LOGIN_ERRORS[code] ||
    "Sign-in did not finish. Use your email and password, or request a new email link."
  );
}
