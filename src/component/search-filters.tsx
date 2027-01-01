import { t } from '@lingui/core/macro';
import { Button, ButtonGroup, FormControl, InputBase, NativeSelect } from '@mui/material';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useIsPlayerMode } from '../app-mode';
import { convert_chord_notation, normalize_songkey } from '../chord-notation-util';
import { TristateCheckbox } from '../component/tristate-checkbox';
import * as DBFns from '../db';
import { useSearchStore } from '../db-search';
import { get_db_chosen_langs } from '../db/common';
import { lang_name, sorted_language_codes, useAppLang } from '../i18n';

import type { DBLangCode } from '../lang-types';
import { get_meta_db, type MetaDb } from '../meta-db';
import { useSetting } from '../settings-store';
import { Transpose } from '../transpose';
import * as Icon from './icons';

const LazyPageSourceSelect = lazy(() => import('../page/source-select').then((m) => ({ default: m.PageSourceSelect })));
const LazyPageTagSelect = lazy(() => import('../page/tag_select').then((m) => ({ default: m.PageTagSelect })));
const LazyPageAlbumSelect = lazy(() => import('../page/album_select').then((m) => ({ default: m.PageAlbumSelect })));
const LazyPageLanguageSelect = lazy(() => import('../page/language_select').then((m) => ({ default: m.PageLanguageSelect })));
const LazyDialogDbLangs = lazy(() => import('../page/db-langs').then((m) => ({ default: m.DialogDbLangs })));

type SourceInfo = {
    id: number;
    name: string;
};

const FilterGridItem = ({ children }: { children: ReactNode; thin?: boolean }) => <div className="filter-item">{children}</div>;

const FilterSelect = (props: React.ComponentProps<typeof NativeSelect>) => (
    <FormControl fullWidth className={clsx('filter-select', props.className)}>
        <NativeSelect input={<InputBase />} {...props} />
    </FormControl>
);

const LanguageFilterButton = ({ text, hasSelection, onOpen, onClear }: { text: string; hasSelection: boolean; onOpen: () => void; onClear: () => void }) => (
    <ButtonGroup variant="text" className="tags-group language-group">
        <Button title={t`Choose Song Languages`} aria-label={t`Choose Song Languages`} className={clsx(hasSelection && 'has-selection')} onClick={onOpen}>
            {text}
        </Button>
        {hasSelection ? (
            <Button aria-label={t`Clear text`} title={t`Clear text`} className="tags-clear" onClick={onClear}>
                <Icon.Clear />
            </Button>
        ) : null}
    </ButtonGroup>
);

const TagsButtonGroup = ({
    text,
    hasSelection,
    onOpen,
    onClear,
    dialog,
}: {
    text: ReactNode;
    hasSelection: boolean;
    onOpen: () => void;
    onClear: () => void;
    dialog: ReactNode;
}) => {
    return (
        <>
            <ButtonGroup variant="text" className="tags-group">
                <Button onClick={onOpen}>{text}</Button>
                {hasSelection ? (
                    <Button aria-label={t`Clear text`} title={t`Clear text`} className="tags-clear" onClick={onClear}>
                        <Icon.Clear />
                    </Button>
                ) : null}
            </ButtonGroup>
            {dialog}
        </>
    );
};

// Define the props that can be passed to SearchFilters from outside
export interface SearchFiltersProps {
    onClose?: () => void;
    thin?: boolean;
}

// Keys are taken from the transpose engine in Western notation. Values stay
// canonical while labels are converted for the H notation setting.
const trans = new Transpose();
const SONGKEY_OPTIONS = trans.keys.filter((key) => !key.hidden).flatMap((key) => [key.name, `${key.name}m`]);

function SongKeySelect({ value, onChange }: { value?: string; onChange: (value?: string) => void }) {
    const [use_h_notation] = useSetting('use-h-notation');
    const selected_key = normalize_songkey(value || '');
    const options = selected_key && !SONGKEY_OPTIONS.includes(selected_key) ? [selected_key, ...SONGKEY_OPTIONS] : SONGKEY_OPTIONS;

    return (
        <FilterSelect
            fullWidth
            title={t`Select Key`}
            value={selected_key}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value || undefined)}
        >
            <option value="">{t`Select Key`}</option>
            {options.map((key) => (
                <option key={key} value={key}>
                    {convert_chord_notation(key, !!use_h_notation)}
                </option>
            ))}
        </FilterSelect>
    );
}

