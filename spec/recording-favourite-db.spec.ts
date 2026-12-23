// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { persistentStorage } from '../src/persistent-storage.es5';

describe('recording-favourite-db', () => {
    beforeEach(() => {
        vi.resetModules();
        persistentStorage.clear();
    });

    it('starts empty and handles malformed stored data', async () => {
        let mod = await import('../src/recording-favourite-db');
        expect(mod.get_favourite_recording_id(1)).toBeUndefined();
        expect(mod.useRecordingFavouriteStore.getState().favourites).toEqual({});

        persistentStorage.set('favourite-recordings', 'not json');
        vi.resetModules();
        mod = await import('../src/recording-favourite-db');
        expect(mod.useRecordingFavouriteStore.getState().favourites).toEqual({});

        persistentStorage.setObj('favourite-recordings', ['bad']);
        vi.resetModules();
        mod = await import('../src/recording-favourite-db');
        expect(mod.useRecordingFavouriteStore.getState().favourites).toEqual({});

        persistentStorage.setObj('favourite-recordings', {
            1: 42,
            '2': '43',
            bad: 44,
            '0': 45,
            '3': -1,
            '4': 'not-an-id',
        });
        vi.resetModules();
        mod = await import('../src/recording-favourite-db');
        expect(mod.useRecordingFavouriteStore.getState().favourites).toEqual({ '1': 42, '2': 43 });
    });

    it('stores, replaces, toggles and removes a single favourite per song', async () => {
        let mod = await import('../src/recording-favourite-db');
        const { useRecordingFavouriteStore } = mod;

        useRecordingFavouriteStore.getState().set_favourite(10, 101);
        expect(mod.get_favourite_recording_id(10)).toBe(101);
        expect(JSON.parse(localStorage.getItem('favourite-recordings') || '{}')).toEqual({ '10': 101 });

        useRecordingFavouriteStore.getState().set_favourite(10, 102);
        useRecordingFavouriteStore.getState().set_favourite(20, 201);
        expect(mod.get_favourite_recording_id(10)).toBe(102);
        expect(mod.get_favourite_recording_id(20)).toBe(201);

        useRecordingFavouriteStore.getState().toggle_favourite(10, 102);
        expect(mod.get_favourite_recording_id(10)).toBeUndefined();
        expect(mod.get_favourite_recording_id(20)).toBe(201);

        useRecordingFavouriteStore.getState().toggle_favourite(10, 101);
        expect(mod.get_favourite_recording_id(10)).toBe(101);

        useRecordingFavouriteStore.getState().remove_favourite(10);
        expect(mod.get_favourite_recording_id(10)).toBeUndefined();

        // Reloading from persistent storage keeps the favourites
        vi.resetModules();
        mod = await import('../src/recording-favourite-db');
        expect(mod.get_favourite_recording_id(20)).toBe(201);
        expect(mod.get_favourite_recording_id(10)).toBeUndefined();
    });
});
