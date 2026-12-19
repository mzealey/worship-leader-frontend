import { NativeSelect } from '@mui/material';
import { locale_dir, LOCALE_NAMES, LOCALES, useAppLang } from '../i18n';
import { LOCALE_SORT } from '../sort-helpers';

export const UILanguageChooser = (props: React.ComponentProps<typeof NativeSelect>) => {
    const { appLang, setLanguage } = useAppLang();
    const languages = [...LOCALES].sort((a, b) => LOCALE_SORT(LOCALE_NAMES[a], LOCALE_NAMES[b]));

    return (
        <NativeSelect value={appLang} onChange={(e) => setLanguage(e.target.value)} {...props}>
            {languages.map((code) => (
                <option key={code} value={code} dir={locale_dir(code)}>
                    {LOCALE_NAMES[code]}
                </option>
            ))}
        </NativeSelect>
    );
};
