export type MerchantIdentityInput = {
  ein: string;
  businessEmail: string;
  ownerEmail: string;
  ownerFirstName: string;
  ownerLastName: string;
  ownerPhone: string;
};

export type MerchantIdentityKey = {
  einNormalized: string;
  businessEmailNormalized: string;
  ownerEmailNormalized: string;
  ownerKey: string;
};

export function normalizeEin(ein: string): string {
  return ein.replace(/\D/g, "");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function buildOwnerKey(
  firstName: string,
  lastName: string,
  phone: string,
): string {
  return [
    firstName.trim().toLowerCase(),
    lastName.trim().toLowerCase(),
    normalizePhone(phone),
  ].join("|");
}

export function buildMerchantIdentity(
  input: MerchantIdentityInput,
): MerchantIdentityKey {
  return {
    einNormalized: normalizeEin(input.ein),
    businessEmailNormalized: normalizeEmail(input.businessEmail),
    ownerEmailNormalized: normalizeEmail(input.ownerEmail),
    ownerKey: buildOwnerKey(
      input.ownerFirstName,
      input.ownerLastName,
      input.ownerPhone,
    ),
  };
}

export function identitiesMatch(
  left: MerchantIdentityKey,
  right: MerchantIdentityKey,
): boolean {
  if (left.einNormalized && left.einNormalized === right.einNormalized) {
    return true;
  }
  if (
    left.businessEmailNormalized &&
    left.businessEmailNormalized === right.businessEmailNormalized
  ) {
    return true;
  }
  if (
    left.ownerEmailNormalized &&
    left.ownerEmailNormalized === right.ownerEmailNormalized
  ) {
    return true;
  }
  if (left.ownerKey && left.ownerKey === right.ownerKey) {
    return true;
  }
  return false;
}
