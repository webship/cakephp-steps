@forgery @js-off
Feature: Forms sent with a token the app never issued are refused
  As the owner of the app
  I want a form that does not carry the security token of my app refused
  So that another site cannot act in the name of a person who is logged in

  Scenario: A form sent with a forged token is refused, and nothing is saved
    Given I am a logged in user with the "administrator" user
    And I am on "/articles/add"
    When I fill in "Title" with "An article that must never be saved"
    And I fill in "Slug" with "an-article-that-must-never-be-saved"
    And I press "Submit" with a forged token
    Then I should see the 403 error page
    And the page should not show debug information
    When I go to "/articles"
    Then the list should count 25 records

  Scenario: A login form sent from another site does not log anybody in
    Given I am an anonymous user
    When a page of another site sends the login form of "user" to "/users/login"
    Then I should see the 403 error page
    And I should not be logged in
