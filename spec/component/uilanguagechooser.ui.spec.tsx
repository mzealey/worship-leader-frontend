import { fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let UILanguageChooser: typeof import('../../src/component/uilanguagechooser').UILanguageChooser;
let setLanguageMock: ReturnType<typeof vi.fn>;

describe('UILanguageChooser', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        setLanguageMock = vi.fn().mockResolvedValue(undefined);

        vi.doMock('../../src/i18n', () => ({
            ...createI18nMock(),
            useAppLang: () => ({
                appLang: 'en',
                setLanguage: setLanguageMock,
            }),
        }));

        vi.doMock('../../src/sort-helpers', () => ({
            LOCALE_SORT: vi.fn((a: string, b: string) => a.localeCompare(b)),
        }));

        vi.doMock('../../src/util', () => ({
            is_rtl: vi.fn((name: string) => name === 'Arabic' || name === 'Hebrew'),
        }));

        const mod = await import('../../src/component/uilanguagechooser');
        UILanguageChooser = mod.UILanguageChooser;
    });

    it('renders a language select dropdown', () => {
        renderWithProviders(<UILanguageChooser />);

        const select = document.querySelector('select');
        expect(select).toBeInTheDocument();
    });

    it('contains language options', () => {
        renderWithProviders(<UILanguageChooser />);

        const options = document.querySelectorAll('option');
        expect(options.length).toBeGreaterThan(0);
        expect(Array.from(options).some((option) => option.value === 'mg' && option.textContent === 'Malagasy')).toBe(true);
    });

    it('has en as current value', () => {
        renderWithProviders(<UILanguageChooser />);

        const select = document.querySelector('select');
        expect(select?.value).toBe('en');
    });

    it('calls setLanguage when the language changes', () => {
        renderWithProviders(<UILanguageChooser />);

        const select = document.querySelector('select')!;
        fireEvent.change(select, { target: { value: 'tr' } });

        expect(setLanguageMock).toHaveBeenCalledWith('tr');
    });
});
