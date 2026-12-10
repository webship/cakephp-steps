@must-fail @development
Feature: Assertions that must fail: the app in development
  Each scenario asserts something that is not true on the test app while it runs in development
  (MUST_FAIL_TAGS="@must-fail and @development" runs them). Its steps before the last one pass; the
  last one must fail, with the message its description announces and a hint.

  @js-off
  Scenario: The debug page taken for a plain error page
    Fails with: The page shows debug information: the exception class "RuntimeException"
    Given I am an anonymous user
    When I go to "/test-fixtures/server-error"
    Then the page should not show debug information

  Scenario: A page with the debug toolbar taken for one without
    Fails with: Expected no debug toolbar, but the page carries it (/articles).
    Given I am an anonymous user
    When I go to "/articles"
    Then I should not see the debug toolbar

  Scenario: A panel the debug toolbar does not have
    Fails with: The debug toolbar has no "Queue" panel.
    Given I am an anonymous user
    When I go to "/articles"
    And I open the "Queue" panel of the debug toolbar

  Scenario: A text the panel does not show
    Fails with: Expected the "Sql Log" panel of the debug toolbar to show "DROP TABLE"
    Given I am an anonymous user
    When I go to "/articles"
    And I open the "Sql Log" panel of the debug toolbar
    Then the "Sql Log" panel of the debug toolbar should show "DROP TABLE"

  Scenario: The welcome page taken for another page
    Fails with: Expected not to see the welcome page, but / shows it ("Welcome to
    Given I am a logged in user with the "user" user
    When I go to "/"
    Then I should not see the welcome page
