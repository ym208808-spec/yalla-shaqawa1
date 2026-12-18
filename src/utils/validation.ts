export function cleanDisplayName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
}

export function normalizeCharacterName(raw: string): string {
  return cleanDisplayName(raw)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

export function normalizeEmail(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F\s]/g, '')
    .toLowerCase()
    .slice(0, 120);
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (!email || email.length > 120) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
