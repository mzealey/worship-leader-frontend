import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    BACKGROUND_IMAGE_MAX_HEIGHT,
    BACKGROUND_IMAGE_MAX_STORED_LENGTH,
    BACKGROUND_IMAGE_MAX_WIDTH,
    read_background_image_file,
} from '../src/background-image';

describe('read_background_image_file', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('rejects files that are not images', async () => {
        const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });
        await expect(read_background_image_file(file)).rejects.toThrow('Unsupported image file');
    });

    it('rejects image formats that the settings validator cannot store', async () => {
        vi.stubGlobal('createImageBitmap', undefined);
        const file = new File(['<svg/>'], 'bg.svg', { type: 'image/svg+xml' });
        await expect(read_background_image_file(file)).rejects.toThrow('Unsupported image file');
    });

    it('reads an image as a data URL when canvas compression is unavailable', async () => {
        vi.stubGlobal('createImageBitmap', undefined);
        const file = new File(['hello'], 'bg.png', { type: 'image/png' });
        await expect(read_background_image_file(file)).resolves.toBe('data:image/png;base64,aGVsbG8=');
    });

    it('downscales large images and compresses them to a webp data URL', async () => {
        const close = vi.fn();
        const drawImage = vi.fn();
        const canvas = {
            width: 0,
            height: 0,
            getContext: vi.fn(() => ({ fillStyle: '', fillRect: vi.fn(), drawImage })),
            toDataURL: vi.fn((type: string) => `data:${type};base64,compressed`),
        };
        const original_create_element = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
            if (tag === 'canvas') return canvas as unknown as HTMLCanvasElement;
            return original_create_element(tag as keyof HTMLElementTagNameMap);
        }) as typeof document.createElement);
        vi.stubGlobal(
            'createImageBitmap',
            vi.fn(async () => ({ width: BACKGROUND_IMAGE_MAX_WIDTH * 2, height: BACKGROUND_IMAGE_MAX_HEIGHT * 2, close })),
        );

        const file = new File(['hello'], 'big.jpg', { type: 'image/jpeg' });
        await expect(read_background_image_file(file)).resolves.toBe('data:image/webp;base64,compressed');
        expect(canvas.width).toBe(BACKGROUND_IMAGE_MAX_WIDTH);
        expect(canvas.height).toBe(BACKGROUND_IMAGE_MAX_HEIGHT);
        expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, BACKGROUND_IMAGE_MAX_WIDTH, BACKGROUND_IMAGE_MAX_HEIGHT);
        expect(close).toHaveBeenCalled();
    });

    it('falls back to jpeg when webp is not supported by the canvas', async () => {
        const canvas = {
            width: 0,
            height: 0,
            getContext: vi.fn(() => ({ fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() })),
            toDataURL: vi.fn((type: string) => (type === 'image/webp' ? 'data:image/png;base64,raw' : 'data:image/jpeg;base64,jpeg')),
        };
        const original_create_element = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
            if (tag === 'canvas') return canvas as unknown as HTMLCanvasElement;
            return original_create_element(tag as keyof HTMLElementTagNameMap);
        }) as typeof document.createElement);
        vi.stubGlobal(
            'createImageBitmap',
            vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })),
        );

        const file = new File(['hello'], 'bg.png', { type: 'image/png' });
        await expect(read_background_image_file(file)).resolves.toBe('data:image/jpeg;base64,jpeg');
    });

    it('falls back to the original data URL when the browser cannot decode the image', async () => {
        vi.stubGlobal(
            'createImageBitmap',
            vi.fn(async () => Promise.reject(new Error('decode failed'))),
        );
        const file = new File(['hello'], 'bg.png', { type: 'image/png' });
        await expect(read_background_image_file(file)).resolves.toBe('data:image/png;base64,aGVsbG8=');
    });

    it('does not return compressed data URLs larger than the stored size limit', async () => {
        const huge = 'A'.repeat(BACKGROUND_IMAGE_MAX_STORED_LENGTH);
        const canvas = {
            width: 0,
            height: 0,
            getContext: vi.fn(() => ({ fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() })),
            toDataURL: vi.fn((type: string) => `data:${type};base64,${huge}`),
        };
        const original_create_element = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
            if (tag === 'canvas') return canvas as unknown as HTMLCanvasElement;
            return original_create_element(tag as keyof HTMLElementTagNameMap);
        }) as typeof document.createElement);
        vi.stubGlobal(
            'createImageBitmap',
            vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })),
        );

        const file = new File(['hello'], 'bg.png', { type: 'image/png' });
        await expect(read_background_image_file(file)).resolves.toBe('data:image/png;base64,aGVsbG8=');
    });

    it('rejects uncompressed images larger than the stored size limit', async () => {
        vi.stubGlobal('createImageBitmap', undefined);
        const file = new File(['x'.repeat(BACKGROUND_IMAGE_MAX_STORED_LENGTH)], 'big.png', { type: 'image/png' });
        await expect(read_background_image_file(file)).rejects.toThrow('Image is too large');
    });
});
