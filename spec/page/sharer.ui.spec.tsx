import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { createUseDialogMock } from '../helpers/mocks/use-dialog';
import { renderWithRouter } from '../helpers/render';

let PageSharer: typeof import('../../src/page/sharer').PageSharer;
let cordovaActive = false;
let buildType = 'www';
const notify = vi.fn();

describe('PageSharer', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        cordovaActive = false;
        buildType = 'www';

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/component/notify', () => ({ send_ui_notification: notify }));
        vi.doMock('../../src/use-dialog', createUseDialogMock);
        vi.doMock('../../src/globals', () => ({
            BUILD_TYPE: buildType,
            SHARE_DOMAIN: 'example.com',
        }));
        vi.doMock('../../src/util', () => ({
            generate_search_params: vi.fn((params: Record<string, string>) => new URLSearchParams(params).toString()),
            normalize_url: (url: string, domain: string) => `https://${domain}${url}`,
            is_cordova: () => cordovaActive,
            is_mobile_browser: () => false,
        }));

        const mod = await import('../../src/page/sharer');
        PageSharer = mod.PageSharer;
    });

    it('renders share dialog', () => {
        renderWithRouter(<PageSharer url="/test" subject="Test Subject" title="Test Title" />);

        expect(screen.getByText('Share')).toBeInTheDocument();
        expect(screen.getByText('How do you want to share this?')).toBeInTheDocument();
    });

    it('renders email share button', () => {
        renderWithRouter(<PageSharer url="/test" subject="Test Subject" title="Test Title" />);

        expect(screen.getByText('Email')).toBeInTheDocument();
    });

    it('renders facebook share button', () => {
        renderWithRouter(<PageSharer url="/test" subject="Test Subject" title="Test Title" />);

        expect(screen.getByText('Facebook')).toBeInTheDocument();
    });

    it('renders VK share button', () => {
        renderWithRouter(<PageSharer url="/test" subject="Test Subject" title="Test Title" />);

        expect(screen.getByText('VK')).toBeInTheDocument();
    });

    it('renders copy link option', () => {
        renderWithRouter(<PageSharer url="/test" subject="Test Subject" title="Test Title" />);

        expect(screen.getByText('Copy Link')).toBeInTheDocument();
    });

    it('shows cancel button', () => {
        renderWithRouter(<PageSharer url="/test" subject="Test Subject" title="Test Title" />);

        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    it('copies links and reports success/failure, including file shares', async () => {
        const onClose = vi.fn();
        const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('denied'));
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
        renderWithRouter(<PageSharer url="/test" subject="Subject" title="Title" file="/file.mp3" onClose={onClose} />);

        expect(screen.getByText('Email').closest('a')!.getAttribute('href')).toContain('Subject');
        fireEvent.click(screen.getByText('Copy Link'));
        await waitFor(() => expect(notify).toHaveBeenCalledWith({ message: 'Link copied' }));
        expect(writeText).toHaveBeenCalledWith('/file.mp3');
        expect(onClose).toHaveBeenCalledWith(1);

        notify.mockClear();
        fireEvent.click(screen.getByText('Copy Link'));
        await waitFor(() => expect(notify).toHaveBeenCalledWith({ message: 'Link could not be copied - press Ctrl+C now to copy it' }));

        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalledWith(0);
    });

    it('uses Cordova social sharing when available', async () => {
        cordovaActive = true;
        vi.resetModules();
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/component/notify', () => ({ send_ui_notification: notify }));
        vi.doMock('../../src/use-dialog', createUseDialogMock);
        vi.doMock('../../src/globals', () => ({ BUILD_TYPE: buildType, SHARE_DOMAIN: 'example.com' }));
        vi.doMock('../../src/util', () => ({
            generate_search_params: vi.fn(),
            normalize_url: (url: string, domain: string) => `https://${domain}${url}`,
            is_cordova: () => cordovaActive,
            is_mobile_browser: () => false,
        }));
        const shareWithOptions = vi.fn();
        (window as any).plugins = {
            socialsharing: { shareWithOptions },
        };
        const mod = await import('../../src/page/sharer');
        const onClose = vi.fn();
        const { container } = renderWithRouter(<mod.PageSharer url="/test" subject="Subject" title="Title" file="/file name.mp3" onClose={onClose} />);
        expect(shareWithOptions).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Subject: https://example.com/test', url: 'https://example.com/test', files: ['/file name.mp3'] }),
            expect.any(Function),
            expect.any(Function),
        );
        const [options, success, failure] = shareWithOptions.mock.calls[0];
        expect(options.message).toBe('Subject: https://example.com/test');
        success();
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(1));
        failure();
        expect(onClose).toHaveBeenCalledWith(0);
        delete (window as any).plugins;
        expect(container).toBeTruthy();
    });

    it('uses the native Web Share API outside www builds', async () => {
        buildType = 'cordova';
        vi.resetModules();
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/component/notify', () => ({ send_ui_notification: notify }));
        vi.doMock('../../src/use-dialog', createUseDialogMock);
        vi.doMock('../../src/globals', () => ({ BUILD_TYPE: buildType, SHARE_DOMAIN: 'example.com' }));
        vi.doMock('../../src/util', () => ({
            generate_search_params: vi.fn(),
            normalize_url: (url: string, domain: string) => `https://${domain}${url}`,
            is_cordova: () => false,
            is_mobile_browser: () => false,
        }));
        const share = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'share', { configurable: true, value: share });
        const mod = await import('../../src/page/sharer');
        const onClose = vi.fn();
        renderWithRouter(<mod.PageSharer url="/test" subject="Subject" title="Title" onClose={onClose} />);
        expect(share).toHaveBeenCalledWith({ title: 'Title', url: 'https://example.com/test', text: 'Subject' });
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(1));

        share.mockRejectedValueOnce(new Error('cancelled'));
        const onClose2 = vi.fn();
        renderWithRouter(<mod.PageSharer url="/test2" subject="Subject2" title="Title2" onClose={onClose2} />);
        await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
        expect(await screen.findByText('Share')).toBeInTheDocument();
    });
});
