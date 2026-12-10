@must-fail
Feature: Assertions that must fail: the session, the forms and the messages
  Each scenario asserts something that is not true on the test app. Its steps before the last one
  pass; the last one must fail, with the message its description announces and a hint. Nothing is
  saved: every form sent here is one the app refuses.

  Scenario: A visitor taken for a signed-in account
    Fails with: Expected to be logged in, but /users/login shows the login form: nobody is signed in.
    Given I am an anonymous user
    Then I should be logged in

  Scenario: A signed-in account taken for a visitor
    Fails with: Expected nobody to be logged in, but the login page sent the browser on to /articles: somebody is signed in.
    Given I am a logged in user with the "user" user
    Then I should not be logged in

  Scenario: An account that is not in the users registry
    Fails with: The user "editor" is not in the users registry. Known users: administrator, user.
    Given I am an anonymous user
    When I log in as "editor" with the login form

  Scenario: The login form taken for one that sends the visitor elsewhere
    Fails with: Expected the login form to send the browser back to "/tags", but it names "/articles/add".
    Given I am an anonymous user
    When I go to "/articles/add"
    Then the login form should send me back to "/tags"

  Scenario: The login page opened by itself names no page to go back to
    Fails with: names no page to go back to (no "redirect" parameter).
    Given I am an anonymous user
    When I go to "/users/login"
    Then the login form should send me back to "/articles"

  Scenario: The login form taken for absent
    Fails with: Expected not to see the login form, but it is on the page.
    Given I am an anonymous user
    When I go to "/users/login"
    Then I should not see the login form

  Scenario: A message the page does not show
    Fails with: Expected the error message "Your session has expired"
    Given I am an anonymous user
    When I log in with the email "user@example.com" and the password "wrong-password"
    Then I should see the error message "Your session has expired"

  Scenario: A refused login taken for one without an error
    Fails with: Expected no error message, but the page shows: "Invalid username or password"
    Given I am an anonymous user
    When I log in with the email "user@example.com" and the password "wrong-password"
    Then I should not see any error message

  Scenario: A message closed that is not on the page
    Fails with: No message "The article has been saved." is on the page to close.
    Given I am an anonymous user
    When I log in with the email "user@example.com" and the password "wrong-password"
    And I close the message "The article has been saved."

  Scenario: The address of another account
    Fails with: Expected the "Email" field to hold the email address of "administrator" ("administrator@example.com"), but it holds "user@example.com".
    Given I am an anonymous user
    When I log in with the email "user@example.com" and the password "wrong-password"
    Then the "Email" field should hold the email address of "administrator"

  Scenario: The error of a taken value read as the error of an empty field
    Fails with: Expected the "Email" field to have the error "This field cannot be left empty", but it has "The provided value is invalid"
    Given I am an anonymous user
    When I go to "/users/add"
    And I fill in "Email" with "user@example.com"
    And I fill in "Password" with "Not-saved-by-the-suite-1"
    And I press "Submit"
    Then the "Email" field should have the error "This field cannot be left empty"

  Scenario: A refused field taken for one without an error
    Fails with: Expected the "Email" field to have no error, but it has "The provided value is invalid".
    Given I am an anonymous user
    When I go to "/users/add"
    And I fill in "Email" with "user@example.com"
    And I fill in "Password" with "Not-saved-by-the-suite-1"
    And I press "Submit"
    Then the "Email" field should have no error

  Scenario: A filled field taken for the empty one that blocks the form
    Fails with: Expected the "Email" field to block the form as empty. The fields the browser refuses: "Password"
    Given I am an anonymous user
    When I go to "/users/add"
    And I fill in "Email" with "nobody@example.com"
    And I press "Submit"
    Then the "Email" field should block submission as required

  Scenario: A forged token sent with a button the form does not have
    Fails with: No button "Publish" is on the page
    Given I am an anonymous user
    When I go to "/users/login"
    And I press "Publish" with a forged token
