import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let PresentationPreview: typeof import('../../src/component/presentation-preview').PresentationPreview;
let settings: Record<string, unknown>;

describe('PresentationPreview', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        settings = {
            'display-chords': true,
            'show-chords-in-presentation': true,
            'show-verses-separately': false,
            'presentation-position': 'middle',
            'presentation-chord-color': '#C0C0C0',
            'chord-font-size': 100,
        };

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => [settings[key], vi.fn()],
        }));
        vi.doMock('../../src/component/icons', () => ({
            Prev: () => <span data-testid="icon-prev" />,
            Next: () => <span data-testid="icon-next" />,
        }));

        const mod = await import('../../src/component/presentation-preview');
        PresentationPreview = mod.PresentationPreview;
    });

    it('shows the sample song with chords in the presentation chord colour', () => {
        renderWithProviders(<PresentationPreview />);

        const preview = screen.getByTestId('presentation-preview').textContent ?? '';
        expect(preview).toContain('Amazing grace, how');
        expect(preview).toContain('sweet the sound');
        expect(preview).toContain('I once was');
        expect(preview).toContain('lost, but');
        const chords = document.querySelectorAll('.chord');
        expect(chords.length).toBeGreaterThan(0);
        expect(chords[0].getAttribute('style')).toContain('color: #C0C0C0');
        expect(document.querySelector('.songxml')).toHaveClass('showchords', 'presentation-show-chords');
        expect((document.querySelector('.songxml') as HTMLElement).style.getPropertyValue('--chord-font-scale')).toBe('1');
    });

    it('hides chords when presentation chords are disabled', () => {
        settings['show-chords-in-presentation'] = false;
        renderWithProviders(<PresentationPreview />);

        expect(document.querySelector('.chord')).toBeNull();
        expect(document.querySelector('.songxml')).not.toHaveClass('showchords');
    });

    it('shows one section at a time with navigation when verses are separate', () => {
        const normal = renderWithProviders(<PresentationPreview />);
        expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
        normal.unmount();

        settings['show-verses-separately'] = true;
        renderWithProviders(<PresentationPreview />);
        expect(screen.getByTestId('presentation-preview').textContent).toContain('Amazing grace, how');
        expect(screen.getByTestId('presentation-preview').textContent).toContain('sweet the sound');
        expect(screen.getByTestId('presentation-preview').textContent).not.toContain('lost, but');
        expect(screen.getByText('1 / 2')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(screen.getByTestId('presentation-preview').textContent).not.toContain('Amazing grace');
        expect(screen.getByTestId('presentation-preview').textContent).toContain('lost, but');
        expect(screen.getByTestId('presentation-preview').textContent).toContain('now am found');
        expect(screen.getByText('2 / 2')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
        expect(screen.getByTestId('presentation-preview').textContent).toContain('Amazing grace, how');
    });

    it('applies the selected vertical position and chord font scale', () => {
        settings['presentation-position'] = 'top';
        settings['chord-font-size'] = 150;
        renderWithProviders(<PresentationPreview />);

        expect(screen.getByTestId('presentation-preview-screen')).toHaveClass('presentation-position-top');
        expect((document.querySelector('.songxml') as HTMLElement).style.getPropertyValue('--chord-font-scale')).toBe('1.5');
    });
});
