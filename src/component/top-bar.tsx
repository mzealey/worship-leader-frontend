import { t } from '@lingui/core/macro';
import { AppBar, IconButton, Toolbar, Typography } from '@mui/material';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Children, Fragment, isValidElement, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import * as Icon from './icons';
import { ReturnToOldVersionLink } from './return-to-old-version-link';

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
    /**
     * Optional ordered sections for the overflow menu, expressed as item keys.
     * Items are the children passed to TopBar plus menuOnly entries, and a
     * divider is rendered between non-empty sections.
     */
    menuSections?: string[][];
    before?: ReactNode;
    documentTitle?: string;
    title?: ReactNode | string;
    children?: ReactNode;
    style?: React.CSSProperties;
}

function flatten_children(children: ReactNode): ReactNode[] {
    const result: ReactNode[] = [];
    Children.forEach(children, (child) => {
        if (isValidElement(child) && child.type === Fragment) {
            result.push(...flatten_children((child.props as { children?: ReactNode }).children));
        } else if (child !== null && child !== undefined && typeof child !== 'boolean') {
            result.push(child);
        }
    });
    return result;
}

export function TopBar({ style, noMenu, noSpacer, className, menuOnly, menuSections, before, documentTitle, title, children }: TopBarProps) {
    const toolbarRef = useRef<HTMLDivElement | null>(null);
    const actionsRef = useRef<HTMLDivElement | null>(null);
    const items = useMemo(() => Children.toArray(flatten_children(children)), [children]);
    const menu_only_items = useMemo(() => flatten_children(menuOnly), [menuOnly]);
    const [visible_count, set_visible_count] = useState(items.length);

    const doc_title = documentTitle || (typeof title === 'string' ? title : '') || '';

    useEffect(() => {
        document.title = (doc_title ? `${doc_title} - ` : '') + t`Worship Leader`;
    }, [doc_title]);

    const has_menu_only = !!menuOnly || !!menuSections;
    const measure_actions = () => {
        const toolbar = toolbarRef.current;
        const actions = actionsRef.current;
        if (noMenu || !toolbar || !actions) {
            set_visible_count(items.length);
            return;
        }
        const appbar = toolbar.parentElement;
        const appbar_width = appbar?.getBoundingClientRect().width ?? toolbar.getBoundingClientRect().width;
        // In environments without layout (e.g. jsdom) there is nothing reliable to measure.
        if (!appbar_width) {
            set_visible_count(items.length);
            return;
        }
        const before_el = toolbar.querySelector<HTMLElement>('.topbar-before');
        const title_el = before_el?.querySelector<HTMLElement>('.topbar-title');
        const title_rect_width = title_el?.getBoundingClientRect().width ?? 0;
        const title_width = title_el ? Math.max(title_rect_width, title_el.scrollWidth || 0) : 0;
        // The title must stay readable while space shrinks, so give it its
        // natural width (or a sensible minimum) before deciding how many
        // action buttons can remain inline.
        const before_width = Math.max(0, (before_el?.getBoundingClientRect().width ?? 0) - title_rect_width);
        const min_title_width = title_el ? 120 : 0;
        const item_els = Array.from(actions.querySelectorAll<HTMLElement>('.topbar-action-item'));
        const item_widths = item_els.map((el) => el.getBoundingClientRect().width);
        const item_gap = 2;
        const menu_extra = 50;
        const padding_left = parseFloat(getComputedStyle(toolbar).paddingLeft) || 0;
        const is_desktop = window.matchMedia?.('(min-width: 600px)').matches ?? true;
        const right_padding = is_desktop ? 24 : 16;
        const old_version_width = toolbar.querySelector<HTMLElement>('.return-to-old-version-link')?.getBoundingClientRect().width ?? 0;
        const old_version_extra = old_version_width > 0 ? old_version_width + 6 : 0;
        const available_width = appbar_width - padding_left - right_padding;
        const usable_width = Math.max(0, available_width - before_width - 16 - old_version_extra);

        const fit_count = (budget: number) => {
            let count = 0;
            let used = 0;
            for (const width of item_widths) {
                const addition = width + (count > 0 ? item_gap : 0);
                if (used + addition <= budget + 0.5) {
                    used += addition;
                    count++;
                } else {
                    break;
                }
            }
            return count;
        };

        const fit_with_menu = (reserve_menu: boolean) => {
            const effective_usable = Math.max(0, usable_width - (reserve_menu ? menu_extra : 0));
            const title_target = title_el ? Math.min(Math.max(title_width, min_title_width), effective_usable) : 0;
            return fit_count(Math.max(0, effective_usable - title_target));
        };

        let count: number;
        if (has_menu_only) {
            count = fit_with_menu(true);
        } else {
            const all_count = fit_with_menu(false);
            if (all_count === item_widths.length) {
                count = all_count;
            } else {
                // Showing the overflow button takes up space, so recompute with it present.
                count = fit_with_menu(true);
            }
        }
        set_visible_count(count);
    };

    // Measure after every render so changes to the title, actions or icon-only
    // setting immediately reflect how many options fit.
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

    const hidden_items = items.slice(visible_count);
    const show_menu = !noMenu && (has_menu_only || hidden_items.length > 0);
    const has_content = !!before || !!title || !!children || show_menu;

    let menu_content: ReactNode;
    if (menuSections) {
        const items_by_key = new Map<string, ReactNode>();
        for (const item of [...items, ...menu_only_items]) {
            if (isValidElement(item) && item.key != null) items_by_key.set(String(item.key), item);
        }
        const sections = menuSections
            .map((keys) =>
                keys.flatMap((key) => {
                    const item = items_by_key.get(key);
                    return item === undefined ? [] : [item];
                }),
            )
            .filter((section) => section.length > 0);
        menu_content = sections.map((section, index) => (
            <Fragment key={index}>
                {index > 0 ? <hr className="menu-popover-divider" /> : null}
                {section}
            </Fragment>
        ));
    } else {
        menu_content = (
            <>
                {items}
                {menuOnly}
            </>
        );
    }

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
                            <div ref={actionsRef} className="topbar-actions">
                                {items.map((item, index) => {
                                    const collapsed = index >= visible_count;
                                    const key = isValidElement(item) && item.key != null ? item.key : index;
                                    return (
                                        <div
                                            key={key}
                                            className={clsx('topbar-action-item', collapsed && 'is-collapsed')}
                                            data-topbar-action-index={index}
                                            aria-hidden={collapsed || undefined}
                                        >
                                            {item}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : null}
                        <ReturnToOldVersionLink className="topbar-return-old-version" />
                    </Toolbar>
                    {show_menu ? (
                        <div className="topbar-menu">
                            <MenuButton>{menu_content}</MenuButton>
                        </div>
                    ) : null}
                </AppBar>
            ) : null}
            {has_content && !noSpacer ? <Toolbar /> : null}
        </div>
    );
}
