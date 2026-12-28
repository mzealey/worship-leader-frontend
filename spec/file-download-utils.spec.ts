import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
let chromeExtension = false;
let cordova = false;
let clientType = 'www';
const notify = vi.fn();
const feedback = vi.fn();
const alertFn = vi.fn();

function chromeMock() {
    return {
        downloads: {
            download: vi.fn((_opts: any, cb: (id: number) => void) => cb(1)),
            onChanged: {
                addListener: vi.fn(),
                removeListener: vi.fn(),
            },
            search: vi.fn((_query: any, cb: (items: any[]) => void) => cb([])),
            removeFile: vi.fn((_id: number, cb: () => void) => cb()),
        },
        extension: {
            isAllowedFileSchemeAccess: vi.fn((cb: (allowed: boolean) => void) => cb(true)),
        },
        runtime: { lastError: undefined as { message?: string } | undefined, id: 'extension-id' },
        tabs: { create: vi.fn() },
    };
}

let chrome: ReturnType<typeof chromeMock>;

describe('file download utilities', () => {
    let mod: typeof import('../src/file-download-utils');

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        storage.clear();
        chromeExtension = false;
        cordova = false;
        clientType = 'www';
        chrome = chromeMock();

        vi.doMock('../src/component/notify', () => ({ send_ui_notification: notify }));
        vi.doMock('../src/feedback', () => ({ file_feedback: feedback }));
        vi.doMock('../src/globals', () => ({ get_client_type: () => clientType }));
        vi.doMock('../src/persistent-storage.es5', () => ({
            persistentStorage: {
                get: vi.fn((key: string) => storage.get(key)),
                set: vi.fn((key: string, value: string) => storage.set(key, value)),
                getObj: vi.fn((key: string, fallback: unknown) => (storage.has(key) ? JSON.parse(storage.get(key)!) : fallback)),
                setObj: vi.fn((key: string, value: unknown) => storage.set(key, JSON.stringify(value))),
            },
        }));
        vi.doMock('../src/util', () => ({
            is_chrome_extension: () => chromeExtension,
            is_cordova: () => cordova,
        }));
        vi.stubGlobal('chrome', chrome);
        vi.stubGlobal('alert', alertFn);

        mod = await import('../src/file-download-utils');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('stores, retrieves and deletes downloaded file records', () => {
        expect(mod.get_downloaded_files()).toEqual({});
        mod.set_downloaded_file('1-2', { local_url: 'file:///a.mp3', ts: 123 });
        expect(mod.get_downloaded_file('1-2')).toEqual({ local_url: 'file:///a.mp3', ts: 123 });
        expect(JSON.parse(storage.get('downloaded-files')!)).toEqual({ '1-2': { local_url: 'file:///a.mp3', ts: 123 } });

        mod.delete_downloaded_file('1-2');
        expect(mod.get_downloaded_file('1-2')).toBeUndefined();
        expect(JSON.parse(storage.get('downloaded-files')!)).toEqual({});
        mod.save_downloaded_files();
    });

    it('opens downloads via Cordova InAppBrowser, window.open, or fails', async () => {
        cordova = true;
        const open = vi.fn().mockReturnValue({});
        vi.stubGlobal('cordova', { file: {}, InAppBrowser: { open } });
        expect(await mod.try_window_open_download('https://example.com/a.mp3')).toBe('cordova open');
        expect(open).toHaveBeenCalledWith('https://example.com/a.mp3', '_system');

        open.mockReturnValueOnce(null);
        const windowOpen = vi.spyOn(window, 'open').mockReturnValueOnce({} as any);
        expect(await mod.try_window_open_download('https://example.com/b.mp3')).toBe('by window.open _blank');
        open.mockReturnValue(null);
        windowOpen.mockReturnValueOnce(null);
        await expect(mod.try_window_open_download('https://example.com/c.mp3')).rejects.toBe('window open failed');
        windowOpen.mockRestore();
    });

    it('checks local URL permission in chrome extension and prompts once', async () => {
        expect(await mod.is_local_url_allowed()).toBe(true);

        chromeExtension = true;
        chrome.extension.isAllowedFileSchemeAccess.mockImplementation((cb: (allowed: boolean) => void) => cb(false));
        expect(await mod.is_local_url_allowed()).toBe(false);
        expect(alertFn).toHaveBeenCalledTimes(1);
        expect(chrome.tabs.create).toHaveBeenCalledWith({ url: 'chrome://extensions/?id=extension-id' });
        expect(storage.get('chrome_prompt_local_file')).toBe('1');

        expect(await mod.is_local_url_allowed()).toBe(false);
        expect(alertFn).toHaveBeenCalledTimes(1);

        storage.set('chrome_prompt_local_file', '1');
        expect(await mod.is_local_url_allowed()).toBe(false);
    });

    it('finds files with chrome downloads and rejects missing or deleted downloads', async () => {
        chromeExtension = true;
        await expect(mod.get_file({})).rejects.toBe('No download id');
        await expect(mod.get_file({ download_id: 1 })).rejects.toBe('Downloaded file not found');

        chrome.downloads.search.mockImplementationOnce((_q: any, cb: (items: any[]) => void) => cb([{ id: 1, exists: false, filename: 'x' }]));
        await expect(mod.get_file({ download_id: 1 })).rejects.toBe('Downloaded file was removed externally');

        chrome.downloads.search.mockImplementationOnce((_q: any, cb: (items: any[]) => void) => cb([{ id: 1, exists: true, filename: 'x.mp3' }]));
        expect(await mod.get_file({ download_id: 1 })).toEqual({ id: 1, exists: true, filename: 'x.mp3' });
    });

    it('finds files through Cordova filesystem and filesystem errors', async () => {
        cordova = true;
        clientType = 'and';
        const fileEntry = { toURL: () => 'file:///x', remove: vi.fn() } as any;
        const dirEntry = {
            getFile: vi.fn((_name: string, _opts: any, ok: (entry: any) => void) => ok(fileEntry)),
        };
        const resolve = vi.fn((_path: string, ok: (dir: any) => void) => ok(dirEntry));
        vi.stubGlobal('cordova', { file: { externalApplicationStorageDirectory: '/ext/', externalDataDirectory: '/data/', dataDirectory: '/internal/' } });
        vi.stubGlobal('resolveLocalFileSystemURL', resolve);

        expect(await mod.get_file({ file_name: 'test.mp3' })).toBe(fileEntry);
        expect(resolve.mock.calls[0][0]).toBe('/ext/');

        clientType = 'ios';
        await mod.get_file({ file_name: 'test2.mp3' });
        expect(resolve.mock.calls[1][0]).toBe('/data/');

        vi.stubGlobal('cordova', { file: { externalApplicationStorageDirectory: '/ext/', dataDirectory: '/internal/' } });
        clientType = 'www';
        await mod.get_file({ file_name: 'test3.mp3' });
        expect(resolve.mock.calls[2][0]).toBe('/internal/');

        await expect(mod.get_file({})).rejects.toThrow('No filename stored for download');

        vi.stubGlobal('resolveLocalFileSystemURL', undefined);
        await expect(mod.get_file({ file_name: 'x' })).rejects.toThrow('resolveLocalFileSystemURL unsupported');

        const failResolve = vi.fn((_path: string, _ok: (dir: any) => void, err: (e: any) => void) => err('fs failed'));
        vi.stubGlobal('resolveLocalFileSystemURL', failResolve);
        await expect(mod.get_file({ file_name: 'x' })).rejects.toBe('fs failed');

        const failDir = {
            getFile: vi.fn((_name: string, _opts: any, _ok: (entry: any) => void, err: (e: any) => void) => err('open failed')),
        };
        vi.stubGlobal(
            'resolveLocalFileSystemURL',
            vi.fn((_p: string, ok: (d: any) => void) => ok(failDir)),
        );
        await expect(mod.get_file({ file_name: 'x' })).rejects.toBe('open failed');
    });

    it('rejects non-Cordova filesystem access', async () => {
        await expect(mod.get_file({ file_name: 'x' })).rejects.toThrow('no request file system support');
    });

    it('removes files via chrome, Cordova and local filesystem with already-deleted tolerance', async () => {
        chromeExtension = true;
        await expect(mod.remove_file({})).rejects.toThrow('No download id');

        chrome.runtime.lastError = { message: 'cannot remove' };
        await expect(mod.remove_file({ download_id: 1 })).rejects.toEqual({ message: 'cannot remove' });
        chrome.runtime.lastError = undefined;
        await expect(mod.remove_file({ download_id: 1 })).resolves.toBeUndefined();

        chromeExtension = false;
        cordova = true;
        const remove = vi.fn((ok: () => void, _err?: () => void) => (ok ? ok() : _err?.()));
        const fileEntry = { toURL: () => '', remove };
        const dirEntry = { getFile: vi.fn((_n: string, _o: any, ok: (e: any) => void) => ok(fileEntry)) };
        vi.stubGlobal('cordova', { file: { externalApplicationStorageDirectory: '/', externalDataDirectory: '/', dataDirectory: '/' } });
        vi.stubGlobal(
            'resolveLocalFileSystemURL',
            vi.fn((_p: string, ok: (d: any) => void) => ok(dirEntry)),
        );
        const removeDownload = vi.fn();
        vi.stubGlobal('BackgroundTransfer', {
            BackgroundDownloader: class {
                removeDownload = removeDownload;
            },
        });
        (window as any).BackgroundTransfer = (globalThis as any).BackgroundTransfer;
        await mod.remove_file({ download_id: 42, file_name: 'a.mp3' });
        expect(removeDownload).toHaveBeenCalledWith(42);
        expect(remove).toHaveBeenCalled();

        remove.mockImplementation((ok: () => void, err?: () => void) => err?.());
        await expect(mod.remove_file({ file_name: 'b.mp3' })).resolves.toBeUndefined();
        delete (window as any).BackgroundTransfer;
    });

    it('downloads files without a direct path using window.open and reports errors', async () => {
        const states: any[] = [];
        const srcs: any[] = [];
        const windowOpen = vi.spyOn(window, 'open').mockReturnValue({} as any);
        const file = { id: 3, path: 'https://example.com/song.mp3', download_path: 'https://example.com/direct.mp3' };
        mod.download_file(
            1,
            file,
            'Song',
            (s) => states.push(s),
            (s) => srcs.push(s),
        );
        await vi.waitFor(() => expect(windowOpen).toHaveBeenCalledWith('https://example.com/direct.mp3', '_blank'));
        expect(states).toEqual([]);
        expect(srcs).toEqual([]);

        windowOpen.mockReturnValueOnce(null);
        mod.download_file(
            1,
            { id: 4, path: 'https://example.com/song.mp3' },
            'Song',
            (s) => states.push(s),
            (s) => srcs.push(s),
        );
        await vi.waitFor(() => expect(notify).toHaveBeenCalledWith({ message: 'There was an error downloading this file' }));
        windowOpen.mockRestore();
    });

    it('downloads via chrome extension with completion and cancellation callbacks', async () => {
        chromeExtension = true;
        chrome.downloads.download.mockImplementation((_opts: any, cb: (id: number) => void) => cb(7));
        let listener: ((delta: any) => void) | undefined;
        chrome.downloads.onChanged.addListener.mockImplementation((fn: (delta: any) => void) => {
            listener = fn;
        });
        chrome.downloads.search.mockImplementation((_q: any, cb: (items: any[]) => void) => cb([{ id: 7, filename: 'downloaded.mp3' }]));

        const states: any[] = [];
        const srcs: any[] = [];
        mod.download_file(
            1,
            { id: 2, path: 'https://example.com/a.mp3' },
            'Song',
            (s) => states.push(s),
            (s) => srcs.push(s),
        );
        expect(states).toEqual([{ loading: 1, active: 0 }]);
        expect(listener).toBeDefined();

        listener!({ id: 99, state: { current: 'complete' } });
        listener!({});
        listener!({ id: 7, state: { current: 'in_progress' } });
        expect(notify).not.toHaveBeenCalledWith({ message: 'File successfully downloaded' });
        listener!({ id: 7, state: { current: 'complete' } });
        await vi.waitFor(() => expect(notify).toHaveBeenCalledWith({ message: 'File successfully downloaded' }));
        expect(states).toContainEqual({ loading: 0, active: 1 });
        expect(srcs).toContain('file://downloaded.mp3');
        expect(chrome.downloads.onChanged.removeListener).toHaveBeenCalled();

        const states2: any[] = [];
        const notifyCount = notify.mock.calls.length;
        mod.download_file(
            1,
            { id: 3, path: 'https://example.com/b.mp3' },
            'Song',
            (s) => states2.push(s),
            () => {},
        );
        const listener2 = listener!;
        listener2({ id: 7, state: { current: 'interrupted' } });
        await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(notifyCount));
        expect(states2).toContainEqual({ loading: 0, active: 0 });
    });

    it('falls back to window.open and reports an error when a Chrome download fails', async () => {
        chromeExtension = true;
        chrome.downloads.download.mockImplementation((_opts: any, cb: (id: number) => void) => cb(5));
        let listener: ((delta: any) => void) | undefined;
        chrome.downloads.onChanged.addListener.mockImplementation((fn: (delta: any) => void) => {
            listener = fn;
        });
        const windowOpen = vi.spyOn(window, 'open').mockReturnValue({} as any);

        const states: any[] = [];
        mod.download_file(
            1,
            { id: 12, path: 'https://example.com/fail.mp3' },
            'Song',
            (s) => states.push(s),
            () => {},
        );
        listener!({ id: 5, state: { current: 'interrupted' } });

        await vi.waitFor(() => expect(windowOpen).toHaveBeenCalledWith('https://example.com/fail.mp3', '_blank'));
        expect(notify).not.toHaveBeenCalledWith({ message: 'File successfully downloaded' });
        expect(states).toContainEqual({ loading: 0, active: 0 });
        expect(chrome.downloads.onChanged.removeListener).toHaveBeenCalledWith(listener);
        windowOpen.mockRestore();
    });

    it('downloads via Cordova BackgroundTransfer and handles start failures', async () => {
        cordova = true;
        const toURL = vi.fn(() => 'file:///local/file.mp3');
        const targetFile = { toURL };
        const dirEntry = { getFile: vi.fn((_n: string, _o: any, ok: (e: any) => void) => ok(targetFile)) };
        vi.stubGlobal('cordova', { file: { externalApplicationStorageDirectory: '/', externalDataDirectory: '/', dataDirectory: '/' } });
        vi.stubGlobal(
            'resolveLocalFileSystemURL',
            vi.fn((_p: string, ok: (d: any) => void) => ok(dirEntry)),
        );

        let startResult: Promise<number | undefined> = Promise.resolve(42);
        const createDownload = vi.fn(() => ({ resultFile: { toURL }, startAsync: () => startResult }));
        const BackgroundDownloader = class {
            createDownload = createDownload;
        };
        vi.stubGlobal('BackgroundTransfer', { BackgroundDownloader });
        (window as any).BackgroundTransfer = (globalThis as any).BackgroundTransfer;

        const states: any[] = [];
        const srcs: any[] = [];
        const windowOpen = vi.spyOn(window, 'open').mockReturnValue({} as any);
        mod.download_file(
            5,
            { id: 8, path: 'https://example.com/c.mp3' },
            'Song',
            (s) => states.push(s),
            (s) => srcs.push(s),
        );
        await vi.waitFor(() => expect(srcs).toContain(`${window.location.origin}/local/file.mp3`));
        expect(mod.get_downloaded_file('5-8')).toMatchObject({ download_id: 42, file_name: '5-8-c.mp3' });

        startResult = Promise.resolve(undefined);
        mod.download_file(
            5,
            { id: 9, path: 'https://example.com/d.mp3' },
            'Song',
            () => {},
            () => {},
        );
        await vi.waitFor(() => expect(mod.get_downloaded_file('5-9')).toBeDefined());
        expect(mod.get_downloaded_file('5-9')).not.toHaveProperty('download_id');

        startResult = Promise.reject(new Error('download failed'));
        const states2: any[] = [];
        mod.download_file(
            5,
            { id: 10, path: 'https://example.com/e.mp3' },
            'Song',
            (s) => states2.push(s),
            () => {},
        );
        await vi.waitFor(() => expect(states2).toContainEqual({ loading: 0, active: 0 }));

        // Cordova without BackgroundTransfer falls back to opening the link
        delete (window as any).BackgroundTransfer;
        const states3: any[] = [];
        mod.download_file(
            6,
            { id: 11, path: '' },
            'Song',
            (s) => states3.push(s),
            () => {},
        );
        await vi.waitFor(() => expect(windowOpen).toHaveBeenCalled());
        expect(feedback).toHaveBeenCalledWith('download', 6, 11);
        windowOpen.mockRestore();
    });
});
