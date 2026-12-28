import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let PresentationPreview: typeof import('../../src/component/presentation-preview').PresentationPreview;
let settings: Record<string, unknown>;
let currentLang = 'en';

function createI18nMockForLang(getLang: () => string) {
    const base = createI18nMock();
    const getState = () => ({ appLang: getLang(), setLanguage: vi.fn() });
    return {
        ...base,
        useAppLang: Object.assign(
            (selector?: (state: { appLang: string; setLanguage: () => void }) => unknown) => {
                const state = getState();
                return selector ? selector(state) : state;
            },
            { getState },
        ),
    };
}

function preview_text(): string {
    const clone = document.querySelector('.songxml')!.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.chord').forEach((chord) => chord.remove());
    return (clone.textContent ?? '').replace(/\u200d/g, '');
}

describe('PresentationPreview', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        currentLang = 'en';
        settings = {
            'display-chords': true,
            'show-chords-in-presentation': true,
            'show-verses-separately': false,
            'presentation-position': 'middle',
            'presentation-chord-color': '#C0C0C0',
            'presentation-background-color': '#000000',
            'presentation-background-image': '',
            'presentation-background-type': 'color',
            'presentation-background-image-brightness': 0,
            'presentation-background-image-blur': 0,
            'presentation-max-lines': 0,
            'presentation-show-part-title': false,
            'presentation-text-color': '#FFFFFF',
            'presentation-text-shadow': 0,
            'presentation-font-size': 100,
            'show-chord-boxes': false,
            'simplify-chords': false,
            'chord-font-size': 100,
            'use-solfege': false,
            'use-h-notation': false,
        };

        vi.doMock('../../src/i18n', () => createI18nMockForLang(() => currentLang));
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

    it('shows the localized sample song with chords in the presentation chord colour', () => {
        renderWithProviders(<PresentationPreview />);

        const preview = preview_text();
        expect(preview).toContain('O come all ye faithful');
        expect(preview).toContain('come let us adore Him');
        const chords = document.querySelectorAll('.chord');
        expect(chords.length).toBeGreaterThan(0);
        expect(chords[0].getAttribute('style')).toContain('color: #C0C0C0');
        expect(document.querySelector('.songxml')).toHaveClass('showchords', 'presentation-show-chords');
        expect(screen.getByTestId('presentation-preview-screen').style.getPropertyValue('--presentation-font-scale')).toBe('1');
        expect(document.querySelector('.songxml')).toHaveAttribute('lang', 'en');
        expect(document.querySelector('.songxml')).toHaveAttribute('dir', 'ltr');
    });

    it('uses the selected UI language song and script direction', () => {
        currentLang = 'ug-CN';
        renderWithProviders(<PresentationPreview />);

        expect(preview_text()).toContain('زۇلمەتتىن يول ئاچقان بىرسى بار');
        expect(document.querySelector('.songxml')).toHaveAttribute('lang', 'ug-CN');
        expect(document.querySelector('.songxml')).toHaveAttribute('dir', 'rtl');
    });

    it('falls back to English for an unknown locale', () => {
        currentLang = 'not-a-locale';
        renderWithProviders(<PresentationPreview />);

        expect(preview_text()).toContain('O come all ye faithful');
        expect(document.querySelector('.songxml')).toHaveAttribute('lang', 'en');
        expect(document.querySelector('.songxml')).toHaveAttribute('dir', 'ltr');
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
        expect(preview_text()).toContain('O come all ye faithful');
        expect(preview_text()).toContain('joyful and triumphant');
        expect(preview_text()).not.toContain('come let us adore Him');
        expect(screen.getByText('1 / 2')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(preview_text()).not.toContain('O come all ye faithful');
        expect(preview_text()).toContain('come let us adore Him');
        expect(screen.getByText('2 / 2')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
        expect(preview_text()).toContain('O come all ye faithful');
    });

    it('applies the selected vertical position and presentation font size', () => {
        settings['presentation-position'] = 'top';
        settings['presentation-font-size'] = 150;
        renderWithProviders(<PresentationPreview />);

        expect(screen.getByTestId('presentation-preview-screen')).toHaveClass('presentation-position-top');
        expect(screen.getByTestId('presentation-preview-screen').style.getPropertyValue('--presentation-font-scale')).toBe('1.5');
        expect((document.querySelector('.songxml') as HTMLElement).style.getPropertyValue('--chord-font-scale')).toBe('');
    });

    it('formats chord accidentals and applies H notation in the preview', () => {
        currentLang = 'hu';
        const first = renderWithProviders(<PresentationPreview />);
        const chord_texts = () => Array.from(document.querySelectorAll('.chord-inner')).map((chord) => chord.textContent);
        expect(chord_texts()).toContain('\u202DB\u266D');
        expect(chord_texts()).toContain('\u202DBm');
        expect(chord_texts().join(' ')).not.toContain('B&');
        first.unmount();

        settings['use-h-notation'] = true;
        renderWithProviders(<PresentationPreview />);
        expect(chord_texts()).toContain('\u202DB');
        expect(chord_texts()).toContain('\u202DHm');
    });

    it('applies presentation background and text colours, chord boxes and simplified chords', () => {
        currentLang = 'de';
        settings['presentation-background-color'] = '#112233';
        settings['presentation-text-color'] = '#AABBCC';
        settings['show-chord-boxes'] = true;
        settings['simplify-chords'] = true;
        renderWithProviders(<PresentationPreview />);

        const preview_screen = screen.getByTestId('presentation-preview-screen');
        expect(preview_screen.style.getPropertyValue('--presentation-background-color')).toBe('#112233');
        expect(preview_screen.style.getPropertyValue('--presentation-text-color')).toBe('#AABBCC');
        const songxml = document.querySelector('.songxml') as HTMLElement;
        expect(songxml).toHaveClass('showchords', 'chord-boxes');
        const chord_texts = Array.from(document.querySelectorAll('.chord-inner')).map((chord) => chord.textContent);
        expect(chord_texts).toContain('\u202DD');
        expect(chord_texts).toContain('\u202DG');
        expect(chord_texts.join(' ')).not.toContain('Dsus');
        expect(chord_texts.join(' ')).not.toContain('G/B');
    });

    it('paginates long slides with max lines and shows section headings', () => {
        settings['show-verses-separately'] = true;
        settings['presentation-max-lines'] = 2;
        settings['presentation-show-part-title'] = true;
        renderWithProviders(<PresentationPreview />);

        // English preview song has a 3-line verse (2 slides) and 4-line chorus (2 slides).
        expect(screen.getByTestId('presentation-part-title')).toHaveTextContent('Verse 1 (1/2)');
        expect(screen.getByText('1 / 4')).toBeInTheDocument();
        expect(preview_text()).toContain('O come all ye faithful');
        expect(preview_text()).not.toContain('Come and behold Him');

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(screen.getByTestId('presentation-part-title')).toHaveTextContent('Verse 1 (2/2)');
        expect(preview_text()).toContain('Come and behold Him');

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(screen.getByTestId('presentation-part-title')).toHaveTextContent('Chorus 1 (1/2)');
        expect(screen.getByText('3 / 4')).toBeInTheDocument();
    });

    it('keeps the whole song when separate slides are disabled even if slide options are saved', () => {
        settings['show-verses-separately'] = false;
        settings['presentation-max-lines'] = 2;
        settings['presentation-show-part-title'] = true;
        renderWithProviders(<PresentationPreview />);

        expect(screen.queryByTestId('presentation-part-title')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
        expect(preview_text()).toContain('O come all ye faithful');
        expect(preview_text()).toContain('come let us adore Him');
    });

    it('applies background image, brightness, blur and text shadow styles', () => {
        settings['presentation-background-type'] = 'image';
        settings['presentation-background-image'] = 'https://example.com/bg.jpg';
        settings['presentation-background-image-brightness'] = 25;
        settings['presentation-background-image-blur'] = 4;
        settings['presentation-text-shadow'] = 3;
        renderWithProviders(<PresentationPreview />);

        const preview_screen = screen.getByTestId('presentation-preview-screen');
        expect(preview_screen.style.getPropertyValue('--presentation-background-color')).toBe('transparent');
        expect(preview_screen.style.getPropertyValue('--presentation-background-image')).toContain('https://example.com/bg.jpg');
        expect(preview_screen.style.getPropertyValue('--presentation-background-image-brightness')).toBe('1.25');
        expect(preview_screen.style.getPropertyValue('--presentation-background-image-blur')).toBe('4px');
        expect(preview_screen.style.getPropertyValue('--presentation-text-shadow')).toContain('3px');
        expect(preview_screen.querySelector('.presentation-background')).toBeInTheDocument();
    });

    it('does not apply a stored background image when colour background is selected', () => {
        settings['presentation-background-type'] = 'color';
        settings['presentation-background-image'] = 'https://example.com/bg.jpg';
        renderWithProviders(<PresentationPreview />);

        const preview_screen = screen.getByTestId('presentation-preview-screen');
        expect(preview_screen.style.getPropertyValue('--presentation-background-image')).toBe('none');
    });
});
