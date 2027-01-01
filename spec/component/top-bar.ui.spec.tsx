import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let TopBar: typeof import('../../src/component/top-bar').TopBar;

describe('TopBar', () => {
    const originalTitle = document.title;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);
        const mod = await import('../../src/component/top-bar');
        TopBar = mod.TopBar;

        document.title = originalTitle;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        window.history.replaceState({}, '', '/');
    });

    const mock_widths = (widths: { appbar: number; before: number; title?: number; item_widths?: number[] }) => {
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
            let width = 0;
            if (this.classList.contains('app-topbar')) width = widths.appbar;
            else if (this.classList.contains('topbar-before')) width = widths.before;
            else if (this.classList.contains('topbar-title')) width = widths.title ?? 0;
            else if (this.classList.contains('topbar-action-item')) {
                width = widths.item_widths?.[Number(this.dataset.topbarActionIndex)] ?? 0;
            }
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

    const visible_action_count = () => document.querySelectorAll('.topbar-action-item:not(.is-collapsed)').length;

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

    it('shows the Return to old version link after toolbar actions on the /new deployment', () => {
        vi.stubGlobal('location', { origin: 'https://songs.worshipleaderapp.com', pathname: '/new/' });
        try {
            renderWithProviders(
                <TopBar title="Test">
                    <button data-testid="child-btn">Click</button>
                </TopBar>,
            );

            const link = screen.getByRole('link', { name: 'Return to old version' });
            expect(link).toHaveAttribute('href', '/');
            expect(link).toHaveClass('return-to-old-version-link', 'topbar-return-old-version');
            expect(screen.getByTestId('child-btn').compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        } finally {
            vi.unstubAllGlobals();
        }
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
        mock_widths({ appbar: 1000, before: 100, item_widths: [200] });
        renderWithProviders(
            <TopBar title="Page">
                <button data-testid="option">Option</button>
            </TopBar>,
        );

        expect(screen.getByTestId('option')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
        expect(visible_action_count()).toBe(1);
    });

    it('shows all toolbar options when there is no layout to measure', () => {
        renderWithProviders(
            <TopBar title="Page">
                <button data-testid="first">First</button>
                <button data-testid="second">Second</button>
            </TopBar>,
        );

        expect(screen.getByTestId('first')).toBeInTheDocument();
        expect(screen.getByTestId('second')).toBeInTheDocument();
        expect(visible_action_count()).toBe(2);
        expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
    });

    it('moves toolbar options into the ellipsis menu when they do not fit', async () => {
        mock_widths({ appbar: 300, before: 150, item_widths: [200] });
        renderWithProviders(
            <TopBar title="Page">
                <button data-testid="option">Option</button>
            </TopBar>,
        );

        const menu = screen.getByRole('button', { name: 'Menu' });
        expect(visible_action_count()).toBe(0);
        fireEvent.click(menu);
        await waitFor(() => expect(document.querySelector('.menu-popover-content')?.textContent).toContain('Option'));
    });

    it('updates the single ellipsis menu when the header is resized', () => {
        const widths = { appbar: 1000, before: 100, item_widths: [200] };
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

    it('keeps toolbar options inline when there is room alongside a long title', () => {
        mock_widths({ appbar: 1300, before: 800, title: 700, item_widths: [300] });
        renderWithProviders(
            <TopBar title="A very long song title that should ellipsize">
                <button data-testid="option">Option</button>
            </TopBar>,
        );

        expect(visible_action_count()).toBe(1);
        expect(document.querySelector('.topbar-action-item')?.classList.contains('is-collapsed')).toBe(false);
    });

    it('collapses toolbar options one by one into the menu while keeping the title visible', async () => {
        const widths = { appbar: 600, before: 160, title: 120, item_widths: [100, 100, 100] };
        mock_widths(widths);
        renderWithProviders(
            <TopBar title="Song" menuOnly={<button data-testid="only-menu">Only Menu</button>}>
                <button key="one">One</button>
                <button key="two">Two</button>
                <button key="three">Three</button>
            </TopBar>,
        );
        expect(visible_action_count()).toBe(3);

        widths.appbar = 500;
        fireEvent(window, new Event('resize'));
        expect(visible_action_count()).toBe(2);
        fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
        await waitFor(() => expect(document.querySelector('.menu-popover-content')?.textContent).toContain('Three'));
        expect(document.querySelector('.menu-popover-content')?.textContent).toContain('One');
        expect(document.querySelector('.menu-popover-content')?.textContent).toContain('Two');

        widths.appbar = 420;
        fireEvent(window, new Event('resize'));
        expect(visible_action_count()).toBe(1);

        widths.appbar = 340;
        fireEvent(window, new Event('resize'));
        expect(visible_action_count()).toBe(0);

        widths.appbar = 600;
        fireEvent(window, new Event('resize'));
        expect(visible_action_count()).toBe(3);
    });

    it('orders grouped menu sections and separates them with dividers', async () => {
        mock_widths({ appbar: 1000, before: 100, item_widths: [100] });
        renderWithProviders(
            <TopBar
                title="Song"
                menuOnly={
                    <>
                        <button key="share">Share</button>
                        <button key="copy">Copy Song</button>
                        <button key="refresh">Refresh Song</button>
                    </>
                }
                menuSections={[['favourite', 'add-to-set', 'share'], ['copy', 'refresh'], ['view-options']]}
            >
                <button key="favourite">My Favourite</button>
                <button key="add-to-set">Add to Set</button>
                <button key="view-options">View Options</button>
            </TopBar>,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
        await waitFor(() => expect(document.querySelector('.menu-popover-content')).toBeInTheDocument());

        const menu = document.querySelector('.menu-popover-content')!;
        const entries = Array.from(menu.children).map((el) => (el.tagName === 'HR' ? '---' : el.textContent));
        expect(entries).toEqual(['My Favourite', 'Add to Set', 'Share', '---', 'Copy Song', 'Refresh Song', '---', 'View Options']);
        expect(menu.querySelectorAll('.menu-popover-divider')).toHaveLength(2);
    });

    it('keeps the ellipsis menu for menuOnly options and includes fitting toolbar actions in it', async () => {
        mock_widths({ appbar: 1000, before: 100, item_widths: [100] });
        renderWithProviders(
            <TopBar title="Song" menuOnly={<button data-testid="only-menu">Only Menu</button>}>
                <button data-testid="fav">Favourite</button>
            </TopBar>,
        );
        expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument();
        expect(visible_action_count()).toBe(1);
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
});
