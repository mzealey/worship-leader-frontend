import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let PageLanguageSelect: typeof import('../../src/page/language_select').PageLanguageSelect;
const languageNames: Record<string, string> = {
    en: 'English',
    kk: 'Kazakh',
    tr: 'Turkish',
};

describe('PageLanguageSelect', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.doMock('../../src/i18n', () => ({
            ...createI18nMock(),
            lang_name: (code: string) => languageNames[code] ?? code,
        }));
        const mod = await import('../../src/page/language_select');
        PageLanguageSelect = mod.PageLanguageSelect;
    });

    it('lists and filters languages by name and code', () => {
        renderWithProviders(<PageLanguageSelect languages={['en', 'kk', 'tr']} onSelect={vi.fn()} />);

        expect(screen.getByText('English')).toBeInTheDocument();
        expect(screen.getByText('Kazakh')).toBeInTheDocument();
        expect(screen.getByText('Turkish')).toBeInTheDocument();
        expect(screen.getByText('All Languages')).toBeInTheDocument();

        const search = screen.getByLabelText('Search');
        fireEvent.input(search, { target: { value: 'turk' } });

        expect(screen.getByText('Turkish')).toBeInTheDocument();
        expect(screen.queryByText('English')).toBeNull();
        expect(screen.queryByText('Kazakh')).toBeNull();
        expect(screen.queryByText('All Languages')).toBeNull();

        fireEvent.input(search, { target: { value: 'kk' } });
        expect(screen.getByText('Kazakh')).toBeInTheDocument();

        fireEvent.input(search, { target: { value: 'xyz' } });
        expect(screen.getByText('No results found')).toBeInTheDocument();
    });

    it('selects a language and closes', () => {
        const onSelect = vi.fn();
        const onClose = vi.fn();
        renderWithProviders(<PageLanguageSelect value="tr" languages={['en', 'tr']} onSelect={onSelect} onClose={onClose} />);

        expect(screen.getByText('Turkish').closest('.MuiListItemButton-root')).toHaveClass('Mui-selected');

        fireEvent.click(screen.getByText('English'));
        expect(onSelect).toHaveBeenCalledWith('en');
        expect(onClose).toHaveBeenCalled();
    });

    it('selects all languages and can open the enable more languages dialog', () => {
        const onSelect = vi.fn();
        const onEnableMoreLanguages = vi.fn();
        const onClose = vi.fn();
        renderWithProviders(
            <PageLanguageSelect value="tr" languages={['tr']} onSelect={onSelect} onEnableMoreLanguages={onEnableMoreLanguages} onClose={onClose} />,
        );

        fireEvent.click(screen.getByText('All Languages'));
        expect(onSelect).toHaveBeenCalledWith('all');
        expect(onClose).toHaveBeenCalledTimes(1);

        onSelect.mockClear();
        onClose.mockClear();
        fireEvent.click(screen.getByText('Enable More Languages'));
        expect(onEnableMoreLanguages).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('closes with cancel without changing language', () => {
        const onSelect = vi.fn();
        const onClose = vi.fn();
        renderWithProviders(<PageLanguageSelect languages={['en']} onSelect={onSelect} onClose={onClose} />);

        fireEvent.click(screen.getByText('Cancel'));
        expect(onSelect).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });

    it('hides the enable more option when no handler is provided', async () => {
        renderWithProviders(<PageLanguageSelect languages={['en']} onSelect={vi.fn()} />);
        await waitFor(() => expect(screen.getByText('English')).toBeInTheDocument());
        expect(screen.queryByText('Enable More Languages')).toBeNull();
    });
});
