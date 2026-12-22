import { FAVOURITE_DB, parse_favourites_export } from '../favourite-db';
import { get_translation } from '../langpack';
import { SET_DB } from '../set-db';
import { format_string } from '../util';

function read_file_text(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
        reader.readAsText(file);
    });
}

function download_sets_file() {
    const json = JSON.stringify({ ...SET_DB.export_sets(), favourites: FAVOURITE_DB.export_favourites() }, null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wl-data.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function init_dialog_set_import_export() {
    const page = $('#dialog-set-import-export');
    const success_page = $('#dialog-set-import-success');
    const file_input = page.find('#set-import-file') as JQuery<HTMLInputElement>;
    const status = page.find('#set-import-export-status');
    let close_after_success = false;

    function set_status(text: string, is_error = false) {
        status.text(text).toggleClass('error', is_error);
    }

    function import_file(file: File) {
        set_status('');
        read_file_text(file)
            .then((text) => {
                let data: unknown;
                try {
                    data = JSON.parse(text);
                } catch (_e) {
                    throw new Error('Invalid JSON');
                }
                if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('Invalid data file');
                const favourites_raw = (data as Record<string, unknown>).favourites;
                parse_favourites_export(favourites_raw);
                return SET_DB.import_sets(data).then((set_result) =>
                    FAVOURITE_DB.import_favourites(favourites_raw).then((favourite_result) => ({ set_result, favourite_result })),
                );
            })
            .then(({ set_result, favourite_result }) => {
                const sets_status = format_string(get_translation('import_sets_result'), set_result.added, set_result.updated, set_result.skipped);
                const favourites_status = format_string(get_translation('import_favourites_result'), favourite_result.added, favourite_result.skipped);
                success_page.find('#set-import-success-sets').text(sets_status);
                success_page.find('#set-import-success-favourites').text(favourites_status);
                set_status('');
                $.mobile.changePage('#dialog-set-import-success', { role: 'dialog', transition: 'none' });
            })
            .catch((e) => {
                console.error('Error importing sets', e);
                set_status(get_translation('import_sets_failed'), true);
            })
            .finally(() => file_input.val(''));
    }

    page.on('pageinit', () => {
        page.find('#button-set-export').on('click', () => {
            try {
                download_sets_file();
                set_status(get_translation('export_sets_done'));
            } catch (e) {
                console.error('Error exporting sets', e);
                set_status(get_translation('export_sets_failed'), true);
            }
        });

        page.find('#button-set-import').on('click', () => {
            file_input.val('');
            file_input.get(0)?.click();
        });

        file_input.on('change', () => {
            const file = file_input.get(0)?.files?.[0];
            if (file) import_file(file);
        });
    });

    const drop_zone = page.find('#set-import-drop-zone');
    let drag_depth = 0;

    function clear_drag_state() {
        drag_depth = 0;
        drop_zone.removeClass('drag-over');
    }

    page.on('dragenter', (e) => {
        const drag_event = e.originalEvent as DragEvent | undefined;
        if (!drag_event?.dataTransfer) return;
        e.preventDefault();
        drag_depth++;
        drop_zone.addClass('drag-over');
    });

    page.on('dragover', (e) => {
        const drag_event = e.originalEvent as DragEvent | undefined;
        if (!drag_event?.dataTransfer) return;
        e.preventDefault();
        drag_event.dataTransfer.dropEffect = 'copy';
    });

    page.on('dragleave', (e) => {
        const drag_event = e.originalEvent as DragEvent | undefined;
        if (!drag_event?.dataTransfer) return;
        e.preventDefault();
        drag_depth = Math.max(0, drag_depth - 1);
        if (!drag_depth) drop_zone.removeClass('drag-over');
    });

    page.on('drop', (e) => {
        const drag_event = e.originalEvent as DragEvent | undefined;
        if (!drag_event?.dataTransfer) return;
        e.preventDefault();
        clear_drag_state();
        const file = drag_event.dataTransfer.files?.[0];
        if (file) import_file(file);
    });

    success_page.on('pageinit', () => {
        success_page.find('#button-set-import-continue').on('click', () => {
            close_after_success = true;
            success_page.dialog('close');
        });
    });

    page.on('pageshow', () => {
        set_status('');
        clear_drag_state();
        file_input.val('');
        if (close_after_success) {
            close_after_success = false;
            page.dialog('close');
        }
    });
}
