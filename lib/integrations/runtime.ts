export function isProductionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
}

export function esignCredentialsConfigured() {
  return Boolean(process.env.ESIGN_API_KEY?.trim());
}

export function reliantCredentialsConfigured() {
  return Boolean(process.env.RELIANT_API_KEY?.trim());
}

export function esignMockAllowed() {
  return !isProductionRuntime() || esignCredentialsConfigured();
}

export function reliantMockAllowed() {
  return !isProductionRuntime() || reliantCredentialsConfigured();
}
