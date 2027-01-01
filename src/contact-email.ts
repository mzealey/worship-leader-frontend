import { persistentStorage } from './persistent-storage.es5';

export const CONTACT_EMAIL_STORAGE_KEY = 'contact-email';
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function is_valid_email(email: string): boolean {
    return EMAIL_RE.test(email.trim());
}

export function get_contact_email(): string {
    const stored = persistentStorage.getObj<unknown>(CONTACT_EMAIL_STORAGE_KEY, '');
    return typeof stored === 'string' ? stored.trim() : '';
}

export function set_contact_email(email: string): void {
    const clean = email.trim();
    if (clean) persistentStorage.setObj(CONTACT_EMAIL_STORAGE_KEY, clean);
    else persistentStorage.remove(CONTACT_EMAIL_STORAGE_KEY);
}
