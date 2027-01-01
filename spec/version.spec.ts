import { describe, expect, it } from 'vitest';

import { version_info_from_describe } from '../version.ts';

describe('version_info_from_describe', function () {
    it('uses the tag directly for a clean tagged commit', function () {
        expect(version_info_from_describe('11.0.2-0-g98f3c5e')).toEqual({
            app_version: '11.0.2',
            manifest_version: '11.0.2',
            git_sha: '98f3c5e',
        });
    });

    it('marks a dirty tagged commit as dirty in the app version but keeps a numeric manifest version', function () {
        expect(version_info_from_describe('11.0.2-0-g98f3c5e-dirty')).toEqual({
            app_version: '11.0.2-dirty',
            manifest_version: '11.0.2',
            git_sha: '98f3c5e',
        });
    });

    it('keeps commits after a tag distinct in both versions', function () {
        expect(version_info_from_describe('11.0.2-3-gabcdef0')).toEqual({
            app_version: '11.0.2-3-gabcdef0',
            manifest_version: '11.0.2.3',
            git_sha: 'abcdef0',
        });
    });

    it('handles dirty commits after a tag', function () {
        expect(version_info_from_describe('11.0.2-3-gabcdef0-dirty')).toEqual({
            app_version: '11.0.2-3-gabcdef0-dirty',
            manifest_version: '11.0.2.3',
            git_sha: 'abcdef0',
        });
    });

    it('does not exceed four manifest version parts', function () {
        expect(version_info_from_describe('11.0.2.1-2-gabcdef0')).toEqual({
            app_version: '11.0.2.1-2-gabcdef0',
            manifest_version: '11.0.2.1',
            git_sha: 'abcdef0',
        });
    });

    it('caps large commit distances to the maximum Chrome version component', function () {
        expect(version_info_from_describe('11.0.2-70000-gabcdef0')).toEqual({
            app_version: '11.0.2-70000-gabcdef0',
            manifest_version: '11.0.2.65535',
            git_sha: 'abcdef0',
        });
    });

    it('falls back to a zero version when no tags are reachable', function () {
        expect(version_info_from_describe('abcdef0')).toEqual({
            app_version: '0.0.0-gabcdef0',
            manifest_version: '0.0.0',
            git_sha: 'abcdef0',
        });
        expect(version_info_from_describe('abcdef0-dirty')).toEqual({
            app_version: '0.0.0-gabcdef0-dirty',
            manifest_version: '0.0.0',
            git_sha: 'abcdef0',
        });
    });

    it('rejects unexpected git describe output', function () {
        expect(() => version_info_from_describe('not-a-version')).toThrow('Unrecognised git describe output');
    });
});
