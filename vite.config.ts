// TODO:
// - inline splash if www prod
// - Play with js minification options?
// - chrome(+ edge?) build cannot have any inline js in it...
import { lingui } from '@lingui/vite-plugin';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
import legacy from '@vitejs/plugin-legacy';
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { posix, resolve as resolve_path } from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin, type PluginOption, type UserConfig } from 'vite';
import { DynamicPublicDirectory } from 'vite-multiple-assets';
import circleDependency from 'vite-plugin-circular-dependency';
import eslint from 'vite-plugin-eslint';
import { createHtmlPlugin } from 'vite-plugin-html';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';
import { MACRO_TRANSFORM_OPTIONS } from './lingui.config.ts';
import package_conf from './package.json' with { type: 'json' };
import { get_version_info } from './version.ts';
import web_manifest from './web-manifest.json' with { type: 'json' };

const browserslist: Record<string, string | string[]> = {
    // Let www build use the default targets from package.json
    www: package_conf.browserslist,
    chrome: 'since 2023 and chrome > 0',
    edge: 'since 2023 and edge > 0',
    phonegap: [
        'since 2019 and chrome > 0', // cordova-android 12
        'ios >= 11', // cordova-ios 7
    ],
    editor: ['last 2 versions', 'last 10 chrome versions', 'since 2020', 'not ie <= 11'],
};

// UserConfig, but with the pieces we mutate below guaranteed to exist
interface AppConfig extends UserConfig {
    build: NonNullable<UserConfig['build']>;
    plugins: PluginOption[];
}

// Third-party packages include React Server Component "use client" directives
// which are irrelevant when bundling for our client-side app.
type BuildOnLog = NonNullable<NonNullable<AppConfig['build']['rolldownOptions']>['onLog']>;
const on_build_log: BuildOnLog = (level, log, default_handler) => {
    if (
        level === 'warn' &&
        typeof log === 'object' &&
        log.code === 'MODULE_LEVEL_DIRECTIVE' &&
        typeof log.message === 'string' &&
        log.message.includes('"use client"') &&
        log.message.includes('node_modules/')
    ) {
        return;
    }
    default_handler(level, log);
};

type HtmlPluginOptions = NonNullable<Parameters<typeof createHtmlPlugin>[0]>;
type HtmlPages = NonNullable<HtmlPluginOptions['pages']>;

