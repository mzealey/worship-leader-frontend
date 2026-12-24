import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AboutDialog } from '../../src/page/about';
import { renderWithProviders } from '../helpers/render';

describe('AboutDialog', () => {
    it('lists the new features against main and every feature section with access paths', () => {
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);

        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeInTheDocument();
        expect(within(dialog).getByRole('heading', { name: 'About Worship Leader' })).toBeInTheDocument();

        const new_section = within(dialog).getByRole('heading', { name: 'New since the previous version' }).closest('section')!;
        expect(within(new_section).getByText('Tuner app')).toBeInTheDocument();
        expect(within(new_section).getByText("See 'Tuner' in the desktop header or the mobile bottom bar.")).toBeInTheDocument();
        expect(within(new_section).getByText('Player mode and playlists')).toBeInTheDocument();
        expect(within(new_section).getByText('Song View Options drawer')).toBeInTheDocument();
        expect(within(new_section).getByText('In-app YouTube mini player')).toBeInTheDocument();
        expect(within(new_section).getByText('Search by key and album')).toBeInTheDocument();

        const sections = within(dialog)
            .getAllByRole('heading', { level: 2 })
            .map((heading) => heading.textContent);
        expect(sections).toEqual([
            'About Worship Leader',
            'New since the previous version',
            'Searching',
            'Song list',
            'Song page',
            'Sets and playlists',
            'Presenting',
            'Player mode',
            'Tuner',
            'Settings and data',
        ]);

        expect(within(dialog).getAllByText('How to get there:').length).toBeGreaterThanOrEqual(40);
        expect(within(dialog).getByText(/Two wildcards work in the search text/)).toBeInTheDocument();
        expect(within(dialog).getByText(/'sil\*nt' or 'silen\.'/)).toBeInTheDocument();
        expect(within(dialog).getByText(/i1471, i1472/)).toBeInTheDocument();
        expect(within(dialog).getByText(/album_id=7/)).toBeInTheDocument();
        expect(within(dialog).getByText(/'ty512' searches song number 512|ty512/)).toBeInTheDocument();
        expect(within(dialog).getByText(/nocopyright/)).toBeInTheDocument();
        expect(within(dialog).getByText(/matching songbooks and albums above the songs/)).toBeInTheDocument();
        expect(within(dialog).getAllByText(/Settings > App > App mode > Player/).length).toBeGreaterThan(0);
        expect(within(dialog).getAllByText(/Settings > App > Theme/).length).toBeGreaterThan(0);
        expect(within(dialog).getAllByText(/Set List \/ Playlists page > Import\/Export/).length).toBeGreaterThan(0);
        expect(within(dialog).getAllByText(/This page is in English only for now/).length).toBeGreaterThan(0);
    });

    it('closes from the action button', () => {
        const onClose = vi.fn();
        renderWithProviders(<AboutDialog onClose={onClose} />);

        const buttons = screen.getAllByRole('button', { name: 'Close' });
        fireEvent.click(buttons[buttons.length - 1]);

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
