import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let TopBar: typeof import('../../src/component/top-bar').TopBar;
let hideToolbarBtn = false;

describe('TopBar', () => {
    const originalTitle = document.title;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);
        hideToolbarBtn = false;
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => (key === 'hide-toolbar-btn' ? [hideToolbarBtn, vi.fn()] : [undefined, vi.fn()]),
            updateSetting: vi.fn(),
        }));

        const mod = await import('../../src/component/top-bar');
        TopBar = mod.TopBar;

        document.title = originalTitle;
        document.documentElement.classList.remove('no-header-btn-text');
    });

    afterEach(() => {
        document.documentElement.classList.remove('no-header-btn-text');
        vi.restoreAllMocks();
    });

    const mock_widths = (widths: { appbar: number; before: number; actions: number }) => {
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
            let width = 0;
            if (this.classList.contains('app-topbar')) width = widths.appbar;
            else if (this.classList.contains('topbar-before')) width = widths.before;
            else if (this.classList.contains('topbar-actions')) width = widths.actions;
            return {
                width,
                height: 0,
                left: 0,
                right: width,
                top: 0,
                bottom: 0,
                x: 0,
                y: 0,
                toJSON: () => ({}),
            } as DOMRect;
        });
    };

    it('renders with string title', () => {
        renderWithProviders(<TopBar title="My Page" />);

        expect(screen.getByText('My Page')).toBeInTheDocument();
    });

    it('sets document title from string title', () => {
        renderWithProviders(<TopBar title="Settings" />);

        expect(document.title).toContain('Worship Leader');
        expect(document.title).toContain('Settings');
    });

    it('uses documentTitle prop over title for document.title', () => {
        renderWithProviders(<TopBar title="Page Title" documentTitle="Custom Doc Title" />);

        expect(document.title).toContain('Custom Doc Title');
        expect(document.title).toContain('Worship Leader');
    });

    it('shows only app name when no title provided', () => {
        renderWithProviders(<TopBar />);

        expect(document.title).toContain('Worship Leader');
    });

    it('renders children inside toolbar', () => {
        renderWithProviders(
            <TopBar title="Test">
                <button data-testid="child-btn">Click</button>
            </TopBar>,
        );

        expect(screen.getByTestId('child-btn')).toBeInTheDocument();
    });

    it('renders before element', () => {
        renderWithProviders(<TopBar before={<span data-testid="before-el">Before</span>} />);

        expect(screen.getByTestId('before-el')).toBeInTheDocument();
    });

    it('renders menu button when children or menuOnly provided', () => {
        renderWithProviders(
            <TopBar>
                <button data-testid="menu-item">Menu Item</button>
            </TopBar>,
        );

        expect(screen.getByTestId('menu-item')).toBeInTheDocument();
    });

    it('shows toolbar options without an ellipsis when they all fit', () => {
        mock_widths({ appbar: 1000, before: 100, actions: 200 });
        renderWithProviders(
            <TopBar title="Page">
                <button data-testid="option">Option</button>
            </TopBar>,
        );

        expect(screen.getByTestId('option')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
        expect(document.querySelector('.topbar-actions')?.classList.contains('is-collapsed')).toBe(false);
    });

    it('moves toolbar options into the ellipsis menu when they do not fit', async () => {
        mock_widths({ appbar: 300, before: 150, actions: 200 });
        renderWithProviders(
            <TopBar title="Page">
                <button data-testid="option">Option</button>
            </TopBar>,
        );

        const menu = screen.getByRole('button', { name: 'Menu' });
        expect(document.querySelector('.topbar-actions')?.classList.contains('is-collapsed')).toBe(true);
        fireEvent.click(menu);
        await waitFor(() => expect(document.querySelector('.menu-popover-content')?.textContent).toContain('Option'));
    });

    it('updates the single ellipsis menu when the header is resized', () => {
        const widths = { appbar: 1000, before: 100, actions: 200 };
        mock_widths(widths);
        renderWithProviders(
            <TopBar title="Page">
                <button data-testid="option">Option</button>
            </TopBar>,
        );
        expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();

        widths.appbar = 300;
        fireEvent(window, new Event('resize'));
        expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument();

        widths.appbar = 1000;
        fireEvent(window, new Event('resize'));
        expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
    });

    it('keeps the ellipsis menu for menuOnly options while showing fitting toolbar actions', async () => {
        mock_widths({ appbar: 1000, before: 100, actions: 100 });
        renderWithProviders(
            <TopBar title="Song" menuOnly={<button data-testid="only-menu">Only Menu</button>}>
                <button data-testid="fav">Favourite</button>
            </TopBar>,
        );
        expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument();
        expect(document.querySelector('.topbar-actions')?.classList.contains('is-collapsed')).toBe(false);
        expect(screen.getByTestId('fav')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
        await waitFor(() => expect(document.querySelector('.menu-popover-content')?.textContent).toContain('Only Menu'));
        expect(document.querySelector('.menu-popover-content')?.textContent).toContain('Favourite');
    });

    it('does not render menu button when noMenu is true', () => {
        renderWithProviders(
            <TopBar noMenu>
                <button>Should not be in menu</button>
            </TopBar>,
        );

        const buttons = screen.getAllByRole('button');
        expect(buttons.length).toBe(1);
    });

    it('renders menu button when menuOnly is provided', () => {
        renderWithProviders(<TopBar menuOnly={<span data-testid="menu-only">Menu Only Item</span>} />);

        const menuButton = document.querySelector('.MuiIconButton-root');
        expect(menuButton).toBeInTheDocument();
    });

    it('renders nothing when no content provided', () => {
        const { container } = renderWithProviders(<TopBar noMenu noSpacer />);

        expect(container.querySelector('.MuiAppBar-root')).not.toBeInTheDocument();
    });

    it('renders without spacer when noSpacer is true', () => {
        renderWithProviders(<TopBar title="Test" noSpacer />);

        expect(screen.getByText('Test')).toBeInTheDocument();
    });

    it('applies className to AppBar', () => {
        const { container } = renderWithProviders(<TopBar title="Test" className="custom-class" />);

        const appBar = container.querySelector('.MuiAppBar-root');
        expect(appBar?.className).toContain('custom-class');
    });

    it('sets document title from non-string title using documentTitle', () => {
        renderWithProviders(<TopBar title={<span>JSX Title</span>} documentTitle="JSX Page" />);

        expect(document.title).toContain('JSX Page');
        expect(document.title).toContain('Worship Leader');
    });

    it('applies the no-header-btn-text class when hide-toolbar-btn is enabled', () => {
        hideToolbarBtn = true;
        renderWithProviders(<TopBar title="Test" />);

        expect(document.documentElement.classList.contains('no-header-btn-text')).toBe(true);
    });
});
