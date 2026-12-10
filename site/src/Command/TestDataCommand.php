<?php
declare(strict_types=1);

namespace App\Command;

use Cake\Command\Command;
use Cake\Console\Arguments;
use Cake\Console\ConsoleIo;

/**
 * Creates the accounts the suite logs in as, or gives them back their address
 * and password, and the sample content the lists need (tags, and articles
 * enough for a second page). The build script copies this command into the
 * app (src/Command/), runs it once and removes it again:
 *
 *   bin/cake test_data
 *
 * It reads tmp/test-data.json:
 *   {"accounts": [{"email": "administrator@example.com", "password": "…"}, …],
 *    "owner": "administrator@example.com", "tags": ["News", "Tips"],
 *    "articles": [{"title": "…", "slug": "…", "body": "…", "published": true, "tags": ["News"]}, …]}
 *
 * The accounts go through the app's own table, so the entity hashes the
 * password the way the app does. Content that is there already (by its slug
 * or title) is left as it is.
 */
class TestDataCommand extends Command
{
    public static function defaultName(): string
    {
        return 'test_data';
    }

    public function execute(Arguments $args, ConsoleIo $io): int
    {
        $data = json_decode((string)file_get_contents(TMP . 'test-data.json'), true, 512, JSON_THROW_ON_ERROR);

        $users = $this->fetchTable('Users');
        foreach ($data['accounts'] ?? [] as $account) {
            $user = $users->find()->where(['email' => $account['email']])->first() ?? $users->newEmptyEntity();
            $user = $users->patchEntity($user, ['email' => $account['email'], 'password' => $account['password']]);
            $users->saveOrFail($user);
            $io->out(sprintf('  account %s', $account['email']));
        }

        $tags = $this->fetchTable('Tags');
        $tagIds = [];
        foreach ($data['tags'] ?? [] as $title) {
            $tag = $tags->find()->where(['title' => $title])->first();
            if ($tag === null) {
                $tag = $tags->saveOrFail($tags->newEntity(['title' => $title]));
            }
            $tagIds[$title] = $tag->id;
        }

        if (!empty($data['articles'])) {
            $owner = $users->find()->where(['email' => $data['owner']])->firstOrFail();
            $articles = $this->fetchTable('Articles');
            $made = 0;
            foreach ($data['articles'] as $item) {
                if ($articles->exists(['slug' => $item['slug']])) {
                    continue;
                }
                $article = $articles->newEntity([
                    'user_id' => $owner->id,
                    'title' => $item['title'],
                    'slug' => $item['slug'],
                    'body' => $item['body'],
                    'published' => $item['published'],
                    'tags' => ['_ids' => array_map(fn ($t) => $tagIds[$t], $item['tags'] ?? [])],
                ], ['associated' => ['Tags']]);
                $articles->saveOrFail($article, ['associated' => ['Tags']]);
                $made++;
            }
            $io->out(sprintf('  %d article(s) added, %d there already', $made, count($data['articles']) - $made));
        }

        return static::CODE_SUCCESS;
    }
}
