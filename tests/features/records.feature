@records
Feature: Adding, changing and deleting a record
  As an editor of the app
  I want to add an article, change it and delete it, and be told when a form is refused
  So that the content is right, and nothing is lost by mistake

  Background:
    Given I am a logged in user with the "administrator" user

  @critical
  Scenario: An article is added, changed and deleted
    When I go to "/articles/add"
    And I fill in "Title" with "An article of the test suite"
    And I fill in "Slug" with "an-article-of-the-test-suite"
    And I fill in "Body" with "Written by the test suite, and deleted by it."
    And I check "Published"
    And I select "News" from "Tags"
    And I press "Submit"
    Then I should see the success message "The article has been saved."
    And the list should count 26 records
    When I sort the list by "Id" in descending order
    And I click "Edit" in the "An article of the test suite" row
    And I fill in "Title" with "An article of the test suite, changed"
    And I press "Submit"
    Then I should see the success message "The article has been saved."
    When I sort the list by "Id" in descending order
    And I click "View" in the "An article of the test suite, changed" row
    Then the record should show "Title" as "An article of the test suite, changed"
    And the record should show "Published" as "Yes"
    And I should see "News" in the "News" row
    Given I will accept the next dialog
    When I click "Delete Article"
    Then the last dialog message should contain "Are you sure you want to delete #"
    And I should see the success message "The article has been deleted."
    And the list should count 25 records
    And I should not see "An article of the test suite"

  Scenario: A delete that is not confirmed keeps the record
    Given I am on "/articles"
    And I will dismiss the next dialog
    When I click "Delete" in the "Sample article 01" row
    Then the last dialog message should contain "Are you sure you want to delete #"
    And I should be on "/articles"
    And I should not see any success message
    And the list should count 25 records

  Scenario: The browser refuses a form with an empty required field
    Given I am on "/articles/add"
    When I press "Submit"
    Then the "Title" field should block submission as required
    And I should be on "/articles/add"
    And I should not see any error message

  Scenario: The app refuses an empty title when the browser's checks are off
    Given I am on "/articles/add"
    And browser validation for the form "main form" is disabled
    When I fill in "Slug" with "an-article-the-app-refuses"
    And I press "Submit"
    Then I should see the error message "The article could not be saved. Please, try again."
    And the "Title" field should have the error "This field cannot be left empty"
    And the "Slug" field should have no error
    And the "Slug" field should contain "an-article-the-app-refuses"

  Scenario: A slug that is taken is refused, and the message can be closed
    Given I am on "/articles/add"
    When I fill in "Title" with "Another sample article 01"
    And I fill in "Slug" with "sample-article-01"
    And I press "Submit"
    Then I should see the error message "The article could not be saved. Please, try again."
    And the "Slug" field should have the error "The provided value is invalid"
    And the "Title" field should have no error
    When I close the message "The article could not be saved. Please, try again."
    Then I should not see the error message "The article could not be saved. Please, try again."
