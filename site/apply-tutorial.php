<?php
declare(strict_types=1);

/**
 * The Authentication chapter of the CMS tutorial of the framework's book,
 * applied to the baked app: the Authentication plugin's middleware and
 * service in src/Application.php, its component in AppController, the login
 * and logout actions in UsersController (login and add open to visitors),
 * the index and view of the articles open to visitors, and the password hashed
 * by the User entity. Each change is made at a line the skeleton or bake
 * writes; when that line is not there, the script stops and says which.
 *
 * The build script copies it into the app and runs it from the app's root:
 *
 *   php tmp/apply-tutorial.php
 */

function edit(string $file, string $anchor, string $replacement, string $marker): void
{
    $code = (string)file_get_contents($file);
    if (str_contains($code, $marker)) {
        return;
    }
    if (!str_contains($code, $anchor)) {
        fwrite(STDERR, "apply-tutorial: {$file} has no line \"" . trim(strtok($anchor, "\n")) . "\" to change.\n");
        exit(1);
    }
    file_put_contents($file, preg_replace('/' . preg_quote($anchor, '/') . '/', addcslashes($replacement, '\\$'), $code, 1));
    echo "  {$file}\n";
}

/** Add methods before the closing brace of a class. */
function append(string $file, string $methods, string $marker): void
{
    $code = (string)file_get_contents($file);
    if (str_contains($code, $marker)) {
        return;
    }
    $end = strrpos($code, '}');
    if ($end === false) {
        fwrite(STDERR, "apply-tutorial: {$file} has no class body.\n");
        exit(1);
    }
    file_put_contents($file, substr($code, 0, $end) . $methods . "}\n");
    echo "  {$file}\n";
}

// src/Application.php: the service provider, the middleware after the body parser, and the service.
$app = 'src/Application.php';
edit($app, "use Cake\\Core\\Configure;\n", "use Authentication\\AuthenticationService;\nuse Authentication\\AuthenticationServiceInterface;\nuse Authentication\\AuthenticationServiceProviderInterface;\nuse Authentication\\Identifier\\AbstractIdentifier;\nuse Authentication\\Middleware\\AuthenticationMiddleware;\nuse Cake\\Core\\Configure;\n", 'use Authentication\\AuthenticationService;');
edit($app, "use Cake\\Routing\\Middleware\\RoutingMiddleware;\n", "use Cake\\Routing\\Middleware\\RoutingMiddleware;\nuse Cake\\Routing\\Router;\nuse Psr\\Http\\Message\\ServerRequestInterface;\n", 'use Cake\\Routing\\Router;');
edit($app, 'class Application extends BaseApplication', 'class Application extends BaseApplication implements AuthenticationServiceProviderInterface', 'implements AuthenticationServiceProviderInterface');
edit($app, "->add(new BodyParserMiddleware())\n", "->add(new BodyParserMiddleware())\n\n            // Add the AuthenticationMiddleware. It should be after routing and body parser.\n            ->add(new AuthenticationMiddleware(\$this))\n", 'new AuthenticationMiddleware');
append($app, <<<'PHP'

    /**
     * Returns a service provider instance.
     *
     * @param \Psr\Http\Message\ServerRequestInterface $request Request
     * @return \Authentication\AuthenticationServiceInterface
     */
    public function getAuthenticationService(ServerRequestInterface $request): AuthenticationServiceInterface
    {
        $authenticationService = new AuthenticationService([
            'unauthenticatedRedirect' => Router::url('/users/login'),
            'queryParam' => 'redirect',
        ]);

        $fields = [
            AbstractIdentifier::CREDENTIAL_USERNAME => 'email',
            AbstractIdentifier::CREDENTIAL_PASSWORD => 'password',
        ];

        // Load the authenticators, you want session first
        $authenticationService->loadAuthenticator('Authentication.Session');
        // Configure form data check to pick email and password
        $authenticationService->loadAuthenticator('Authentication.Form', [
            'identifier' => [
                'Authentication.Password' => [
                    'fields' => $fields,
                ],
            ],
            'fields' => $fields,
            'loginUrl' => Router::url('/users/login'),
        ]);

        return $authenticationService;
    }

PHP, 'getAuthenticationService');

// AppController: the component, after the Flash component.
edit('src/Controller/AppController.php', "\$this->loadComponent('Flash');\n", "\$this->loadComponent('Flash');\n\n        // Add this line to check authentication result and lock your site\n        \$this->loadComponent('Authentication.Authentication');\n", 'Authentication.Authentication');

// UsersController: login and add open to visitors, the login and logout actions.
append('src/Controller/UsersController.php', <<<'PHP'

    public function beforeFilter(\Cake\Event\EventInterface $event): void
    {
        parent::beforeFilter($event);
        // Configure the login action to not require authentication, preventing
        // the infinite redirect loop issue
        $this->Authentication->allowUnauthenticated(['login', 'add']);
    }

    public function login()
    {
        $this->request->allowMethod(['get', 'post']);
        $result = $this->Authentication->getResult();
        // regardless of POST or GET, redirect if user is logged in
        if ($result && $result->isValid()) {
            // redirect to /articles after login success
            $redirect = $this->request->getQuery('redirect', [
                'controller' => 'Articles',
                'action' => 'index',
            ]);

            return $this->redirect($redirect);
        }
        // display error if user submitted and authentication failed
        if ($this->request->is('post') && !$result->isValid()) {
            $this->Flash->error(__('Invalid username or password'));
        }
    }

    public function logout()
    {
        $result = $this->Authentication->getResult();
        // regardless of POST or GET, redirect if user is logged in
        if ($result && $result->isValid()) {
            $this->Authentication->logout();

            return $this->redirect(['controller' => 'Users', 'action' => 'login']);
        }
    }

PHP, 'public function login()');

// ArticlesController: visitors read the list and an article.
append('src/Controller/ArticlesController.php', <<<'PHP'

    public function beforeFilter(\Cake\Event\EventInterface $event): void
    {
        parent::beforeFilter($event);
        // Configure the index and view actions to not require authentication
        $this->Authentication->addUnauthenticatedActions(['index', 'view']);
    }

PHP, 'addUnauthenticatedActions');

// The User entity hashes the password it is given.
$entity = 'src/Model/Entity/User.php';
edit($entity, "use Cake\\ORM\\Entity;\n", "use Authentication\\PasswordHasher\\DefaultPasswordHasher;\nuse Cake\\ORM\\Entity;\n", 'DefaultPasswordHasher;');
append($entity, <<<'PHP'

    // Automatically hash passwords when they are changed.
    protected function _setPassword(string $password)
    {
        $hasher = new DefaultPasswordHasher();

        return $hasher->hash($password);
    }

PHP, '_setPassword');