export function SearchFilters(props: SearchFiltersProps) {
    const { thin } = props;

    const { appLang } = useAppLang();
    const isPlayer = useIsPlayerMode();

    const sources = useSearchStore((state) => state.sources);
    const tags = useSearchStore((state) => state.tags);
    const filters = useSearchStore((state) => state.filters);

    const [db_type, setDbType] = useState<string | undefined>(undefined);
    const [source_list, setSourceList] = useState<SourceInfo[] | undefined>(undefined);
    const [meta_db, setMetaDb] = useState<MetaDb | undefined>(undefined);
    const [show_tag_selector, setShowTagSelector] = useState(false);
    const [show_source_selector, setShowSourceSelector] = useState(false);
    const [show_album_selector, setShowAlbumSelector] = useState(false);
    const [show_language_selector, setShowLanguageSelector] = useState(false);
    const [show_more_langs, setShowMoreLangs] = useState(false);
    const [chosen_langs, setChosenLangs] = useState<DBLangCode[]>(() => get_db_chosen_langs([]));
    const [albums, setAlbums] = useState<Array<{ id: number; title: string; lang?: string }>>([]);

    const refresh_langs = async (): Promise<void> => {
        const db = await DBFns.DB;
        setDbType(db.type());
        setChosenLangs(get_db_chosen_langs([]));
    };

    useEffect(() => {
        refresh_langs();
        const listener = DBFns.on_db_languages_update.subscribe(() => refresh_langs());
        DBFns.DB.then((db) => db.get_song_sources()).then((list) => setSourceList(list as SourceInfo[]));
        if (appLang) get_meta_db().then((meta: MetaDb) => setMetaDb(meta));
        if (isPlayer) {
            DBFns.DB.then((db) => (typeof db.get_albums === 'function' ? db.get_albums() : Promise.resolve([])))
                .then((list) => setAlbums(list || []))
                .catch(() => setAlbums([]));
        }

        return () => listener.unsubscribe();
    }, [isPlayer, appLang]);

    const resetSources = () => useSearchStore.getState().resetSourceFilter();
    const resetTags = () => useSearchStore.getState().resetTagFilter();
    const updateFilter = useSearchStore.getState().setFilters;

    const db_langs_dialog = show_more_langs ? (
        <Suspense fallback={null}>
            <LazyDialogDbLangs
                onClose={() => {
                    setShowMoreLangs(false);
                    void refresh_langs();
                }}
            />
        </Suspense>
    ) : null;

    const sorted_langs = sorted_language_codes(chosen_langs);
    const selected_language = filters.lang && filters.lang !== 'all' ? lang_name(filters.lang) : t`All Languages`;
    const has_language_selection = !!filters.lang && filters.lang !== 'all';

    const language_selector_dialog = show_language_selector ? (
        <div className="theme-base-dialog">
            <Suspense fallback={null}>
                <LazyPageLanguageSelect
                    value={filters.lang}
                    languages={sorted_langs}
                    onClose={() => setShowLanguageSelector(false)}
                    onSelect={(lang) => {
                        updateFilter({ lang });
                        setShowLanguageSelector(false);
                    }}
                    onEnableMoreLanguages={() => setShowMoreLangs(true)}
                />
            </Suspense>
        </div>
    ) : null;

    let sources_text, tags_text;
    if (source_list && Object.keys(sources).length > 0) {
        const sourceIds = new Set(Object.keys(sources).map((id) => Number(id)));
        sources_text = source_list
            .filter((source) => sourceIds.has(source.id))
            .map((source) => source.name)
            .join(', ');
    }

    if (meta_db && appLang) {
        const tagIds = Object.keys(tags);
        if (tagIds.length > 0) {
            const { tag_mappings, tags: metaTags } = meta_db;
            tags_text = tagIds
                .map((tag_id) => tag_mappings[tag_id]?.tag_code)
                .filter((tag_code): tag_code is string => !!tag_code)
                .map((tag_code) => metaTags[tag_code]?.[appLang] ?? '')
                .filter((name): name is string => !!name)
                .join(', ');
        }
    }

    if (isPlayer) {
        const selected_album_ids = filters.album_id ? filters.album_id.split(',') : [];
        const selected_album_title = albums
            .filter((album) => selected_album_ids.includes(String(album.id)))
            .map((album) => album.title)
            .join(', ');

        return (
            <div className={clsx('search-filters', 'player-search-filters', thin && 'thin')}>
                <FilterGridItem thin={thin}>
                    <LanguageFilterButton
                        text={selected_language}
                        hasSelection={has_language_selection}
                        onOpen={() => setShowLanguageSelector(true)}
                        onClear={() => updateFilter({ lang: 'all' })}
                    />
                </FilterGridItem>
                <FilterGridItem thin={thin}>
                    <TagsButtonGroup
                        text={
                            <>
                                {t`Tags`}
                                {tags_text ? `: ${tags_text}` : null}
                            </>
                        }
                        hasSelection={Object.keys(tags).length > 0}
                        onOpen={() => setShowTagSelector(true)}
                        onClear={() => resetTags()}
                        dialog={
                            show_tag_selector ? (
                                <div className="theme-base-dialog">
                                    <Suspense fallback={null}>
                                        <LazyPageTagSelect onClose={() => setShowTagSelector(false)} />
                                    </Suspense>
                                </div>
                            ) : null
                        }
                    />
                </FilterGridItem>
                <FilterGridItem thin={thin}>
                    <TagsButtonGroup
                        text={
                            <>
                                {t`Album`}
                                {selected_album_title ? `: ${selected_album_title}` : null}
                            </>
                        }
                        hasSelection={selected_album_ids.length > 0}
                        onOpen={() => setShowAlbumSelector(true)}
                        onClear={() => updateFilter({ album_id: undefined })}
                        dialog={
                            show_album_selector ? (
                                <div className="theme-base-dialog">
                                    <Suspense fallback={null}>
                                        <LazyPageAlbumSelect onClose={() => setShowAlbumSelector(false)} />
                                    </Suspense>
                                </div>
                            ) : null
                        }
                    />
                </FilterGridItem>
                {language_selector_dialog}
                {db_langs_dialog}
            </div>
        );
    }

    return (
        <div className={clsx('search-filters', thin && 'thin')}>
            <FilterGridItem thin={thin}>
                <FilterSelect
                    title={t`Sort Order: Default`}
                    value={filters.order_by}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                        updateFilter({ order_by: e.target.value });
                    }}
                >
                    <option value="default">{t`Sort Order: Default`}</option>
                    <option value="real_song_usage desc">{t`Most Popular`}</option>
                    <option value="sort_title asc">{t`Title`}</option>
                    <option value="sort_title desc">{t`Title, Backwards`}</option>
                    <option value="rating desc">{t`Highest Rated`}</option>
                    <option value="songs.id desc">{t`Most Recently Added`}</option>
                    <option value="song_ts desc">{t`Most Recently Updated`}</option>
                    <option value="song_source.number asc">{t`Song Number`}</option>
                    <option value="year desc">{t`Year written`}</option>
                    {db_type == 'offline' && <option value="usage_stat.last_view desc">{t`Most Recently Viewed By Me`}</option>}
                    {db_type == 'offline' && <option value="usage_stat.total_views desc">{t`Most Viewed By Me`}</option>}
                </FilterSelect>
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <LanguageFilterButton
                    text={selected_language}
                    hasSelection={has_language_selection}
                    onOpen={() => setShowLanguageSelector(true)}
                    onClear={() => updateFilter({ lang: 'all' })}
                />
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <TagsButtonGroup
                    text={
                        <>
                            {t`Tags`}
                            {tags_text ? `: ${tags_text}` : null}
                        </>
                    }
                    hasSelection={Object.keys(tags).length > 0}
                    onOpen={() => setShowTagSelector(true)}
                    onClear={() => resetTags()}
                    dialog={
                        show_tag_selector ? (
                            <div className="theme-base-dialog">
                                <Suspense fallback={null}>
                                    <LazyPageTagSelect onClose={() => setShowTagSelector(false)} />
                                </Suspense>
                            </div>
                        ) : null
                    }
                />
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <TagsButtonGroup
                    text={
                        <>
                            {t`Choose Song Books`}
                            {sources_text ? `: ${sources_text}` : null}
                        </>
                    }
                    hasSelection={Object.keys(sources).length > 0}
                    onOpen={() => setShowSourceSelector(true)}
                    onClear={() => resetSources()}
                    dialog={
                        show_source_selector ? (
                            <div>
                                <Suspense fallback={null}>
                                    <LazyPageSourceSelect onClose={() => setShowSourceSelector(false)} />
                                </Suspense>
                            </div>
                        ) : null
                    }
                />
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <SongKeySelect value={filters.songkey} onChange={(v?: string) => updateFilter({ songkey: v })} />
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <TristateCheckbox state={filters.has_mp3} onChange={(state?: 1 | 0) => updateFilter({ has_mp3: state })}>
                    {t`Song Recordings`} <Icon.SymbolHasMP3 />
                </TristateCheckbox>
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <TristateCheckbox state={filters.has_chord} onChange={(state?: 1 | 0) => updateFilter({ has_chord: state })}>
                    {t`Chords`} <Icon.SymbolHasChord />
                </TristateCheckbox>
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <TristateCheckbox state={filters.has_sheet} onChange={(state?: 1 | 0) => updateFilter({ has_sheet: state })}>
                    {t`Sheet Music`} <Icon.SymbolHasSheet />
                </TristateCheckbox>
            </FilterGridItem>
            <FilterGridItem thin={thin}>
                <TristateCheckbox state={filters.is_original} onChange={(state?: 1 | 0) => updateFilter({ is_original: state })}>
                    {t`Not a translation`} <Icon.SymbolOriginal />
                </TristateCheckbox>
            </FilterGridItem>
            {db_type == 'offline' && (
                <FilterGridItem thin={thin}>
                    <TristateCheckbox state={filters.favourite} onChange={(state?: 0 | 1) => updateFilter({ favourite: state })}>
                        {t`Favourites Only`} <Icon.SymbolFavourite className="favourite-heart" />
                    </TristateCheckbox>
                </FilterGridItem>
            )}
            {language_selector_dialog}
            {db_langs_dialog}
        </div>
    );
}
