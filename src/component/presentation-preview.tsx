import { t } from '@lingui/core/macro';
import { IconButton } from '@mui/material';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useSetting } from '../settings-store';
import { songxml_to_divs, split_songxml_sections } from '../songxml-util';
import * as Icon from './icons';

const PRESENTATION_PREVIEW_SONG =
    '<verse><chord>G</chord>Amazing grace, how <chord>C</chord>sweet the sound<br />That <chord>G</chord>saved a wretch like <chord>D</chord>me</verse>' +
    '<chorus><chord>G</chord>I once was <chord>C</chord>lost, but <chord>G</chord>now am found<br /><chord>Em</chord>Was blind, but <chord>D</chord>now I <chord>G</chord>see</chorus>';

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
    const [chord_font_size] = useSetting('chord-font-size');
    const [section_index, setSectionIndex] = useState(0);

    const sections = useMemo(() => split_songxml_sections(PRESENTATION_PREVIEW_SONG), []);
    const active_section_index = sections.length ? Math.min(section_index, sections.length - 1) : 0;
    const songxml = show_verses_separately && sections.length > 1 ? sections[active_section_index] : PRESENTATION_PREVIEW_SONG;
    const show_chords = !!(display_chords && show_chords_in_presentation && /<chord>/i.test(songxml));
    const chord_scale = (Number.isFinite(chord_font_size) ? chord_font_size : 100) / 100;
    const preview_html = useMemo(
        () => mark_chord_sections(songxml_to_divs(songxml, !show_chords, presentation_chord_color)),
        [songxml, show_chords, presentation_chord_color],
    );

    useEffect(() => {
        setSectionIndex(0);
    }, [show_verses_separately]);

    return (
        <div className="presentation-preview" data-testid="presentation-preview">
            <div className={`presentation-preview-screen presentation-position-${presentation_position}`} data-testid="presentation-preview-screen">
                <div
                    className={[
                        'songxml',
                        'presentation',
                        'presentationNormalLang',
                        show_chords && 'showchords',
                        show_chords && show_chords_in_presentation && 'presentation-show-chords',
                    ]
                        .filter(Boolean)
                        .join(' ')}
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
