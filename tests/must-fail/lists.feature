@must-fail
Feature: Assertions that must fail: the list and the page of a record
  Each scenario asserts something that is not true on the test app. Its steps before the last one
  pass; the last one must fail, with the message its description announces and a hint.

  Background:
    Given I am an anonymous user
    And I am on "/articles"

  Scenario: The first page taken for the second
    Fails with: Expected the list to show page 2 of 2, but its counter says "Page 1 of 2, showing 20 record(s) out of 25 total"
    Then the list should show page 2 of 2

  Scenario: The rows on screen taken for all the records
    Fails with: Expected the list to count 20 record(s), but its counter says "Page 1 of 2, showing 20 record(s) out of 25 total"
    Then the list should count 20 records

  Scenario: The previous page of the first page
    Fails with: The list has no link to the previous page (Page 1 of 2, showing 20 record(s) out of 25 total).
    When I go to the previous page of the list

  Scenario: A page the list does not have
    Fails with: The list has no link to page 3
    When I go to page 3 of the list

  Scenario: A column the list does not have
    Fails with: The list has no column "Author" to sort by (/articles).
    When I sort the list by "Author"

  Scenario: The order of a sorted column read the other way
    Fails with: Expected the "Title" column to be marked as sorted in descending order, but it is marked ascending.
    When I sort the list by "Title"
    Then the "Title" column should be marked as sorted in descending order

  Scenario: A field the record does not have
    Fails with: The record has no field "Author".
    When I click "View" in the "Sample article 03" row
    Then the record should show "Author" as "administrator@example.com"

  Scenario: A field of the record read with another value
    Fails with: Expected the record to show "Published" as "No", but it shows "Yes".
    When I click "View" in the "Sample article 03" row
    Then the record should show "Published" as "No"

  Scenario: The page of a record taken for a list
    Fails with: The page has no list with pagination (/articles/view/3).
    When I click "View" in the "Sample article 03" row
    Then the list should show page 1 of 1
