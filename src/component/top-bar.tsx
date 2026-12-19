import { t } from '@lingui/core/macro';
import { AppBar, IconButton, Popover, Toolbar } from '@mui/material';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Fragment, useEffect, useState } from 'react';

import { useSetting } from '../settings-store';
import * as Icon from './icons';

interface MenuButtonProps {
    children?: ReactNode;
}

function MenuButton({ children }: MenuButtonProps) {
    const [show, setShow] = useState(false);
    const [anchorEl, setAnchorEl] = useState<Element | null>(null);

    const on_click = (event: React.MouseEvent) => {
        setShow(!show);
        setAnchorEl(event.currentTarget);
    };

    const hide = () => setShow(false);

    // NOTE: Please make sure that any dialog showing code is handled
    // outside of this so we don't have to keep it mounted all the time
    return (
        <Fragment>
            <IconButton onClick={on_click} aria-label="Menu" title="Menu">
                <Icon.Menu />
            </IconButton>

            <Popover open={!!show} anchorEl={anchorEl} anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }} onClick={hide}>
                <div className="menu-popover-content">{children}</div>
            </Popover>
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

    const doc_title = documentTitle || (typeof title === 'string' ? title : '') || '';

    useEffect(() => {
        document.title = (doc_title ? `${doc_title} - ` : '') + t`Worship Leader`;
    }, [doc_title]);

    useEffect(() => {
        document.documentElement.classList.toggle('no-header-btn-text', !!hide_toolbar_btn);
    }, [hide_toolbar_btn]);

    const show_menu = !noMenu && (children || menuOnly);
    const has_content = !!before || !!title || !!children || show_menu;

    return (
        <div className="topbar">
            {has_content ? (
                <AppBar color="default" elevation={0} position={noSpacer ? 'static' : undefined} className={clsx('app-topbar', className)} style={style}>
                    <Toolbar disableGutters={true} className={clsx('topbar-toolbar', show_menu ? 'has-menu' : 'no-menu', !before && 'no-before')}>
                        <div className="topbar-before">
                            {before}

                            {!!title && <h6 className="topbar-title">{title}</h6>}
                        </div>

                        <div className="topbar-spacer" />
                        {children}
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
