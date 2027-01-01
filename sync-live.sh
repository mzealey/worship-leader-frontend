set -eo pipefail
# Fail the deploy if any translation is missing or the catalogs are stale.
yarn i18n:extract
yarn lint
yarn test:unit
yarn build:test:www
rsync --delete -av build/www/ vps:/home/songs/new/
