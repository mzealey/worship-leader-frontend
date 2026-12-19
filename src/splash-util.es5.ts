// Very lightweight file of functions used in splash screen so we dont need to import a big dependency tree
import { BUILD_TYPE } from './globals';

let seems_like_a_bot = false;
let bot_detection: Promise<boolean> | undefined;

function is_automated_browser(): boolean {
    // Headless/automation user agents (including Lighthouse's emulated mobile
    // UA, which sets navigator.webdriver) can be detected synchronously. Do not
    // pull in and execute the heavier botd bundle for these.
    return /bot|headless/i.test(window.navigator.userAgent) || window.navigator.webdriver === true;
}

export function is_bot(): boolean {
    if (BUILD_TYPE != 'www') return false;

    // Lightweight check as well as the heavier background one below
    return is_automated_browser() || seems_like_a_bot;
}

async function run_bot_detection(): Promise<boolean> {
    try {
        const { load: bot_setup } = await import('@fingerprintjs/botd');
        const botd = await bot_setup();
        const result = await botd.detect();
        seems_like_a_bot = result.bot;
        return result.bot;
    } catch {
        return false;
    }
}

// Wait for the background bot detection to finish. This is needed before
// deciding between online and offline database at startup.
export async function detect_bot(): Promise<boolean> {
    if (BUILD_TYPE != 'www') return false;
    if (is_automated_browser()) return true;
    if (!bot_detection) bot_detection = run_bot_detection();
    return bot_detection;
}

export const decode_uri_parameter = (param: string): string => decodeURIComponent(param).replace(/\+/g, ' ');

// Return the hash query string as k/v object
export function parse_search(loc?: string): Record<string, string> {
    const source = loc ? loc.replace(/^.*?#/, '') : window.location.hash;
    const [, query] = source.match(/[^?]*\?(.*)/) || [];
    if (!query) return {};

    const vars = query.split('&');
    const hash_args: Record<string, string> = {};
    for (let i = 0; i < vars.length; i++) {
        const [key, val = ''] = vars[i].split('=');
        if (!key.length) continue;
        hash_args[decode_uri_parameter(key)] = decode_uri_parameter(val);
    }
    return hash_args;
}
export const gup = (name: string, loc?: string): string | undefined => parse_search(loc)[name];
