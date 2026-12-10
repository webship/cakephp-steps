@lists
Feature: The list and the page of a record
  As a visitor of the app
  I want to page through the list of articles, sort it, and open one article
  So that I find the article I look for

  Background:
    Given I am an anonymous user
    And I am on "/articles"

  @critical
  Scenario: The list shows its first page and counts every record
    Then the list should show page 1 of 2
    And the list should count 25 records
    And the table "table" should have 20 rows
    And I should see "administrator@example.com" in the "Sample article 01" row

  Scenario: The page links move through the list
    When I go to the next page of the list
    Then the list should show page 2 of 2
    And the table "table" should have 5 rows
    And I should see "Sample article 25"
    When I go to the previous page of the list
    Then the list should show page 1 of 2
    When I go to page 2 of the list
    Then the list should show page 2 of 2
    And the list should count 25 records

  Scenario: A column header sorts the list, both ways
    When I sort the list by "Title" in descending order
    Then the "Title" column should be marked as sorted in descending order
    And the table "table" should be sorted by "Title" in "descending" order
    And I should see "sample-article-25" in the "Sample article 25" row
    When I sort the list by "Title"
    Then the "Title" column should be marked as sorted in ascending order
    And the table "table" should be sorted by "Title" in "ascending" order

  Scenario: The page of one record shows its fields and its tags
    When I click "View" in the "Sample article 03" row
    Then the record should show "Title" as "Sample article 03"
    And the record should show "Slug" as "sample-article-03"
    And the record should show "Published" as "Yes"
    And the record should show "User" as "administrator@example.com"
    And I should see "The body of sample article 03."
    And I should see "Related Tags"
    And I should see "News" in the "News" row
