import { execFileSync } from 'node:child_process';

export interface VersionInfo {
    app_version: string;
    manifest_version: string;
    git_sha: string;
}

const TAGGED_DESCRIBE = /^(\d+(?:\.\d+){0,3})-(\d+)-g([0-9a-f]+)(-dirty)?$/;
const UNTAGGED_DESCRIBE = /^([0-9a-f]+)(-dirty)?$/;

// Parse the output of `git describe --tags --long --dirty --always --match '[0-9]*'`.
// App versions use the tag on a clean tagged commit and the full describe string otherwise.
// Extension manifests need 1-4 numeric parts, so commits after a tag get the commit distance
// appended as a fourth part; dirty or untagged builds cannot be represented exactly there.
export function version_info_from_describe(describe: string): VersionInfo {
    const trimmed = describe.trim();

    const tagged = TAGGED_DESCRIBE.exec(trimmed);
    if (tagged) {
        const [, tag, distance_text, sha, dirty_suffix] = tagged;
        const distance = Number(distance_text);
        const dirty = Boolean(dirty_suffix);
        const app_version = distance === 0 ? (dirty ? `${tag}-dirty` : tag) : trimmed;

        let manifest_version = tag;
        if (distance > 0 && tag.split('.').length < 4) {
            manifest_version = `${tag}.${Math.min(distance, 65535)}`;
        }

        return { app_version, manifest_version, git_sha: sha };
    }

    const untagged = UNTAGGED_DESCRIBE.exec(trimmed);
    if (untagged) {
        const [, sha, dirty_suffix] = untagged;
        return {
            app_version: `0.0.0-g${sha}${dirty_suffix ? '-dirty' : ''}`,
            manifest_version: '0.0.0',
            git_sha: sha,
        };
    }

    throw new Error(`Unrecognised git describe output: ${describe}`);
}

export function get_version_info(cwd = process.cwd()): VersionInfo {
    let describe = '';
    try {
        describe = execFileSync('git', ['describe', '--tags', '--long', '--dirty', '--always', '--match', '[0-9]*'], {
            cwd,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
    } catch {
        // Fall through to the untagged fallback below.
    }

    if (describe) {
        try {
            return version_info_from_describe(describe);
        } catch {
            // Fall through to the untagged fallback below.
        }
    }

    let git_sha = 'unknown';
    try {
        git_sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
            cwd,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
    } catch {
        // Keep the unknown fallback when git is unavailable.
    }

    return { app_version: '0.0.0', manifest_version: '0.0.0', git_sha };
}
