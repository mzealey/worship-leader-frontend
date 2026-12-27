import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';

let ScriptureReferences: typeof import('../../src/component/scripture-references').ScriptureReferences;
let BibleVersionPicker: typeof import('../../src/component/scripture-references').BibleVersionPicker;
let bibleVersion = 'ESV';
let setBibleVersion: ReturnType<typeof vi.fn>;

describe('ScriptureReferences', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        bibleVersion = 'ESV';
        setBibleVersion = vi.fn((value: string) => {
            bibleVersion = value;
        });
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => (key === 'bible-version' ? [bibleVersion, setBibleVersion] : [false, vi.fn()]),
        }));
        const mod = await import('../../src/component/scripture-references');
        ScriptureReferences = mod.ScriptureReferences;
        BibleVersionPicker = mod.BibleVersionPicker;
    });

    it('renders each reference as a BibleGateway link using the remembered version', () => {
        bibleVersion = 'NIV';
        render(<ScriptureReferences value="John 3:16; Psalm 23" />);

        const links = screen.getAllByRole('link');
        expect(links).toHaveLength(2);
        expect(links[0]).toHaveTextContent('John 3:16');
        expect(links[0]).toHaveAttribute('href', 'https://www.biblegateway.com/passage/?search=John%203%3A16&version=NIV');
        expect(links[0]).toHaveAttribute('target', '_blank');
        expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
        expect(links[1]).toHaveTextContent('Psalm 23');
        expect(screen.getByText(';')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Bible version' })).toBeNull();
    });

    it('falls back to plain text when there are no references', () => {
        render(<ScriptureReferences value="See notes" />);
        expect(screen.getByText('See notes')).toBeInTheDocument();
        expect(screen.queryByRole('link')).toBeNull();
    });

    it('opens the searchable Bible version picker, filters and saves a version', async () => {
        render(
            <div>
                <ScriptureReferences value="John 3:16" />
                <BibleVersionPicker showLabel />
            </div>,
        );
        expect(screen.getByText('Bible version')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', { name: 'Bible version' })[0]);
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        const search = screen.getByLabelText('Search');
        fireEvent.input(search, { target: { value: 'ESVUK' } });
        await waitFor(() => expect(screen.queryByText('King James Version (KJV)')).toBeNull());
        fireEvent.click(screen.getByText('English Standard Version Anglicised (ESVUK)'));
        expect(setBibleVersion).toHaveBeenCalledWith('ESVUK');
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('shows an empty message when no Bible version matches the search', async () => {
        render(<BibleVersionPicker />);
        fireEvent.click(screen.getByRole('button', { name: 'Bible version' }));
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        fireEvent.input(screen.getByLabelText('Search'), { target: { value: 'zzzz-no-version' } });
        expect(await screen.findByText('No results found')).toBeInTheDocument();
    });

    it('groups versions alphabetically by language with all languages collapsed by default', async () => {
        render(<BibleVersionPicker />);
        fireEvent.click(screen.getByRole('button', { name: 'Bible version' }));
        expect(await screen.findByRole('dialog')).toBeInTheDocument();

        const group_buttons = screen.getAllByRole('button', { expanded: false });
        expect(group_buttons[0]).toHaveAccessibleName(/^Albanian \(\d+\)$/);
        expect(group_buttons.every((button) => button.getAttribute('aria-expanded') === 'false')).toBe(true);
        expect(screen.queryByText('King James Version (KJV)')).toBeNull();
        expect(screen.queryByText('Nueva Versión Internacional (NVI)')).toBeNull();

        const spanish = screen.getByRole('button', { name: /^Spanish \(\d+\)$/ });
        fireEvent.click(spanish);
        expect(spanish).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByText('Nueva Versión Internacional (NVI)')).toBeInTheDocument();
        expect(screen.queryByText('King James Version (KJV)')).toBeNull();

        fireEvent.click(spanish);
        expect(spanish).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByText('Nueva Versión Internacional (NVI)')).toBeNull();
    });

    it('searches across languages and shows matching grouped results', async () => {
        render(<BibleVersionPicker />);
        fireEvent.click(screen.getByRole('button', { name: 'Bible version' }));
        expect(await screen.findByRole('dialog')).toBeInTheDocument();

        fireEvent.input(screen.getByLabelText('Search'), { target: { value: 'Reina-Valera' } });
        expect(await screen.findByText('Spanish')).toBeInTheDocument();
        expect(screen.getByText('Reina-Valera 1960 (RVR1960)')).toBeInTheDocument();
        expect(screen.queryByText('King James Version (KJV)')).toBeNull();

        fireEvent.input(screen.getByLabelText('Search'), { target: { value: 'Korean' } });
        expect(await screen.findByText('Korean')).toBeInTheDocument();
        expect(screen.getByText('Korean Living Bible (KLB)')).toBeInTheDocument();
    });

    it('keeps languages collapsed by default even for the remembered version', async () => {
        bibleVersion = 'NVI';
        render(<BibleVersionPicker />);
        fireEvent.click(screen.getByRole('button', { name: 'Bible version' }));
        expect(await screen.findByRole('dialog')).toBeInTheDocument();

        const spanish = screen.getByRole('button', { name: /^Spanish \(\d+\)$/ });
        expect(spanish).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByText('Nueva Versión Internacional (NVI)')).toBeNull();
        fireEvent.click(spanish);
        expect(screen.getByText('Nueva Versión Internacional (NVI)')).toBeInTheDocument();
    });
});
