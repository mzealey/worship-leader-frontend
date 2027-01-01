import { beforeEach, describe, expect, it } from 'vitest';
import { CONTACT_EMAIL_STORAGE_KEY, get_contact_email, is_valid_email, set_contact_email } from '../src/contact-email';
import { persistentStorage } from '../src/persistent-storage.es5';

describe('contact email storage', () => {
    beforeEach(() => {
        persistentStorage.clear();
    });

    it('stores, trims and retrieves the contact email', () => {
        expect(get_contact_email()).toBe('');

        set_contact_email('  user@example.com  ');
        expect(get_contact_email()).toBe('user@example.com');
        expect(persistentStorage.getObj(CONTACT_EMAIL_STORAGE_KEY)).toBe('user@example.com');

        set_contact_email('   ');
        expect(get_contact_email()).toBe('');
        expect(persistentStorage.getObj(CONTACT_EMAIL_STORAGE_KEY)).toBeUndefined();
    });

    it('ignores non-string stored values', () => {
        persistentStorage.setObj(CONTACT_EMAIL_STORAGE_KEY, 123);
        expect(get_contact_email()).toBe('');
    });

    it('validates email addresses leniently', () => {
        expect(is_valid_email('user@example.com')).toBe(true);
        expect(is_valid_email('  user@example.com  ')).toBe(true);
        expect(is_valid_email('not-an-email')).toBe(false);
        expect(is_valid_email('user@example')).toBe(false);
        expect(is_valid_email('user @example.com')).toBe(false);
        expect(is_valid_email('')).toBe(false);
    });
});
