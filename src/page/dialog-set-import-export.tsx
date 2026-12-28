import { t } from '@lingui/core/macro';
import { Button, DialogContentText, Typography } from '@mui/material';
import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useIsPlayerMode } from '../app-mode';
import { AppDialog } from '../component/app-dialog';
import * as Icon from '../component/icons';
import { FAVOURITE_DB, parse_favourites_export } from '../favourite-db';
import { SET_DB } from '../set-db';
import { apply_settings_dump, export_settings_dump, parse_settings_dump } from '../settings-store';
import { useDialog } from '../use-dialog';

function read_file_text(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
        reader.readAsText(file);
    });
}

function download_sets_file() {
    const json = JSON.stringify(
        {
            ...SET_DB.export_sets(),
            favourites: FAVOURITE_DB.export_favourites(),
            settings: export_settings_dump(),
        },
        null,
        2,
    );
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'worship-leader-data.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface ImportResult {
    sets: string;
    favourites: string;
}

interface Status {
    text: string;
    error?: boolean;
}

interface PageSetImportExportProps {
    onClose?: () => void;
}

export const PageSetImportExport = ({ onClose }: PageSetImportExportProps) => {
    const isPlayer = useIsPlayerMode();
    const { closed, handleClose } = useDialog(onClose);
    const file_input_ref = useRef<HTMLInputElement>(null);
    const drag_depth = useRef(0);
    const [status, setStatus] = useState<Status>({ text: '' });
    const [import_result, setImportResult] = useState<ImportResult | null>(null);
    const [drag_over, setDragOver] = useState(false);

    function set_status(text: string, error = false) {
        setStatus({ text, error });
    }

    function handle_export() {
        try {
            download_sets_file();
            set_status(t`Downloaded`);
        } catch (e) {
            console.error('Error exporting sets', e);
            set_status(t`Could not export data`, true);
        }
    }

    const import_file = useCallback(
        async (file: File) => {
            setStatus({ text: '' });
            try {
                const text = await read_file_text(file);
                const data: unknown = JSON.parse(text);
                if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('Invalid data file');
                const favourites_raw = (data as Record<string, unknown>).favourites;
                const settings_raw = (data as Record<string, unknown>).settings;
                const settings_to_import = settings_raw === undefined ? undefined : parse_settings_dump(settings_raw);
                parse_favourites_export(favourites_raw);
                const set_result = await SET_DB.import_sets(data);
                const favourite_result = await FAVOURITE_DB.import_favourites(favourites_raw);
                if (settings_to_import) apply_settings_dump(settings_to_import);
                const { added, updated, skipped } = set_result;
                const { added: fav_added, skipped: fav_skipped } = favourite_result;
                setImportResult({
                    sets: isPlayer
                        ? t`Playlists: ${added} added, ${updated} updated, ${skipped} skipped`
                        : t`Sets: ${added} added, ${updated} updated, ${skipped} skipped`,
                    favourites: t`Favourites: ${fav_added} added, ${fav_skipped} skipped`,
                });
                setStatus({ text: '' });
            } catch (e) {
                console.error('Error importing sets', e);
                setStatus({ text: t`Could not import data - check that the file is a valid export`, error: true });
            } finally {
                if (file_input_ref.current) file_input_ref.current.value = '';
            }
        },
        [isPlayer],
    );

    const clear_drag_state = useCallback(() => {
        drag_depth.current = 0;
        setDragOver(false);
    }, []);

    useEffect(() => {
        if (closed || import_result) return;

        const handle_drag_enter = (e: DragEvent) => {
            if (!e.dataTransfer) return;
            e.preventDefault();
            drag_depth.current++;
            setDragOver(true);
        };

        const handle_drag_over = (e: DragEvent) => {
            if (!e.dataTransfer) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        };

        const handle_drag_leave = (e: DragEvent) => {
            if (!e.dataTransfer) return;
            e.preventDefault();
            drag_depth.current = Math.max(0, drag_depth.current - 1);
            if (!drag_depth.current) setDragOver(false);
        };

        const handle_drop = (e: DragEvent) => {
            if (!e.dataTransfer) return;
            e.preventDefault();
            clear_drag_state();
            const file = e.dataTransfer.files?.[0];
            if (file) void import_file(file);
        };

        window.addEventListener('dragenter', handle_drag_enter);
        window.addEventListener('dragover', handle_drag_over);
        window.addEventListener('dragleave', handle_drag_leave);
        window.addEventListener('drop', handle_drop);
        return () => {
            window.removeEventListener('dragenter', handle_drag_enter);
            window.removeEventListener('dragover', handle_drag_over);
            window.removeEventListener('dragleave', handle_drag_leave);
            window.removeEventListener('drop', handle_drop);
            clear_drag_state();
        };
    }, [closed, import_result, import_file, clear_drag_state]);

    function handle_file_change(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (file) void import_file(file);
    }

    function open_file_picker() {
        const input = file_input_ref.current;
        if (!input) return;
        input.value = '';
        input.click();
    }

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            title={import_result ? t`Import Complete` : t`Import/Export`}
            actions={
                import_result ? (
                    <Button color="primary" variant="contained" onClick={handleClose}>
                        {t`Continue`}
                    </Button>
                ) : (
                    <Button onClick={handleClose}>{t`Close`}</Button>
                )
            }
        >
            {import_result ? (
                <div className="set-import-result">
                    <Typography component="p" variant="body1">
                        {import_result.sets}
                    </Typography>
                    <Typography component="p" variant="body1">
                        {import_result.favourites}
                    </Typography>
                </div>
            ) : (
                <div className="set-import-export">
                    <DialogContentText>
                        {isPlayer
                            ? t`Download all your playlists, favourites and settings as a Worship Leader data file which can be imported on another device.`
                            : t`Download all your sets, favourites and settings as a Worship Leader data file which can be imported on another device.`}
                    </DialogContentText>
                    <Button
                        id="button-set-export"
                        variant="contained"
                        color="primary"
                        fullWidth
                        startIcon={<Icon.Download />}
                        onClick={handle_export}
                        className="set-import-export-button"
                    >
                        {isPlayer ? t`Export Playlists and Favourites` : t`Export Sets and Favourites`}
                    </Button>

                    <hr className="set-import-export-divider" />

                    <div id="set-import-drop-zone" className={clsx('set-import-drop-zone', drag_over && 'drag-over')}>
                        <DialogContentText>
                            {isPlayer
                                ? t`Import or drag and drop a Worship Leader data file. Existing playlists and favourites are kept; playlists with the same ID are updated if the imported copy is newer.`
                                : t`Import or drag and drop a Worship Leader data file. Existing sets and favourites are kept; sets with the same ID are updated if the imported copy is newer.`}
                        </DialogContentText>
                        <input
                            ref={file_input_ref}
                            type="file"
                            id="set-import-file"
                            accept=".json,application/json"
                            style={{ display: 'none' }}
                            onChange={handle_file_change}
                        />
                        <Button
                            id="button-set-import"
                            variant="outlined"
                            color="primary"
                            fullWidth
                            startIcon={<Icon.Upload />}
                            onClick={open_file_picker}
                            className="set-import-export-button"
                        >
                            {isPlayer ? t`Import Playlists and Favourites` : t`Import Sets and Favourites`}
                        </Button>
                    </div>

                    {status.text ? (
                        <Typography
                            component="p"
                            variant="body2"
                            role={status.error ? 'alert' : 'status'}
                            color={status.error ? 'error' : 'text.secondary'}
                            className="set-import-export-status"
                        >
                            {status.text}
                        </Typography>
                    ) : null}
                </div>
            )}
        </AppDialog>
    );
};
