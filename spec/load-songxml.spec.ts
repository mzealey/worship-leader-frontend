import { afterEach, describe, expect, it } from 'vitest';
import { render_chords } from '../src/load-songxml';
import { Transpose } from '../src/transpose';

describe('render_chords', function () {
    const trans = new Transpose();

    afterEach(function () {
        document.body.innerHTML = '';
    });

    function setup_song(chord: string, keychange: Record<string, unknown>) {
        document.body.innerHTML = '<div id="primary-song"></div><div id="song"><div class="songxml"><span class="chord"></span></div></div>';
        const elem = $('#song');
        const chordEl = elem.find('.chord');
        chordEl.text(chord).data('chord', chord);
        $('#primary-song').data('keychange', keychange);
        render_chords(elem);
        return chordEl;
    }

    it('transposes Cb chords instead of leaving them unchanged', function () {
        const originalKey = trans.getKeyByName('Gb');
        const targetKey = trans.getKeyByName('Ab');
        const chordEl = setup_song('Cb', {
            startKey: originalKey,
            key: targetKey,
            delta: targetKey.value - originalKey.value,
            capo: 0,
            song_capo: 0,
        });
        expect(chordEl.data('cur_chord')).toBe('Db');
    });

    it('spells chords according to the key after applying capo', function () {
        const key = trans.getKeyByName('A');
        const chordEl = setup_song('D', {
            startKey: key,
            key,
            delta: 0,
            capo: 4,
            song_capo: 0,
            is_minor: 0,
        });
        expect(chordEl.data('cur_chord')).toBe('Bb');
    });

    it('spells chords according to the transposed key after applying capo', function () {
        const startKey = trans.getKeyByName('A');
        const targetKey = trans.getKeyByName('F');
        const chordEl = setup_song('D', {
            startKey,
            key: targetKey,
            delta: targetKey.value - startKey.value,
            capo: 4,
            song_capo: 0,
            is_minor: 0,
        });
        expect(chordEl.data('cur_chord')).toBe('Gb');
    });

    it('preserves an unusual target key when capo does not change', function () {
        const key = trans.getKeyByName('Gb');
        const chordEl = setup_song('G#', {
            startKey: trans.getKeyByName('F#'),
            key,
            delta: 2,
            capo: 0,
            song_capo: 0,
            is_minor: 0,
        });
        expect(chordEl.data('cur_chord')).toBe('Bb');
    });

    it('accounts for the original song capo when changing capo', function () {
        const key = trans.getKeyByName('E');
        const chordEl = setup_song('E', {
            startKey: key,
            key,
            delta: 0,
            capo: 0,
            song_capo: 2,
            is_minor: 0,
        });
        expect(chordEl.data('cur_chord')).toBe('F#');
    });
});
