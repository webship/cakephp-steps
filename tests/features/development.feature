@development
Feature: The app in development
  As a developer of the app
  I want the debug page, the debug toolbar and the welcome page while debug is on
  So that I see what the app did, and what is wrong with the installation

  These scenarios need the app in development (DEBUG=true): CUCUMBER_TAGS=@development runs them.

  @js-off
  Scenario: An error nothing catches shows the debug page
    Given I am an anonymous user
    When I go to "/test-fixtures/server-error"
    Then the response status code should be 500
    And the page should show debug information
    And I should see "The test app raised this error on purpose."
    And I should not see the 500 error page

  Scenario: The debug toolbar shows what the app did for the page
    Given I am an anonymous user
    When I go to "/articles"
    Then I should see the debug toolbar
    When I open the "Sql Log" panel of the debug toolbar
    Then the "Sql Log" panel of the debug toolbar should show "Total Queries"
    When I open the "Request" panel of the debug toolbar
    Then the "Request" panel of the debug toolbar should show "Articles::index"

  Scenario: The welcome page checks the installation
    Given I am a logged in user with the "user" user
    When I go to "/"
    Then I should see the welcome page
    And the welcome page should report no problems
