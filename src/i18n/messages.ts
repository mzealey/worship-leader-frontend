import { t } from '@lingui/core/macro';

/**
 * Runtime-selected messages. Keeping the cases here means every string is
 * still written inline with the Lingui macro and therefore extracted.
 */
export function language_name(code: string): string {
    switch (code) {
        case 'aeb':
            return t`Tunisian Arabic (Tounsi)`;
        case 'af':
            return t`Afrikaans`;
        case 'alt':
            return t`Southern Altai`;
        case 'ar':
            return t`Arabic`;
        case 'ar-EN':
            return t`Arabic (Latin script)`;
        case 'ava':
            return t`Avaric`;
        case 'az':
            return t`Azerbaijani`;
        case 'az-RU':
            return t`Azeri (Cyrillic script)`;
        case 'ba':
            return t`Bashkir`;
        case 'be':
            return t`Belarusian`;
        case 'bg':
            return t`Bulgarian`;
        case 'bho-PH':
            return t`Purvanchali (Bhojpuri)`;
        case 'bom':
            return t`Berom`;
        case 'bua':
            return t`Buriat`;
        case 'ceb':
            return t`Cebuano`;
        case 'cho':
            return t`Choctaw`;
        case 'cnh':
            return t`Hakha Chin`;
        case 'crh':
            return t`Crimean Tatar (Cyrillic Script)`;
        case 'cs':
            return t`Czech`;
        case 'de':
            return t`German`;
        case 'dng':
            return t`Dungan`;
        case 'el':
            return t`Greek`;
        case 'en':
            return t`English`;
        case 'es':
            return t`Spanish`;
        case 'et':
            return t`Estonian`;
        case 'fa':
            return t`Persian`;
        case 'fi':
            return t`Finnish`;
        case 'fr':
            return t`French`;
        case 'gag':
            return t`Gagauz`;
        case 'gnb':
            return t`Gangte`;
        case 'ha':
            return t`Hausa`;
        case 'he':
            return t`Hebrew`;
        case 'hr':
            return t`Croatian`;
        case 'hu':
            return t`Hungarian`;
        case 'hy':
            return t`Armenian`;
        case 'ibo':
            return t`Igbo`;
        case 'id':
            return t`Indonesian`;
        case 'iri':
            return t`Irigwe`;
        case 'isk':
            return t`Ishkashimi`;
        case 'it':
            return t`Italian`;
        case 'ka':
            return t`Georgian`;
        case 'ka-EN':
            return t`Georgian (Script: Latin)`;
        case 'kaa':
            return t`Kara-Kalpak`;
        case 'kaa-EN':
            return t`Kara-Kalpak (Script: Latin)`;
        case 'kbd':
            return t`Kabardian`;
        case 'kk':
            return t`Kazakh`;
        case 'kk-CN':
            return t`Kazakh (Arabic script)`;
        case 'kk-EN':
            return t`Kazakh (Latin Script)`;
        case 'kmr':
            return t`Kurdish`;
        case 'kmr-AR':
            return t`Kurdish (Kurmanji, Arabic script)`;
        case 'ko':
            return t`Korean`;
        case 'krc':
            return t`Karachay-Balkar`;
        case 'kv':
            return t`Komi`;
        case 'ky':
            return t`Kyrgyz`;
        case 'ky-CN':
            return t`Kyrgyz (Arabic script)`;
        case 'lg':
            return t`Ganda`;
        case 'lv':
            return t`Latvian`;
        case 'mg':
            return t`Malagasy`;
        case 'mk':
            return t`Macedonian`;
        case 'mn':
            return t`Mongolian`;
        case 'mn-TR':
            return t`Mongolian (Traditional)`;
        case 'nl':
            return t`Dutch`;
        case 'no':
            return t`Norwegian`;
        case 'pdu':
            return t`Kayan`;
        case 'pl':
            return t`Polish`;
        case 'prs':
            return t`Dari`;
        case 'ps':
            return t`Pashto`;
        case 'pt':
            return t`Portuguese`;
        case 'rmc':
            return t`Carpathian Romani`;
        case 'rmn':
            return t`Balkan Romani`;
        case 'ro':
            return t`Romanian`;
        case 'ru':
            return t`Russian`;
        case 'ru-ca':
            return t`Russian (Central Asia)`;
        case 'sgh':
            return t`Shughni`;
        case 'sk':
            return t`Slovak`;
        case 'sq':
            return t`Albanian`;
        case 'sr':
            return t`Serbian`;
        case 'sur':
            return t`Mwaghavuul`;
        case 'sv':
            return t`Swedish`;
        case 'sw':
            return t`Swahili`;
        case 'ta':
            return t`Tamil`;
        case 'tab':
            return t`Tabasaran`;
        case 'te':
            return t`Telugu`;
        case 'tg':
            return t`Tajik`;
        case 'tg-AF':
            return t`Tajik (Script: Arabic)`;
        case 'th':
            return t`Thai`;
        case 'tk':
            return t`Turkmen (Cyrillic script)`;
        case 'tk-AR':
            return t`Turkmen (Arabic script)`;
        case 'tk-EN':
            return t`Turkmen (Latin script)`;
        case 'tly':
            return t`Talysh`;
        case 'tr':
            return t`Turkish`;
        case 'tr-RU':
            return t`Turkish (Cyrillic script)`;
        case 'trp':
            return t`Kokborok`;
        case 'tt':
            return t`Tatar`;
        case 'tyv':
            return t`Tuvinian`;
        case 'udi':
            return t`Udi`;
        case 'udm':
            return t`Udmurt`;
        case 'ug':
            return t`Uyghur (Cyrillic script)`;
        case 'ug-CN':
            return t`Uyghur (Arabic script)`;
        case 'uk':
            return t`Ukrainian`;
        case 'ur':
            return t`Urdu`;
        case 'ur-EN':
            return t`Urdu (Script: Latin)`;
        case 'uz':
            return t`Uzbek (Cyrillic script)`;
        case 'uz-EN':
            return t`Uzbek (Latin script)`;
        case 'xal':
            return t`Kalmyk`;
        case 'yor':
            return t`Yoruba`;
        case 'zh':
            return t`Chinese`;
        case 'zh-pn':
            return t`Chinese (Pinyin)`;
        case 'zza':
            return t`Zaza`;
        default:
            return code;
    }
}

