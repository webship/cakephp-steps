@framework-pages @js-off
Feature: The error pages of a live app
  As the owner of the app
  I want an error answered with a plain error page, and no debug toolbar on any page
  So that a visitor never sees how the app is built

  Scenario: An address the app does not know answers 404
    Given I am an anonymous user
    When I go to "/no-such-page-of-the-app"
    Then I should see the 404 error page
    And the page should not show debug information

  Scenario: A record that does not exist answers 404
    Given I am an anonymous user
    When I go to "/articles/view/999999"
    Then I should see the 404 error page
    And the response status code should be 404

  @critical
  Scenario: An error nothing catches answers the plain 500 page
    Given I am an anonymous user
    When I go to "/test-fixtures/server-error"
    Then I should see the 500 error page
    And the page should not show debug information
    And I should not see "The test app raised this error on purpose."

  Scenario: The pages of a live app carry no debug toolbar
    Given I am an anonymous user
    When I go to "/articles"
    Then I should not see the 404 error page
    And I should not see the debug toolbar
