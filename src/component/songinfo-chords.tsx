import { t } from '@lingui/core/macro';
import { FormControlLabel, NativeSelect } from '@mui/material';
import type { ReactElement } from 'react';
import { useCallback, useEffect, useState } from 'react';

import { convert_chord_notation } from '../chord-notation-util';
import { SET_DB } from '../set-db';
import type { SetSwitcher } from '../set-switcher';
import { useSetting } from '../settings-store';
import { maybe_convert_solfege } from '../solfege-util';
import type { Song } from '../song';
import { Transpose } from '../transpose';
import type { TransposeDetails } from '../transpose-details';

const trans = new Transpose();

const open_select = (e: React.MouseEvent<HTMLLabelElement>) => {
    const select = e.currentTarget.querySelector('select');
    if (!select || e.target === select) return;
    e.preventDefault();
    const picker_select = select as HTMLSelectElement & { showPicker?: () => void };
    if (typeof picker_select.showPicker === 'function') {
        try {
            picker_select.showPicker();
            return;
        } catch {
            // Fall back to focusing the select if the browser rejects showPicker.
        }
    }
    select.focus();
};

export const ChordSelect = ({ song, transpose, set_switcher }: { song: Song; transpose: TransposeDetails; set_switcher?: SetSwitcher }) => {
    const [use_h_notation] = useSetting('use-h-notation');
    const [key, setKey] = useState<string | number>('');
    const [options, setOptions] = useState<ReactElement[]>([]);
    const [hasKey, setHasKey] = useState(false);

    const update_key_changer = useCallback(
        (newKey: string | number, save?: boolean) => {
            transpose.update_key(newKey, save);
            setKey(newKey);
        },
        [transpose],
    );

    const refresh_key_changer = useCallback(() => {
        const newOptions: ReactElement[] = [];
        let newKey: string | number;

        const startKey = transpose.startKeyName;
        if (startKey) {
            trans.keys
                // Show whatever key the song claims it is, and all the keys that are sensible to show as well
                .filter((item) => item.name == startKey || (!item.hidden && (transpose.is_minor ? 'minor' : 'major') in item))
                .map((item) => item.name)
                .map((val) => {
                    const opttext = convert_chord_notation(maybe_convert_solfege(val), !!use_h_notation) + (transpose.is_minor ? 'm' : '');

                    newOptions.push(
                        <option key={val} value={val}>
                            {opttext}
                            {val == startKey && ' ' + t`(Original)`}
                        </option>,
                    );
                });
            newKey = startKey;
        } else {
            for (let i = -11; i < 12; i++)
                newOptions.push(
                    <option key={i} value={i}>
                        {i}
                    </option>,
                );
            newKey = 0;
        }

        setOptions(newOptions);
        setHasKey(!!startKey);
        update_key_changer(newKey);
    }, [transpose, update_key_changer, use_h_notation]);

    const refresh_from_set = useCallback(() => {
        if (SET_DB && set_switcher) {
            SET_DB.get_song_set_details(set_switcher.set_id, song.id).then((details) => {
                if (details && details.song_key !== undefined) update_key_changer(details.song_key);
            });
        }
    }, [song, set_switcher, update_key_changer]);

    useEffect(() => {
        refresh_key_changer();
        refresh_from_set();
    }, [song, transpose, set_switcher, refresh_key_changer, refresh_from_set]);

    const update_save_key = (e: React.ChangeEvent<HTMLSelectElement>) => update_key_changer(e.target.value, true);
    const title = hasKey ? t`Select Key` : t`Transpose by Semitones`;

    return (
        <FormControlLabel
            label={title}
            labelPlacement="start"
            onClick={open_select}
            control={
                <NativeSelect title={title} value={key} onChange={update_save_key}>
                    {options}
                </NativeSelect>
            }
        />
    );
};

export const CapoChange = ({ song_id, transpose, set_switcher }: { song_id: number; transpose: TransposeDetails; set_switcher?: SetSwitcher }) => {
    const [capoValue, setCapoValue] = useState(0);

    const update_capo = useCallback(
        (newCapo: number, save?: boolean) => {
            transpose.update_capo(newCapo, save);
            setCapoValue(newCapo);
        },
        [transpose],
    );

    const refresh_capo = useCallback(() => {
        update_capo(transpose.song_capo || 0);
    }, [transpose, update_capo]);

    const refresh_from_set = useCallback(() => {
        if (SET_DB && set_switcher) {
            SET_DB.get_song_set_details(set_switcher.set_id, song_id).then((details) => {
                if (details && details.capo !== undefined) update_capo(details.capo);
            });
        }
    }, [song_id, set_switcher, update_capo]);

    useEffect(() => {
        refresh_capo();
        refresh_from_set();
    }, [song_id, transpose, set_switcher, refresh_capo, refresh_from_set]);

    const update_save_capo = (e: React.ChangeEvent<HTMLSelectElement>) => update_capo(parseInt(e.target.value, 10), true);

    return (
        <FormControlLabel
            label={t`Capo`}
            labelPlacement="start"
            onClick={open_select}
            control={
                <NativeSelect title={t`Capo`} value={capoValue} onChange={update_save_capo} data-value={capoValue}>
                    {' '}
                    {/* data-value for masking with css during prints */}
                    <option value="0">{t`None`}</option>
                    <option value="1">1</option>
                    <option value="2">2</option>
                    <option value="3">3</option>
                    <option value="4">4</option>
                    <option value="5">5</option>
                    <option value="6">6</option>
                    <option value="7">7</option>
                    <option value="8">8</option>
                    <option value="9">9</option>
                    <option value="10">10</option>
                    <option value="11">11</option>
                </NativeSelect>
            }
        />
    );
};
