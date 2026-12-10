#!/usr/bin/env bash
# Builds the app the suite runs against: the CMS tutorial of the framework's
# book (articles, tags and users, with the Authentication plugin), made from
# the current release of the official app skeleton (cakephp/app) with bake,
# in a DDEV project of type cakephp.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                         (default cakephpsteps)
#   SITE_DIR          the project folder                            (default a new temporary folder)
#   PHP_VERSION       the PHP of the web container                  (default 8.4)
#   ACCOUNT_PASSWORD  the password of the accounts below            (default dD.123123ddd)
#   ENVIRONMENT       production or development                     (default production)
#   ACCOUNTS_ONLY     1: build nothing, give the accounts of the app in SITE_DIR
#                     back their address and password
#   COUNTS_ONLY       1: build nothing, print how many rows each table of the
#                     app in SITE_DIR holds (a run must leave them as it found them)
#   SET_ENVIRONMENT   1: build nothing, switch the app in SITE_DIR to ENVIRONMENT
#
# The accounts are configuration: this script creates them and cucumber.js names
# them; the features never create or delete users.
#   administrator  administrator@example.com  owns the sample articles
#   user           user@example.com           owns nothing
#
# Nothing is installed that the skeleton, bake and the Authentication plugin do
# not bring: no paid package, no trial, no sign-in to any service.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-cakephpsteps}"
PHP_VERSION="${PHP_VERSION:-8.4}"
ACCOUNT_PASSWORD="${ACCOUNT_PASSWORD:-dD.123123ddd}"
ENVIRONMENT="${ENVIRONMENT:-production}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"

case "$ENVIRONMENT" in
  production|development) ;;
  *) echo "ENVIRONMENT must be production or development, not \"$ENVIRONMENT\"." >&2; exit 1 ;;
esac

# The accounts (see the header) and the sample content: two tags and 25
# articles of the administrator, one page of the list and a second one (the
# baked list shows 20 a page), odd ones published. Written through the app's
# own tables by a command of the test app; run again, it gives the accounts
# back their address and password and leaves the content as it is.
write_test_data() {
  local articles="${1:-1}"
  python3 - "$ACCOUNT_PASSWORD" "$articles" > tmp/test-data.json <<'PY'
import json, sys
password, with_articles = sys.argv[1], sys.argv[2] == "1"
data = {
    "accounts": [
        {"email": "administrator@example.com", "password": password},
        {"email": "user@example.com", "password": password},
    ],
    "owner": "administrator@example.com",
    "tags": ["News", "Tips"],
    "articles": [],
}
if with_articles:
    for n in range(1, 26):
        data["articles"].append({
            "title": f"Sample article {n:02d}",
            "slug": f"sample-article-{n:02d}",
            "body": f"The body of sample article {n:02d}.",
            "published": n % 2 == 1,
            "tags": ["News"] if n % 2 else ["Tips"],
        })
print(json.dumps(data))
PY
  mkdir -p src/Command
  cp "$REPO_DIR/site/src/Command/TestDataCommand.php" src/Command/TestDataCommand.php
  ddev exec bin/cake test_data < /dev/null
  rm -f src/Command/TestDataCommand.php tmp/test-data.json
}

# The environment of the app: DEBUG in config/.env (DDEV writes the file). In
# production an error renders the plain error page and the pages carry no
# debug toolbar; in development the debug page and the toolbar show.
set_environment() {
  local debug=false
  [ "$ENVIRONMENT" = "development" ] && debug=true
  sed -i -E "s#^export DEBUG=.*#export DEBUG=\"${debug}\"#" config/.env
  grep -q "^export DEBUG=\"${debug}\"" config/.env || { echo "Could not set DEBUG in config/.env." >&2; exit 1; }
  ddev exec bin/cake cache clear_all < /dev/null > /dev/null
  echo "The app runs in $ENVIRONMENT (DEBUG=${debug})."
}

counts() {
  ddev mysql -N -e "SELECT 'users', COUNT(*) FROM users UNION ALL SELECT 'articles', COUNT(*) FROM articles UNION ALL SELECT 'tags', COUNT(*) FROM tags UNION ALL SELECT 'articles_tags', COUNT(*) FROM articles_tags UNION ALL SELECT 'published', COUNT(*) FROM articles WHERE published = 1 UNION ALL SELECT 'content', MD5(GROUP_CONCAT(CONCAT_WS('|', id, title, slug, body, published, user_id) ORDER BY id)) FROM articles UNION ALL SELECT 'tag titles', MD5(GROUP_CONCAT(title ORDER BY id)) FROM tags" < /dev/null
}

mkdir -p "$SITE_DIR"
cd "$SITE_DIR"

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then
  write_test_data 0
  exit 0
fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then
  counts
  exit 0
fi
if [ "${SET_ENVIRONMENT:-}" = "1" ]; then
  set_environment
  exit 0
fi

# Node.js 24, the line of the Webship Workspace (the app itself needs none).
ddev config --project-type=cakephp --docroot=webroot --project-name="$PROJECT_NAME" --php-version="$PHP_VERSION" --nodejs-version=24
rmdir webroot 2>/dev/null || true
ddev start -y

# The official app skeleton, with Composer in the web container. DDEV writes
# config/.env for it: the address, the database of the project, the mail
# catcher (Mailpit) and DEBUG.
ddev composer create-project --no-interaction --prefer-dist cakephp/app < /dev/null

# The tables of the tutorial, then the models, controllers and templates baked
# from them, in the tutorial's order: before the Authentication plugin is
# loaded (with it loaded, bake writes login code of its own into the users
# controller).
mkdir -p config/Migrations
cp "$REPO_DIR"/site/config/Migrations/*.php config/Migrations/
ddev exec bin/cake migrations migrate < /dev/null
for table in users tags articles; do
  ddev exec bin/cake bake all "$table" --force < /dev/null
done

# The tutorial's Authentication chapter: the plugin, the login page, the
# middleware and service, the component, login and logout, and the hashed
# password.
ddev composer require --no-interaction "cakephp/authentication:^3.0" < /dev/null
ddev exec bin/cake plugin load Authentication < /dev/null
cp "$REPO_DIR/site/templates/Users/login.php" templates/Users/login.php
cp "$REPO_DIR/site/apply-tutorial.php" tmp/apply-tutorial.php
ddev exec php tmp/apply-tutorial.php < /dev/null
rm -f tmp/apply-tutorial.php

# The one page the test app adds: an error nothing catches (the 500 page).
cp "$REPO_DIR/site/src/Controller/TestFixturesController.php" src/Controller/TestFixturesController.php

write_test_data 1

# A test app behaves like a live one: production unless asked otherwise.
set_environment

SITE_URL="$(ddev describe -j < /dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['primary_url'])")"
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
FRAMEWORK="$(ddev exec bin/cake version < /dev/null 2>/dev/null | tr -d '\r' | tail -1 || true)"
AUTH="$(ddev composer show cakephp/authentication < /dev/null 2>/dev/null | awk '$1 == "versions" {print $NF}' || true)"
echo "Built the CMS tutorial app on the framework ${FRAMEWORK:-(unknown version)} with the Authentication plugin ${AUTH:-(unknown version)} at $SITE_URL ($ENVIRONMENT)"