export function setting_label(setting: string): string {
    switch (setting) {
        case 'display-lyrics':
            return t`Display Lyrics? (security measure for people in countries where phones may be searched)`;
        case 'display-chords':
            return t`Display Chords?`;
        case 'show-fingering':
            return t`Show chord fingering for guitar?`;
        case 'use-solfege':
            return t`Chords in Solfège (do re mi)?`;
        case 'chord-color':
            return t`Chord colour`;
        case 'show-key-in-list':
            return t`Show key, time signature and tempo in song list`;
        case 'hide-toolbar-btn':
            return t`Hide top button text to make titles wider`;
        case 'sidebyside':
            return t`Do side-by-side display of translated songs`;
        case 'poweron':
            return t`Don't allow screen to turn off while using program`;
        default:
            return setting;
    }
}

export function notification_message(code: string): string {
    switch (code) {
        case 'langpack-not-loaded':
            return t`Could not change the language - perhaps you are not connected to the internet?`;
        case 'download_file_finished':
            return t`File successfully downloaded`;
        case 'download_file_error':
            return t`There was an error downloading this file`;
        case 'edit_submit_success':
            return t`Thanks! Your song has been submitted, please wait a day or two for it to be added to the database.`;
        case 'copy-success':
            return t`Link copied`;
        case 'copy-error':
            return t`Link could not be copied - press Ctrl+C now to copy it`;
        case 'db-langs-update-succeeded':
            return t`Successfully downloaded and installed your song databases`;
        case 'dbreload_success':
            return t`Database updated`;
        case 'dbreload_failed':
            return t`Database update failed, please check your internet connection`;
        case 'already_in_set':
            return t`This song is already in this set. Can't add a second time.`;
        default:
            return code;
    }
}

export function spinner_message(code: string): string {
    switch (code) {
        case 'initializing':
            return t`Initializing...`;
        default:
            return code;
    }
}

export function song_info_label(type: string): string {
    switch (type) {
        case 'tempo':
            return t`Tempo`;
        case 'timesignature':
            return t`Time Signature`;
        case 'words':
            return t`Words`;
        case 'music':
            return t`Music`;
        case 'wordsandmusic':
            return t`Words and Music`;
        case 'translator':
            return t`Translator`;
        case 'arrangedby':
            return t`Arranged By`;
        case 'copyright':
            return t`Copyright`;
        case 'sref':
            return t`Scripture Reference`;
        default:
            return type;
    }
}

export function solfege_label(letter: string): string {
    switch (letter) {
        case 'A':
            return t`La`;
        case 'B':
            return t`Ti`;
        case 'C':
            return t`Do`;
        case 'D':
            return t`Re`;
        case 'E':
            return t`Mi`;
        case 'F':
            return t`Fa`;
        case 'G':
            return t`So`;
        default:
            return letter;
    }
}

export function section_title(key: string): string {
    switch (key) {
        case 'albums':
            return t`Albums`;
        case 'details':
            return t`Details`;
        case 'translations':
            return t`Translations`;
        case 'tag_str':
            return t`Tags`;
        case 'listen_words':
            return t`Song Recordings`;
        case 'listen_instrumentals':
            return t`Instrumental Recordings`;
        case 'videos':
            return t`Videos`;
        case 'sheet_music':
            return t`Sheet Music`;
        case 'song':
            return t`Song`;
        case 'music':
            return t`Music`;
        case 'song-info':
            return t`Song Info`;
        default:
            return key;
    }
}

export function button_title(key: string): string {
    switch (key) {
        case 'editbtn':
            return t`Correct Song`;
        case 'exit_set':
            return t`Exit Set`;
        case 'newbtn':
            return t`Submit New Song`;
        case 'sidebar_show':
            return t`Show Sidebar`;
        case 'sidebar_hide':
            return t`Hide Sidebar`;
        default:
            return key;
    }
}

export function chord_selector_title(key: string): string {
    switch (key) {
        case 'key_text':
            return t`Select Key`;
        case 'semitone_text':
            return t`Transpose by Semitones`;
        default:
            return '';
    }
}
