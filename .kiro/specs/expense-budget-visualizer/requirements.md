# Requirements Document

## Introduction

The Expense & Budget Visualizer is a mobile-friendly web application that helps users track daily spending. The app displays total balance, transaction history, a visual chart of spending by category, and a monthly summary view. Users can add custom categories and set a monthly spending limit; spending that exceeds the limit is highlighted. The app is built with HTML, CSS, and Vanilla JavaScript, stores all data in browser LocalStorage, and runs entirely client-side with no backend.

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Balance**: Total income minus total expenses across all transactions.
- **Transaction**: A single record of income or expense, with an amount, date, type, and (for expenses) a category.
- **Category**: A user-defined label used to group expenses (e.g., Food, Transport).
- **Default_Category**: A category available the first time the App runs.
- **Monthly_Limit**: A user-set maximum total expense amount per calendar month.
- **Monthly_Summary**: A view showing total income, total expenses, and balance for a selected calendar month.
- **Category_Chart**: A visual chart showing the proportion of spending per Category.
- **LocalStorage**: The browser-provided key-value storage used to persist App data on the client.
- **Data_Store**: The JavaScript module that reads and writes all App data to LocalStorage.

## Requirements

### Requirement 1: Total Balance Display

**User Story:** As a user, I want to see my total balance, so that I know how much money I have available.

#### Acceptance Criteria

1. THE App SHALL display the total Balance on the main screen, computed as the sum of all income transactions minus the sum of all expense transactions.
2. WHEN a Transaction is added or removed, THE App SHALL update the displayed Balance within 100ms.
3. WHEN the Balance is negative, THE App SHALL display the Balance in a visually distinct style (e.g., red) compared to a positive Balance.

### Requirement 2: Transaction History

**User Story:** As a user, I want to see a list of my transactions, so that I can review my spending history.

#### Acceptance Criteria

1. THE App SHALL display all Transactions in a list ordered by date, most recent first.
2. WHEN a Transaction is added, THE App SHALL display the new Transaction at the top of the list.
3. WHEN the user confirms deletion of a selected Transaction, THE App SHALL remove that Transaction from the list and from LocalStorage.
4. THE App SHALL display for each Transaction its amount, date, type (income or expense), and category (for expenses).
5. WHEN the Transaction list is empty, THE App SHALL display a message indicating that no transactions exist.

### Requirement 3: Add Transaction

**User Story:** As a user, I want to add income and expense transactions, so that I can record my daily spending.

#### Acceptance Criteria

1. WHEN the user submits a valid Transaction form with an amount, date, and type, THE App SHALL save the Transaction to LocalStorage and display it in the Transaction history.
2. WHEN the user submits a Transaction form with a missing amount, missing date, or a non-positive amount, THE App SHALL display a descriptive error message and not save the Transaction.
3. WHEN the Transaction type is expense, THE App SHALL require a Category selection and record the selected Category with the Transaction.
4. WHEN the Transaction type is income, THE App SHALL save the Transaction without a Category.
5. THE App SHALL display amounts as numbers with exactly two decimal places.

### Requirement 4: Spending Chart by Category

**User Story:** As a user, I want to see a chart of my spending by category, so that I can understand where my money goes.

#### Acceptance Criteria

1. THE App SHALL display a Category_Chart showing each expense Category as a proportion of total expenses for the currently viewed month.
2. WHEN a Transaction is added or removed, THE App SHALL update the Category_Chart to reflect the current data.
3. THE App SHALL display a legend labeling each Category with its name and percentage of total expenses.
4. WHEN there are no expenses in the viewed month, THE App SHALL display an empty-state message in place of the chart.

### Requirement 5: Custom Categories

**User Story:** As a user, I want to add my own categories, so that I can group spending in a way that fits my life.

#### Acceptance Criteria

1. WHEN the user submits a new category name, THE App SHALL add the Category to the category list and persist it to LocalStorage.
2. WHEN the user submits a blank category name or a name that duplicates an existing Category, THE App SHALL display a descriptive error message and not add the Category.
3. WHEN the user deletes a Category, THE App SHALL prevent deletion when Transactions reference that Category, displaying a descriptive message.
4. WHEN the App runs for the first time, THE App SHALL provide a set of Default_Categories (e.g., Food, Transport, Bills, Entertainment) available for selection.
5. THE App SHALL make all user-added Categories available in the Transaction form's Category selection.

### Requirement 6: Monthly Summary View

**User Story:** As a user, I want a monthly summary, so that I can review income, expenses, and balance for a month.

#### Acceptance Criteria

1. THE App SHALL display a Monthly_Summary for a selected calendar month showing total income, total expenses, and Balance for that month.
2. WHEN the user navigates to the previous or next month, THE App SHALL update the Monthly_Summary, Transaction history, and Category_Chart to show only data for the displayed month.
3. THE App SHALL limit month navigation to months between the earliest and latest Transaction dates.

### Requirement 7: Spending Limit Highlight

**User Story:** As a user, I want to set a monthly spending limit, so that I am alerted when I overspend.

#### Acceptance Criteria

1. THE App SHALL allow the user to set a Monthly_Limit for total expenses.
2. WHEN the total expenses of the viewed month exceed the Monthly_Limit, THE App SHALL highlight the Monthly_Summary expense total in a visually distinct style (e.g., red) and display an over-limit notice.
3. WHEN the total expenses of the viewed month are at or below the Monthly_Limit, THE App SHALL display the expense total in normal style without an over-limit notice.
4. WHEN the Monthly_Limit is not set, THE App SHALL treat it as unlimited and display no over-limit notice.

### Requirement 8: Data Persistence

**User Story:** As a user, I want my data saved on my device, so that it is available when I return.

#### Acceptance Criteria

1. THE App SHALL persist all Transactions, Categories, and the Monthly_Limit to LocalStorage.
2. WHEN the App is closed and reopened, THE App SHALL restore all Transactions, Categories, and the Monthly_Limit from LocalStorage.
3. WHEN LocalStorage data is corrupted or unreadable, THE App SHALL initialize with empty Transactions and Default_Categories, and continue operating without crashing.

### Requirement 9: Technology and Compatibility

**User Story:** As a developer, I want the App built with standard web technologies, so that it runs anywhere without a backend.

#### Acceptance Criteria

1. THE App SHALL be implemented using HTML, CSS, and Vanilla JavaScript only, with no external frameworks or build steps.
2. THE App SHALL store all data exclusively in browser LocalStorage, with no network requests.
3. THE App SHALL function in the latest stable versions of Chrome, Firefox, Edge, and Safari.
4. THE App SHALL be usable as a standalone web page and as a browser extension page.

### Requirement 10: Responsive and Usable Interface

**User Story:** As a user, I want a clean, responsive interface, so that I can use the app comfortably on mobile and desktop.

#### Acceptance Criteria

1. THE App SHALL render a usable layout at viewport widths from 320px to 1920px.
2. THE App SHALL complete initial render and display the main screen within 1 second on a modern browser.
3. THE App SHALL update the display within 100ms of any Transaction, Category, or Monthly_Limit change.
4. THE App SHALL use a single CSS file under `css/` and a single JavaScript file under `js/`.
