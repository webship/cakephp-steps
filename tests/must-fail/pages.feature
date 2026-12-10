@must-fail
Feature: Assertions that must fail: the pages of the framework
  Each scenario asserts something that is not true on the test app. Its steps before the last one
  pass; the last one must fail, with the message its description announces and a hint.

  Scenario: A page of the app taken for the 404 page
    Fails with: Expected the 404 error page, but the browser shows HTTP 200
    Given I am an anonymous user
    When I go to "/users/login"
    Then I should see the 404 error page

  @js-off
  Scenario: The 404 page taken for another page
    Fails with: Expected not to see the 404 error page, but the browser shows it (HTTP 404, "Error", heading "Not Found")
    Given I am an anonymous user
    When I go to "/no-such-page-of-the-app"
    Then I should not see the 404 error page

  @js-off
  Scenario: The plain 500 page taken for the debug page
    Fails with: Expected the page to show debug information, but it shows none (HTTP 500, "Error").
    Given I am an anonymous user
    When I go to "/test-fixtures/server-error"
    Then the page should show debug information

  Scenario: The login page taken for the welcome page
    Fails with: Expected the welcome page at /users/login, but it lacks a main heading that starts with "Welcome to"
    Given I am an anonymous user
    When I go to "/users/login"
    Then I should see the welcome page

  Scenario: The checks of the welcome page read on another page
    Fails with: The page shows no checks of the installation (/users/login).
    Given I am an anonymous user
    When I go to "/users/login"
    Then the welcome page should report no problems

  Scenario: A live page taken for one with the debug toolbar
    Fails with: Expected the debug toolbar, but the page has none (/articles).
    Given I am an anonymous user
    When I go to "/articles"
    Then I should see the debug toolbar

  Scenario: A panel of a debug toolbar a live page does not carry
    Fails with: The page has no debug toolbar to open the "Sql Log" panel of (/articles).
    Given I am an anonymous user
    When I go to "/articles"
    And I open the "Sql Log" panel of the debug toolbar

  Scenario: A panel read when none is open
    Fails with: No panel of the debug toolbar is open to read "Sql Log" from.
    Given I am an anonymous user
    When I go to "/articles"
    Then the "Sql Log" panel of the debug toolbar should show "Total Queries"
