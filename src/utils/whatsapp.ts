import type { User } from '../types';

export function normalizeWhatsappDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '8801965332694';
  if (digits.startsWith('01') && digits.length === 11) {
    return `88${digits}`;
  }
  if (digits.startsWith('880') && digits.length >= 13) {
    return digits;
  }
  return digits;
}

export function buildWhatsAppSupportUrl(supportWhatsapp: string, user?: Pick<User, 'username' | 'zvyId'> | null): string {
  const number = normalizeWhatsappDigits(supportWhatsapp);
  const text = user
    ? `Hello TA TOUR Support, I need help! (User: ${user.username}, TA ID: ${user.zvyId})`
    : 'Hello TA TOUR Support, I need help!';
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
