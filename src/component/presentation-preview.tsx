import { t } from '@lingui/core/macro';
import { IconButton } from '@mui/material';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { locale_dir, useAppLang } from '../i18n';
import { useSetting } from '../settings-store';
import { simplify_songxml_chords, songxml_to_divs, split_songxml_sections } from '../songxml-util';
import * as Icon from './icons';
import { presentation_preview_song } from './presentation-preview-songs';

function mark_chord_sections(html: string): string {
    return html.replace(/<div class="(verse|chorus|bridge|prechorus)">([\s\S]*?)<\/div>/g, (match, section: string, inner: string) =>
        inner.includes('class="chord"') ? `<div class="${section} has-chords">${inner}</div>` : match,
    );
}

export function PresentationPreview() {
    const [display_chords] = useSetting('display-chords');
    const [show_chords_in_presentation] = useSetting('show-chords-in-presentation');
    const [show_verses_separately] = useSetting('show-verses-separately');
    const [presentation_position] = useSetting('presentation-position');
    const [presentation_chord_color] = useSetting('presentation-chord-color');
    const [presentation_background_color] = useSetting('presentation-background-color');
    const [presentation_text_color] = useSetting('presentation-text-color');
    const [show_chord_boxes] = useSetting('show-chord-boxes');
    const [simplify_chords] = useSetting('simplify-chords');
    const [chord_font_size] = useSetting('chord-font-size');
    const [section_index, setSectionIndex] = useState(0);
    const appLang = useAppLang((state) => state.appLang);

    const preview = useMemo(() => presentation_preview_song(appLang), [appLang]);
    const sections = useMemo(() => split_songxml_sections(preview.songxml), [preview.songxml]);
    const active_section_index = sections.length ? Math.min(section_index, sections.length - 1) : 0;
    const songxml = show_verses_separately && sections.length > 1 ? sections[active_section_index] : preview.songxml;
    const show_chords = !!(display_chords && show_chords_in_presentation && /<chord>/i.test(songxml));
    const chord_scale = (Number.isFinite(chord_font_size) ? chord_font_size : 100) / 100;
    const preview_html = useMemo(() => {
        const source = simplify_chords ? simplify_songxml_chords(songxml) : songxml;
        return mark_chord_sections(songxml_to_divs(source, !show_chords, presentation_chord_color));
    }, [songxml, show_chords, presentation_chord_color, simplify_chords]);

    useEffect(() => {
        setSectionIndex(0);
    }, [show_verses_separately, preview.songxml]);

    return (
        <div className="presentation-preview" data-testid="presentation-preview">
            <div
                className={`presentation-preview-screen presentation-position-${presentation_position}`}
                data-testid="presentation-preview-screen"
                style={
                    {
                        '--presentation-background-color': presentation_background_color,
                        '--presentation-text-color': presentation_text_color,
                    } as CSSProperties
                }
            >
                <div
                    className={[
                        'songxml',
                        'presentation',
                        'presentationNormalLang',
                        show_chords && 'showchords',
                        show_chords && show_chord_boxes && 'chord-boxes',
                        show_chords && show_chords_in_presentation && 'presentation-show-chords',
                    ]
                        .filter(Boolean)
                        .join(' ')}
                    lang={preview.lang}
                    dir={locale_dir(preview.lang)}
                    style={{ '--chord-font-scale': chord_scale } as CSSProperties}
                    dangerouslySetInnerHTML={{ __html: preview_html }}
                />
            </div>
            {show_verses_separately && sections.length > 1 ? (
                <div className="presentation-preview-controls">
                    <IconButton
                        size="small"
                        onClick={() => setSectionIndex(active_section_index - 1)}
                        disabled={active_section_index <= 0}
                        aria-label={t`Previous`}
                        title={t`Previous`}
                    >
                        <Icon.Prev />
                    </IconButton>
                    <span className="presentation-preview-section" dir="ltr">
                        {active_section_index + 1} / {sections.length}
                    </span>
                    <IconButton
                        size="small"
                        onClick={() => setSectionIndex(active_section_index + 1)}
                        disabled={active_section_index >= sections.length - 1}
                        aria-label={t`Next`}
                        title={t`Next`}
                    >
                        <Icon.Next />
                    </IconButton>
                </div>
            ) : null}
        </div>
    );
}
