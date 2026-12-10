@accounts
Feature: The form that adds an account refuses what it must
  As the owner of the app
  I want the form that adds an account to refuse a taken address and empty fields
  So that two accounts never share an address

  The suite never completes this form: accounts come from the build of the app.

  Scenario: A taken address is refused
    Given I am an anonymous user
    When I go to "/users/add"
    And I fill in "Email" with "user@example.com"
    And I fill in "Password" with "Not-saved-by-the-suite-1"
    And I press "Submit"
    Then I should see the error message "The user could not be saved. Please, try again."
    And the "Email" field should have the error "The provided value is invalid"
    And the "Email" field should hold the email address of "user"

  Scenario: The browser refuses the form with no address
    Given I am an anonymous user
    When I go to "/users/add"
    And I fill in "Password" with "Not-saved-by-the-suite-1"
    And I press "Submit"
    Then the "Email" field should block submission as required
    And I should be on "/users/add"
