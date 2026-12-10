<?php
declare(strict_types=1);

use Migrations\BaseMigration;

/**
 * The tables of the CMS tutorial of the framework's book: users, articles,
 * tags and the join table of articles and tags, with the columns, keys and
 * defaults the tutorial's SQL gives them. The build of the test app copies this
 * migration into config/Migrations/ and runs it (bin/cake migrations migrate);
 * bake then makes the models, controllers and templates from these tables.
 */
class CreateCmsTables extends BaseMigration
{
    public function change(): void
    {
        $this->table('users')
            ->addColumn('email', 'string', ['limit' => 255, 'null' => false])
            ->addColumn('password', 'string', ['limit' => 255, 'null' => false])
            ->addColumn('created', 'datetime', ['null' => true, 'default' => null])
            ->addColumn('modified', 'datetime', ['null' => true, 'default' => null])
            ->addIndex(['email'], ['unique' => true])
            ->create();

        $this->table('articles')
            ->addColumn('user_id', 'integer', ['null' => false])
            ->addColumn('title', 'string', ['limit' => 255, 'null' => false])
            ->addColumn('slug', 'string', ['limit' => 191, 'null' => false])
            ->addColumn('body', 'text', ['null' => true, 'default' => null])
            ->addColumn('published', 'boolean', ['default' => false, 'null' => true])
            ->addColumn('created', 'datetime', ['null' => true, 'default' => null])
            ->addColumn('modified', 'datetime', ['null' => true, 'default' => null])
            ->addIndex(['slug'], ['unique' => true])
            ->addForeignKey('user_id', 'users', 'id')
            ->create();

        $this->table('tags')
            ->addColumn('title', 'string', ['limit' => 191, 'null' => true, 'default' => null])
            ->addColumn('created', 'datetime', ['null' => true, 'default' => null])
            ->addColumn('modified', 'datetime', ['null' => true, 'default' => null])
            ->addIndex(['title'], ['unique' => true])
            ->create();

        $this->table('articles_tags', ['id' => false, 'primary_key' => ['article_id', 'tag_id']])
            ->addColumn('article_id', 'integer', ['null' => false])
            ->addColumn('tag_id', 'integer', ['null' => false])
            ->addForeignKey('tag_id', 'tags', 'id')
            ->addForeignKey('article_id', 'articles', 'id')
            ->create();
    }
}
