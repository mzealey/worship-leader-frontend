import { t } from '@lingui/core/macro';
import { IconButton } from '@mui/material';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { locale_dir, useAppLang } from '../i18n';
import { song_slide_title } from '../i18n/messages';
import { presentation_css_vars } from '../presentation-style';
import { useSetting } from '../settings-store';
import { format_songxml_chords, get_song_slides, simplify_songxml_chords, songxml_to_divs, split_songxml_chords } from '../songxml-util';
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
    const [presentation_background_image] = useSetting('presentation-background-image');
    const [presentation_background_type] = useSetting('presentation-background-type');
    const [presentation_background_image_brightness] = useSetting('presentation-background-image-brightness');
    const [presentation_background_image_blur] = useSetting('presentation-background-image-blur');
    const [presentation_max_lines] = useSetting('presentation-max-lines');
    const [presentation_show_part_title] = useSetting('presentation-show-part-title');
    const [presentation_text_color] = useSetting('presentation-text-color');
    const [presentation_text_shadow] = useSetting('presentation-text-shadow');
    const [presentation_font_size] = useSetting('presentation-font-size');
    const [show_chord_boxes] = useSetting('show-chord-boxes');
    const [simplify_chords] = useSetting('simplify-chords');
    const [use_solfege] = useSetting('use-solfege');
    const [use_h_notation] = useSetting('use-h-notation');
    const [section_index, setSectionIndex] = useState(0);
    const appLang = useAppLang((state) => state.appLang);

    const preview = useMemo(() => presentation_preview_song(appLang), [appLang]);
    const max_lines = Number.isFinite(presentation_max_lines) ? presentation_max_lines : 0;
    const slides = useMemo(
        () => (show_verses_separately ? get_song_slides(preview.songxml, max_lines) : []),
        [show_verses_separately, max_lines, preview.songxml],
    );
    const active_slide_index = slides.length ? Math.min(section_index, slides.length - 1) : 0;
    const active_slide = slides[active_slide_index];
    const songxml = active_slide ? active_slide.songxml : preview.songxml;
    const show_chords = !!(display_chords && show_chords_in_presentation && /<chord>/i.test(songxml));
    const preview_html = useMemo(() => {
        const source = simplify_chords ? simplify_songxml_chords(songxml) : songxml;
        const formatted = format_songxml_chords(split_songxml_chords(source), !!use_solfege, !!use_h_notation);
        return mark_chord_sections(songxml_to_divs(formatted, !show_chords, presentation_chord_color));
    }, [songxml, show_chords, presentation_chord_color, simplify_chords, use_solfege, use_h_notation]);
    const preview_style = useMemo(
        () =>
            presentation_css_vars({
                background_color: presentation_background_type === 'image' ? 'transparent' : presentation_background_color,
                text_color: presentation_text_color,
                background_image: presentation_background_type === 'image' ? presentation_background_image : '',
                background_image_brightness: presentation_background_image_brightness,
                background_image_blur: presentation_background_image_blur,
                text_shadow: presentation_text_shadow,
                font_size: presentation_font_size,
            }) as CSSProperties,
        [
            presentation_background_color,
            presentation_text_color,
            presentation_background_image,
            presentation_background_type,
            presentation_background_image_brightness,
            presentation_background_image_blur,
            presentation_text_shadow,
            presentation_font_size,
        ],
    );

    useEffect(() => {
        setSectionIndex(0);
    }, [show_verses_separately, max_lines, presentation_show_part_title, preview.songxml]);

    return (
        <div className="presentation-preview" data-testid="presentation-preview">
            <div
                className={`presentation-preview-screen presentation-position-${presentation_position}`}
                data-testid="presentation-preview-screen"
                style={preview_style}
            >
                <div className="presentation-background" aria-hidden="true" />
                {presentation_show_part_title && active_slide ? (
                    <div className="presentation-part-title" data-testid="presentation-part-title">
                        {song_slide_title(active_slide)}
                    </div>
                ) : null}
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
                    dangerouslySetInnerHTML={{ __html: preview_html }}
                />
            </div>
            {slides.length > 1 ? (
                <div className="presentation-preview-controls">
                    <IconButton
                        size="small"
                        onClick={() => setSectionIndex(active_slide_index - 1)}
                        disabled={active_slide_index <= 0}
                        aria-label={t`Previous`}
                        title={t`Previous`}
                    >
                        <Icon.Prev />
                    </IconButton>
                    <span className="presentation-preview-section" dir="ltr">
                        {active_slide_index + 1} / {slides.length}
                    </span>
                    <IconButton
                        size="small"
                        onClick={() => setSectionIndex(active_slide_index + 1)}
                        disabled={active_slide_index >= slides.length - 1}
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
