<?php
declare(strict_types=1);

namespace App\Controller;

use Cake\Event\EventInterface;
use RuntimeException;

/**
 * The one page the test app adds to the tutorial app: an error nothing
 * catches, for the 500 page in production and the debug page in development.
 * The fallback routes of the app answer /test-fixtures/server-error with it.
 */
class TestFixturesController extends AppController
{
    public function beforeFilter(EventInterface $event): void
    {
        parent::beforeFilter($event);
        $this->Authentication->allowUnauthenticated(['serverError']);
    }

    public function serverError(): void
    {
        throw new RuntimeException('The test app raised this error on purpose.');
    }
}
