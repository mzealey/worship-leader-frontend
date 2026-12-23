import { t } from '@lingui/core/macro';
import { AppBar, IconButton, Toolbar, Typography } from '@mui/material';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useSetting } from '../settings-store';
import * as Icon from './icons';

const load_top_bar_popover = () => import('./top-bar-popover');
const LazyTopBarPopover = lazy(() => load_top_bar_popover().then((m) => ({ default: m.TopBarPopover })));

interface MenuButtonProps {
    children?: ReactNode;
}

function MenuButton({ children }: MenuButtonProps) {
    const [show, setShow] = useState(false);
    const [anchorEl, setAnchorEl] = useState<Element | null>(null);

    const on_click = (event: React.MouseEvent) => {
        void load_top_bar_popover();
        setShow(!show);
        setAnchorEl(event.currentTarget);
    };

    const hide = () => setShow(false);
    const prefetch = () => {
        void load_top_bar_popover();
    };

    // NOTE: Please make sure that any dialog showing code is handled
    // outside of this so we don't have to keep it mounted all the time
    return (
        <Fragment>
            <IconButton onClick={on_click} onPointerEnter={prefetch} onFocus={prefetch} aria-label={t`Menu`} title={t`Menu`}>
                <Icon.Menu />
            </IconButton>

            {show ? (
                <Suspense fallback={null}>
                    <LazyTopBarPopover open={show} anchorEl={anchorEl} onClose={hide}>
                        {children}
                    </LazyTopBarPopover>
                </Suspense>
            ) : null}
        </Fragment>
    );
}

interface TopBarProps {
    noMenu?: boolean;
    noSpacer?: boolean;
    className?: string;
    menuOnly?: ReactNode;
    before?: ReactNode;
    documentTitle?: string;
    title?: ReactNode | string;
    children?: ReactNode;
    style?: React.CSSProperties;
}

export function TopBar({ style, noMenu, noSpacer, className, menuOnly, before, documentTitle, title, children }: TopBarProps) {
    const [hide_toolbar_btn] = useSetting('hide-toolbar-btn');
    const toolbarRef = useRef<HTMLDivElement | null>(null);
    const actionsRef = useRef<HTMLDivElement | null>(null);
    const [actions_collapsed, set_actions_collapsed] = useState(false);

    const doc_title = documentTitle || (typeof title === 'string' ? title : '') || '';

    useEffect(() => {
        document.title = (doc_title ? `${doc_title} - ` : '') + t`Worship Leader`;
    }, [doc_title]);

    useEffect(() => {
        document.documentElement.classList.toggle('no-header-btn-text', !!hide_toolbar_btn);
    }, [hide_toolbar_btn]);

    const has_menu_only = !!menuOnly;
    const measure_actions = () => {
        const toolbar = toolbarRef.current;
        const actions = actionsRef.current;
        if (noMenu || !toolbar || !actions) {
            set_actions_collapsed(false);
            return;
        }
        const appbar = toolbar.parentElement;
        const appbar_width = appbar?.getBoundingClientRect().width ?? toolbar.getBoundingClientRect().width;
        const before_width = toolbar.querySelector<HTMLElement>('.topbar-before')?.getBoundingClientRect().width ?? 0;
        const actions_width = actions.getBoundingClientRect().width || actions.scrollWidth;
        const padding_left = parseFloat(getComputedStyle(toolbar).paddingLeft) || 0;
        const right_padding = has_menu_only ? 50 : window.matchMedia?.('(min-width: 600px)').matches ? 24 : 16;
        const required_width = before_width + 16 + actions_width;
        const available_width = appbar_width - padding_left - right_padding;
        set_actions_collapsed(required_width > available_width + 0.5);
    };

    // Measure after every render so changes to the title, actions or icon-only
    // setting immediately reflect whether the options still fit.
    useLayoutEffect(() => {
        measure_actions();
    });

    useEffect(() => {
        const toolbar = toolbarRef.current;
        const appbar = toolbar?.parentElement;
        window.addEventListener('resize', measure_actions);
        let observer: ResizeObserver | undefined;
        if (typeof ResizeObserver !== 'undefined' && appbar) {
            observer = new ResizeObserver(() => measure_actions());
            observer.observe(appbar);
            if (toolbar) observer.observe(toolbar);
        }
        return () => {
            window.removeEventListener('resize', measure_actions);
            observer?.disconnect();
        };
    });

    const show_menu = !noMenu && (has_menu_only || (!!children && actions_collapsed));
    const has_content = !!before || !!title || !!children || show_menu;

    return (
        <div className="topbar">
            {has_content ? (
                <AppBar color="default" elevation={0} position={noSpacer ? 'static' : undefined} className={clsx('app-topbar', className)} style={style}>
                    <Toolbar
                        ref={toolbarRef}
                        disableGutters={true}
                        className={clsx('topbar-toolbar', show_menu ? 'has-menu' : 'no-menu', !before && 'no-before')}
                    >
                        <div className="topbar-before">
                            {before}

                            {!!title && (
                                <Typography component="h6" variant="inherit" className="topbar-title">
                                    {title}
                                </Typography>
                            )}
                        </div>

                        <div className="topbar-spacer" />
                        {children ? (
                            <div ref={actionsRef} className={clsx('topbar-actions', actions_collapsed && 'is-collapsed')}>
                                {children}
                            </div>
                        ) : null}
                    </Toolbar>
                    {show_menu ? (
                        <div className="topbar-menu">
                            <MenuButton>
                                {children}
                                {menuOnly}
                            </MenuButton>
                        </div>
                    ) : null}
                </AppBar>
            ) : null}
            {has_content && !noSpacer ? <Toolbar /> : null}
        </div>
    );
}