// Inline the app stylesheet into the built HTML. This removes a render-blocking
// request from the critical path, which matters a lot on slow mobile connections.
// Stylesheet URLs are rewritten to stay valid from the HTML document location.
function inline_css_plugin(): Plugin {
    const as_text = (source: string | Uint8Array) => (typeof source === 'string' ? source : Buffer.from(source).toString('utf8'));

    return {
        name: 'inline-app-css',
        apply: 'build',
        enforce: 'post',
        generateBundle(_options, bundle) {
            const css_by_file = new Map<string, string>();
            for (const [file_name, output] of Object.entries(bundle)) {
                if (output.type === 'asset' && file_name.endsWith('.css')) {
                    css_by_file.set(file_name, as_text(output.source));
                }
            }
            if (!css_by_file.size) return;

            for (const [file_name, output] of Object.entries(bundle)) {
                if (output.type !== 'asset' || !file_name.endsWith('.html')) continue;
                // The live song template is rendered by the Perl backend at
                // arbitrary page paths; keep its external asset links untouched.
                if (file_name.includes('song_templ')) continue;

                const html_dir = posix.dirname(file_name);
                const html = as_text(output.source).replace(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/g, (tag) => {
                    const href = /\bhref=["']([^"']+)["']/.exec(tag)?.[1];
                    if (!href) return tag;

                    const css_file = posix.normalize(posix.join(html_dir, href.replace(/^\.\//, '')));
                    const css = css_by_file.get(css_file);
                    if (!css) return tag;

                    const css_dir = posix.dirname(css_file);
                    const rewritten = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (match, quote: string, raw_url: string) => {
                        if (/^(?:data:|https?:|#|\/)/.test(raw_url)) return match;
                        const asset = posix.normalize(posix.join(css_dir, raw_url));
                        let relative = posix.relative(html_dir, asset);
                        if (!relative.startsWith('.')) relative = `./${relative}`;
                        return `url(${quote}${relative}${quote})`;
                    });
                    return `<style>${rewritten}</style>`;
                });
                output.source = html;
            }
        },
    };
}

export default defineConfig(({ command, mode }) => {
    const build_type = mode == 'development' || mode == 'test' ? 'www' : mode;
    if (!build_type) throw new Error('Must specify build type eg --mode=www');

    // TODO use import.meta.env.PROD and NODE_ENV
    const is_production = command === 'build';
    const is_watch = mode != 'test' && mode != 'serve'; // Bit of a nasty hack as --watch detail is not passed in

    const version_info = get_version_info();

    process.env.VITE_BUILD_TYPE = build_type;
    process.env.VITE_DEBUG = String(!is_production);
    process.env.VITE_APP_VERSION = is_production ? version_info.app_version : 'debug';
    process.env.VITE_BUILD_DATE = new Date().toISOString();
    process.env.VITE_GIT_SHA = version_info.git_sha;
    //process.env.VITE_API_HOST = is_production ? 'https://songs.worshipleaderapp.com' : process.env.VITE_API_HOST;

    const config: AppConfig = {
        //root: 'src',
        // Copied by the DynamicPublicDirectory plugin

        //base: './',
        server: {
            // TODO: Figure out why this not working with too many open files
            //watch: null,
        },
        publicDir: false,
        optimizeDeps: {
            rolldownOptions: {},
        },
        build: {
            cssMinify: 'esbuild',
            reportCompressedSize: false,
            commonjsOptions: {
                include: [/abc2svg/, /node_modules/],
            },
        },

        plugins: [lingui({ macroTransform: MACRO_TRANSFORM_OPTIONS }), viteCommonjs(mode === 'test' ? { include: ['abc2svg'] } : {})],

        resolve: {
            tsconfigPaths: true,
            alias: [
                { find: /^react$/, replacement: fileURLToPath(new URL('./src/preact-compat.mjs', import.meta.url)) },
                { find: /^react\/jsx-runtime$/, replacement: 'preact/compat/jsx-runtime' },
                { find: /^react\/jsx-dev-runtime$/, replacement: 'preact/compat/jsx-dev-runtime' },
                { find: /^react\/compiler-runtime$/, replacement: 'preact/compat/compiler-runtime' },
                { find: /^react-dom$/, replacement: 'preact/compat' },
                { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
                { find: /^react-dom\/test-utils$/, replacement: 'preact/compat/test-utils' },
                { find: /^react-dom\/server$/, replacement: 'preact/compat/server' },
            ],
        },
    };

    // Add in linting plugins on dev only - on prod they take a long time (~70% of the runtime), and probably not
    // useful anyway.
    if (is_watch) {
        config.plugins.push(
            eslint({
                //lintOnStart: true,
                include: ['src/**/*.{js,jsx,ts,tsx}'],
            }),
            circleDependency(),
        );
    }

    if (build_type == 'phonegap') config.base = '/android_asset/www';
    if (build_type == 'www') config.base = ''; // relative base

    if (build_type == 'editor') {
        config.build.rolldownOptions = {
            onLog: on_build_log,
            checks: { bundlerTimings: false },
            input: {
                'common-functions': 'src/common-functions.js',
            },
            output: {
                entryFileNames: '[name].js',
                minify: {
                    mangle: {
                        keepNames: true,
                    },
                },
            },
        };
        config.build.copyPublicDir = false;
    } else {
        const html_pages: HtmlPages = [
            {
                filename: 'index.html',
                template: 'index.html',
                injectOptions: {
                    data: {
                        htmlWebpackPlugin: {
                            options: {
                                build: build_type,
                                is_production,
                            },
                        },
                    },
                },
            },
            {
                filename: 'presentor.html',
                template: 'presentor.html',
            },
            {
                filename: 'songbook-viewer.html',
                template: 'songbook-viewer.html',
            },
        ];

        if (is_production && build_type == 'www') {
            // The html templater is not great but it's the best we have. Seems like it cannot support multiple outputs
            // from the same template for some reason so we have to hack-copy the file.
            // Vite only treats .html inputs as HTML, so build an intermediate .html file and rename it to the final
            // Jinja2 template name once written (see the post-build plugin below).
            const song_template_source = 'song_templ.j2.html';
            copyFileSync('index.html', song_template_source);
            html_pages.push({
                filename: song_template_source,
                template: song_template_source,
                injectOptions: {
                    data: {
                        htmlWebpackPlugin: {
                            options: {
                                build: 'live',
                                is_production,
                            },
                        },
                    },
                },
            });
            config.plugins.push({
                name: 'rename-song-template',
                apply: 'build',
                enforce: 'post',
                writeBundle(options) {
                    const dir = options.dir ?? config.build.outDir;
                    const built = `${dir}/song_templ.j2.html`;
                    if (existsSync(built)) renameSync(built, `${dir}/song_templ.j2`);
                },
            });

            // Pre-build compressed versions of the files for faster serving from the server
            // TODO: Works fine, but probably no need with apache, only on nginx
            // Needs vite-plugin-compression
            /*
            config.plugins.push(
                viteCompression({ verbose: false }),
                viteCompression({ algorithm: 'brotliCompress', verbose: false }),
            );
            */
        }

        config.plugins.push(
            // Additional public directory on a per-build basis to allow eg public-www specifically for the www build
            DynamicPublicDirectory([
                {
                    input: `public/all/**`,
                    output: '',
                    watch: is_watch,
                },
                {
                    input: `public/${build_type}/**`,
                    output: '',
                    watch: is_watch,
                },
            ]),

            createHtmlPlugin({ pages: html_pages }),
        );

        if (is_production && (build_type === 'chrome' || build_type === 'edge')) {
            // Extension manifests require a numeric version, so inject the git-derived version
            // into the copied manifest rather than maintaining a version in the source JSON.
            let out_dir = config.build.outDir ?? 'dist';
            config.plugins.push({
                name: 'set-extension-manifest-version',
                apply: 'build',
                enforce: 'post',
                writeBundle(options) {
                    if (options.dir) out_dir = options.dir;
                },
                closeBundle() {
                    const manifest_path = resolve_path(out_dir, 'manifest.json');
                    if (!existsSync(manifest_path)) {
                        throw new Error(`Extension manifest not found at ${manifest_path}`);
                    }
                    const manifest = JSON.parse(readFileSync(manifest_path, 'utf8'));
                    manifest.version = version_info.manifest_version;
                    writeFileSync(manifest_path, `${JSON.stringify(manifest, null, 4)}\n`);
                },
            });
        }

        // TODO: The legacy shim seems to break phonegap build for some reason on my phone - causes the js to load twice
        if (build_type == 'www' && mode != 'test') {
            //|| build_type == 'phonegap' ) {
            config.plugins.push(
                legacy({
                    // Per https://dev.to/solleedata/supporting-older-browsers-using-vite-2ii
                    targets: browserslist[build_type],
                    // TODO: Is this needed? Likely not given the age of our code.
                    //modernPolyfills: true,
                }),
            );
        }

        config.build.assetsInlineLimit = (filePath, content) => {
            // Stuff to never inline. We could use ?no-inline but this then breaks sw caching
            if (filePath.endsWith('.woff2')) return false;
            return content.length < 7000;
        };

        config.build.rolldownOptions = {
            onLog: on_build_log,
            checks: { bundlerTimings: false },
            output: {
                // Rolldown's default automatic splitting creates a separate tiny chunk for every
                // module shared by a different combination of lazy routes/components. Merge small
                // shared modules into vendor and app-common chunks loaded with the app, while
                // leaving larger shared modules as separate chunks so lazy features stay lazy.
                codeSplitting: {
                    groups: [
                        {
                            name: 'vendor',
                            test: /[\\/]node_modules[\\/]/,
                            minShareCount: 2,
                            maxModuleSize: 20000,
                            priority: 20,
                        },
                        { name: 'common', minShareCount: 2, maxModuleSize: 20000, priority: 10 },
                    ],
                },
                assetFileNames: ({ originalFileNames }) => {
                    if (originalFileNames.length == 1) {
                        if (originalFileNames[0].endsWith('.wasm')) return originalFileNames[0];
                        else if (/^fonts\//.test(originalFileNames[0])) return originalFileNames[0];
                    }
                    return 'assets/[name]-[hash][extname]';
                },
            },
        };
    }

    if (is_production && build_type == 'www') {
        config.plugins.push(
            inline_css_plugin(),
            VitePWA({
                registerType: 'autoUpdate',
                injectRegister: false,
                // Temporarily disable the service worker: keep generating sw.js
                // as a self-destroying worker so existing installs unregister
                // and clear their caches, then remove this to re-enable it later.
                selfDestroying: true,
                workbox: {
                    // Ignore legacy browser bundles (including legacy CSS/other assets)
                    globIgnores: ['**/*legacy*', '**/song_templ*'],

                    globPatterns: [
                        // The default which we now overrode.
                        '**/*.{js,css}',

                        'index.html',
                        'presentor.html',
                        'songbook-viewer.html',

                        // Ensure sqlite works offline correctly
                        '**/*.wasm',

                        // Cache a few fonts, the rest will be automatically cached
                        // if used. woff2 support is basically the same as service worker
                        // browser support so prefetching should be good.
                        'fonts/misc-symbols.woff2',

                        'chords.json',
                        'silence.mp3', // safari hack only...

                        // favicons
                        'assets/worshipleader-*.png',
                        'icon-192.png',
                        'icon-512.png',

                        // Always have fallback splash cached, other locales will only be
                        // cached on request.
                        'splashscreens/en.jpg',

                        // Generated by util/list_current_unidecode_pages.pl based
                        // on chars in the database Cache the most commonly used
                        // unidecode pages
                        'unidecode/data/x00.json',
                        'unidecode/data/x01.json',
                        'unidecode/data/x02.json',
                        'unidecode/data/x04.json',
                        'unidecode/data/x05.json',
                        'unidecode/data/x06.json',
                        'unidecode/data/x0e.json',
                        'unidecode/data/x18.json',
                        'unidecode/data/x20.json',
                        'unidecode/data/x4e.json',
                        'unidecode/data/x4f.json',
                        'unidecode/data/x54.json',
                        'unidecode/data/x57.json',
                        'unidecode/data/x59.json',
                        'unidecode/data/x5f.json',
                        'unidecode/data/x62.json',
                        'unidecode/data/x65.json',
                        'unidecode/data/x67.json',
                        'unidecode/data/x76.json',
                        'unidecode/data/xff.json',
                    ],
                },
                manifest: web_manifest as Partial<ManifestOptions>,
            }),
        );
    }

    // Guard against Jinja syntax from the live/song template leaking into normal HTML output for any build type.
    config.plugins.push({
        name: 'check-no-jinja-leak',
        apply: 'build',
        enforce: 'post',
        generateBundle(_options, bundle) {
            for (const [fileName, output] of Object.entries(bundle)) {
                if (output.type !== 'asset' || !/\.html?$/i.test(fileName)) continue;
                if (/(^|\/)song_templ\.j2(\.html)?$/.test(fileName)) continue;
                const source = typeof output.source === 'string' ? output.source : Buffer.from(output.source).toString('utf8');
                // Minified CSS can legitimately contain sequences like `{ #id`
                // (minified as `{#id`), so check only the HTML/script around it.
                const check_source = source.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (style) => style.replace(/[^\n]/g, ' '));
                const match = /\{\{|\{%|\{#/.exec(check_source);
                if (match) {
                    const line = check_source.slice(0, match.index).split('\n').length;
                    throw new Error(`Jinja template syntax "${match[0]}" leaked into ${fileName} (line ${line})`);
                }
            }
        },
    });

    return config;
});
