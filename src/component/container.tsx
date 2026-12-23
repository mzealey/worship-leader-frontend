import { t } from '@lingui/core/macro';
import { Button, ButtonGroup } from '@mui/material';
import clsx from 'clsx';
import type { ComponentType } from 'react';
import { Fragment, lazy, Suspense, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { create } from 'zustand';
import { match_media_watcher } from '../globals';

import { useIsPlayerMode } from '../app-mode';
import { usePagePadding } from '../page-padding';
import { usePlayerStore } from '../player-store';
import * as Icon from './icons';
import { Link } from './router-link';
import { Theme } from './theme';

import type { SvgIconProps } from '@mui/material/SvgIcon';

export interface LastButtonHandler {
    icon: ComponentType<SvgIconProps>;
    title: () => string;
    to: string;
}

interface LastButtonHandlerStore {
    handler: LastButtonHandler | undefined;
    set: (newState: LastButtonHandler | undefined) => void;
}

export const useLastButtonHandler = create<LastButtonHandlerStore>((set) => ({
    handler: undefined,
    set: (handler) => set({ handler }),
}));

const MOBILE_BOTTOM_HEIGHT = 50;
const PLAYER_BAR_HEIGHT = 86;
const PLAYER_BOTTOM_HEIGHT = MOBILE_BOTTOM_HEIGHT + PLAYER_BAR_HEIGHT;
const DESKTOP_HEADER_HEIGHT = 60;
const MOBILE_MEDIA_QUERY = '(max-width: 599.95px)';
const LazyPlayerBar = lazy(() => import('./player-bar').then((m) => ({ default: m.PlayerBar })));

interface TopButtonProps extends Omit<React.ComponentProps<typeof Button>, 'component'> {
    children: React.ReactNode;
    to: string;
}

function TopButton({ children, to, ...props }: TopButtonProps) {
    const location = useLocation();
    const buttonProps: Partial<React.ComponentProps<typeof Button>> = { ...props };
    if (location.pathname == to) {
        buttonProps.variant = 'contained';
        buttonProps.color = 'primary';
    }
    return (
        <Button nativeButton={false} component={Link} to={to} className="top-button" {...buttonProps}>
            {children}
        </Button>
    );
}

interface BottomButtonProps extends Omit<React.ComponentProps<typeof Button>, 'component'> {
    to: string;
    icon: ComponentType<SvgIconProps>;
    scaleSize?: number;
    title?: string;
}

function BottomButton({ to, icon: ThisIcon, scaleSize = 1, title, ...props }: BottomButtonProps) {
    const location = useLocation();
    const isActive = location.pathname == to || (to === '/set-list' && location.pathname.startsWith('/set-view/'));
    const style = { '--icon-scale': scaleSize } as React.CSSProperties;

    return (
        <Button
            nativeButton={false}
            component={Link}
            to={to}
            title={title}
            aria-label={title}
            className={clsx('bottom-button', isActive && 'active')}
            style={style}
            {...props}
        >
            <ThisIcon className="bottom-icon" />
        </Button>
    );
}

// External props that can be passed from outside
export interface PagesContainerProps {
    children?: React.ReactNode;
}

export function PagesContainer({ children }: PagesContainerProps) {
    const { handler: lastButtonHandler } = useLastButtonHandler();
    const isPlayer = useIsPlayerMode();
    const current_track = usePlayerStore((state) => state.current);
    const show_player_bar = isPlayer && !!current_track;

    const [desktop_mode, setDesktopMode] = useState(false);

    useEffect(() => {
        if (isPlayer) void usePlayerStore.getState().restoreLastPlayed();
    }, [isPlayer]);

    const resetPagePadding = usePagePadding((s) => s.reset);
    useEffect(() => {
        const watcher = match_media_watcher(MOBILE_MEDIA_QUERY, (e: MediaQueryListEvent | MediaQueryList) => {
            setDesktopMode(!e.matches);
            if (isPlayer) resetPagePadding({ bottom: show_player_bar ? PLAYER_BOTTOM_HEIGHT : MOBILE_BOTTOM_HEIGHT });
            else resetPagePadding(e.matches ? { bottom: MOBILE_BOTTOM_HEIGHT } : { top: DESKTOP_HEADER_HEIGHT });
        });

        return watcher?.unsubscribe;
    }, [resetPagePadding, isPlayer, show_player_bar]);

    return (
        <div className={clsx('pages-container', isPlayer && 'player-mode')}>
            {desktop_mode && !isPlayer ? (
                <Fragment>
                    <header className="desktop-header">
                        <Link to="/" className="desktop-logo" aria-label={t`Song list`}>
                            <Icon.Logo color="primary" />
                        </Link>
                        <div className="desktop-nav">
                            <Theme section="Top">
                                <TopButton to="/" startIcon={<Icon.List />}>
                                    {t`Song list`}
                                </TopButton>
                                <TopButton to="/set-list" startIcon={<Icon.Set />}>
                                    {t`Set List`}
                                </TopButton>
                                <TopButton to="/tuner" startIcon={<Icon.Tuner />}>
                                    {t`Tuner`}
                                </TopButton>
                                <TopButton to="/settings" startIcon={<Icon.Settings />}>
                                    {t`Settings`}
                                </TopButton>
                                <TopButton to="/add-song" startIcon={<Icon.NewSong />}>
                                    {t`Submit New Song`}
                                </TopButton>
                            </Theme>
                        </div>
                    </header>
                    <div className="desktop-header-spacer" />
                </Fragment>
            ) : null}

            {/* preact bug requires div wrap here otherwise padding can go before it */}
            <div>{children}</div>

            {isPlayer ? (
                <Fragment>
                    <div className={clsx('mobile-bottom-spacer', show_player_bar && 'player-bottom-spacer')} />
                    {show_player_bar ? (
                        <Suspense fallback={null}>
                            <LazyPlayerBar />
                        </Suspense>
                    ) : null}
                    <nav className="mobile-bottom-nav player-bottom-nav" aria-label={t`Main navigation`}>
                        <Theme section="Bottom">
                            <ButtonGroup fullWidth variant="contained" color="primary" className="mobile-bottom-buttons">
                                <BottomButton to="/set-list" title={t`Playlists`} icon={Icon.SetList} />
                                <BottomButton to="/" title={t`Search`} scaleSize={1.6} icon={Icon.Logo} />
                                <BottomButton to="/settings" title={t`Settings`} icon={Icon.Settings} />
                            </ButtonGroup>
                        </Theme>
                    </nav>
                </Fragment>
            ) : !desktop_mode ? (
                <Fragment>
                    <div className="mobile-bottom-spacer" />
                    <nav className="mobile-bottom-nav">
                        <Theme section="Bottom">
                            <ButtonGroup fullWidth variant="contained" color="primary" className="mobile-bottom-buttons">
                                <BottomButton to="/set-list" title={t`Set List`} icon={Icon.Set} />
                                <BottomButton to="/tuner" title={t`Tuner`} icon={Icon.Tuner} />
                                <BottomButton to="/" title={t`Home`} scaleSize={1.6} icon={Icon.Logo} />
                                <BottomButton
                                    to={lastButtonHandler?.to || '/add-song'}
                                    title={lastButtonHandler ? lastButtonHandler.title() : t`Submit New Song`}
                                    icon={lastButtonHandler?.icon || Icon.NewSong}
                                />
                                <BottomButton to="/settings" title={t`Settings`} icon={Icon.Settings} />
                            </ButtonGroup>
                        </Theme>
                    </nav>
                </Fragment>
            ) : null}
        </div>
    );
}
