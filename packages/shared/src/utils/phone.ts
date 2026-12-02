export function normalizeIndianPhoneNumber(phone: string): string {
  return phone.replace(/[\s()-]/g, '');
}
