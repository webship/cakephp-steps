@session
Feature: Logging in and out
  As a person with an account of the app
  I want to log in with my address and password, and log out again
  So that the pages that need an account are open to me, and closed to others

  @critical
  Scenario: The login page shows its form
    Given I am an anonymous user
    When I go to "/users/login"
    Then I should see the login form
    And I should see "Please enter your username and password"
    And I should not see any error message

  @critical
  Scenario: A visitor is sent to the login form, and back to the page after logging in
    Given I am an anonymous user
    When I go to "/articles/add"
    Then I should see the login form
    And the login form should send me back to "/articles/add"
    When I log in as "administrator" with the login form
    Then I should be on "/articles/add"
    And I should see "Add Article"

  Scenario: Logging in from the login page lands on the list of articles
    Given I am an anonymous user
    And I am on "/users/login"
    When I log in as "user" with the login form
    Then I should be on "/articles"
    And I should be logged in

  Scenario: A wrong password is refused, and the address is kept
    Given I am an anonymous user
    When I log in with the email "user@example.com" and the password "wrong-password"
    Then I should see the login form
    And I should see the error message "Invalid username or password"
    And the "Email" field should hold the email address of "user"
    And I should not be logged in

  Scenario: An unknown address gets the same answer as a wrong password
    Given I am an anonymous user
    When I log in with the email "nobody@example.com" and the password "wrong-password"
    Then I should see the error message "Invalid username or password"
    And I should not be logged in

  @critical
  Scenario: An account logs in and out
    Given I am a logged in user with the "user" user
    Then I should be logged in
    When I log out
    Then I should see the login form
    And I should not be logged in

  Scenario: A page that needs an account is closed again after logging out
    Given I am a logged in user with the "administrator" user
    When I go to "/tags"
    Then I should see "Tags"
    And I should not see the login form
    When I log out
    And I go to "/tags"
    Then I should see the login form
    And the login form should send me back to "/tags"
