import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { songxml_to_divs } from '../../src/songxml-util';
import { TransposeDetails } from '../../src/transpose-details';
import { createI18nMock } from '../helpers/mocks/i18n';

let SongXMLDisplay: typeof import('../../src/component/songxml').SongXMLDisplay;

describe('SongXMLDisplay chord escaping', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (setting: string) => {
                const defaults: Record<string, any> = {
                    'display-chords': true,
                    'show-fingering': false,
                    'song-zoom': 140,
                    'chord-font-size': 100,
                    'chord-color': '#000000',
                    'observe-copyright': false,
                    'use-solfege': false,
                };
                return [defaults[setting], vi.fn()];
            },
        }));
        vi.doMock('../../src/songxml-util', () => ({
            songxml_to_divs,
            format_html_chords: vi.fn(),
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            on_resize: vi.fn(() => ({ unsubscribe: vi.fn() })),
        }));

        const mod = await import('../../src/component/songxml');
        SongXMLDisplay = mod.SongXMLDisplay;
    });

    it('renders HTML-significant chord text without crashing', () => {
        const song = {
            id: 39056,
            title: 'Al mundo paz',
            lang: 'es',
            songkey: 'Eb',
            songxml: '<verse><chord>E&amp;</chord>Al <chord>-></chord>mun<chord>B&amp;</chord>do</verse>',
        } as any;

        render(<SongXMLDisplay song={song} transpose={new TransposeDetails(song)} />);

        const chords = Array.from(document.querySelectorAll('.chord')) as HTMLElement[];
        expect(chords).toHaveLength(3);
        expect(chords[0].dataset.chord).toBe('E&');
        expect(chords[0].children[0].textContent).toBe('\u202DE\u266D');
        expect(chords[1].dataset.chord).toBe('->');
        expect(chords[1].dataset.cur_chord).toBe('->');
        expect(chords[1].children[0].textContent).toBe('\u202D->');
        expect(chords[2].dataset.chord).toBe('B&');
        expect(chords[2].children[0].textContent).toBe('\u202DB\u266D');
    });
});
