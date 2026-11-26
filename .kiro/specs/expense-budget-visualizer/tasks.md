# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a fully client-side, mobile-first Expense & Budget Visualizer using HTML, CSS, and Vanilla JavaScript. All state is persisted to `localStorage`. The app follows a unidirectional data flow: every user action mutates in-memory state, persists to `localStorage`, and triggers a re-render of affected UI regions. The single JS file (`js/app.js`) is organised into logical sections: CONFIG, DATA_STORE, STATE, VALIDATORS, CHART, RENDER, HANDLERS, and BOOT.

## Tasks

- [x] 1. Set up project structure and static HTML shell
  - Create `index.html` with semantic HTML regions: header (balance display), month navigator, add-transaction form, spending chart canvas, monthly summary panel, category management section, and transaction list
  - Create `css/style.css` as an empty file with the correct link tag in `index.html`
  - Create `js/app.js` as an empty file with the correct script tag in `index.html`
  - Add all required `id` and `class` attributes referenced by the design (`#balance-amount`, `#transaction-list`, `#summary-income`, `#summary-expenses`, `#summary-balance`, etc.)
  - _Requirements: 9.1, 10.4_

- [x] 2. Implement the CONFIG section and DataStore module
  - [x] 2.1 Add CONFIG constants to `js/app.js`
    - Define default categories array `["Food", "Transport", "Bills", "Entertainment"]`
    - Define `localStorage` keys: `ebv_transactions`, `ebv_categories`, `ebv_monthly_limit`, `ebv_initialized`
    - _Requirements: 5.4, 8.1_

  - [x] 2.2 Implement `DataStore` module in `js/app.js`
    - Implement `safeRead(key, defaultValue)` using try/catch around `JSON.parse`
    - Implement `DataStore.load()`: reads all four keys from `localStorage` into an in-memory `AppState` object; on first run (`ebv_initialized` is false/absent) seeds default categories and sets `initialized: true`
    - Implement `DataStore.save()`: writes all four state fields back to `localStorage`
    - Implement `DataStore.getState()` and `DataStore.setState(partial)`
    - _Requirements: 8.1, 8.2, 8.3, 5.4_

  - [ ]* 2.3 Write property test for Transaction persistence round-trip
    - **Property 2: Transaction persistence round-trip**
    - **Validates: Requirements 3.1, 8.1, 8.2**
    - Use fast-check to generate arbitrary valid transactions; save each to `localStorage` via `DataStore`, call `DataStore.load()` on fresh state, assert the transaction is present with correct fields
    - Tag: `// Feature: expense-budget-visualizer, Property 2: Transaction persistence round-trip`

  - [ ]* 2.4 Write property test for Category persistence round-trip
    - **Property 3: Category persistence round-trip**
    - **Validates: Requirements 5.1, 8.1, 8.2**
    - Use fast-check to generate arbitrary valid category names; save and reload, assert name is present
    - Tag: `// Feature: expense-budget-visualizer, Property 3: Category persistence round-trip`

  - [ ]* 2.5 Write property test for Monthly limit persistence round-trip
    - **Property 4: Monthly limit persistence round-trip**
    - **Validates: Requirements 7.1, 8.1, 8.2**
    - Use fast-check to generate arbitrary positive numbers; save as monthly limit, reload, assert equality
    - Tag: `// Feature: expense-budget-visualizer, Property 4: Monthly limit persistence round-trip`

  - [ ]* 2.6 Write unit tests for DataStore
    - `safeRead` returns the default value when the key is absent
    - `safeRead` returns the default value when the stored string is invalid JSON
    - `DataStore.load()` on first run seeds default categories and sets `initialized: true`
    - After `DataStore.save()` + `DataStore.load()`, state equals the saved state
    - _Requirements: 8.2, 8.3_

- [x] 3. Implement the Validators module
  - [x] 3.1 Implement `Validators.transaction(formData)` in `js/app.js`
    - Reject missing or non-positive amount; reject missing date; reject expense type with no category
    - Return `{ valid: boolean, errors: string[] }`
    - _Requirements: 3.2, 3.3, 3.4_

  - [x] 3.2 Implement `Validators.category(name, existing[])` in `js/app.js`
    - Reject blank/whitespace-only names; reject duplicates (case-insensitive)
    - Return `{ valid: boolean, error: string|null }`
    - _Requirements: 5.2_

  - [x] 3.3 Implement `Validators.monthlyLimit(value)` in `js/app.js`
    - Accept positive numbers; reject zero, negative, or non-numeric input
    - Return `{ valid: boolean, error: string|null }`
    - _Requirements: 7.1_

  - [ ]* 3.4 Write property test for invalid transactions being rejected
    - **Property 5: Invalid transactions are rejected**
    - **Validates: Requirements 3.2**
    - Use fast-check to generate inputs where amount ≤ 0 or is absent, or date is absent; assert `valid === false` and transaction list unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 5: Invalid transactions are rejected`

  - [ ]* 3.5 Write property test for blank and duplicate categories being rejected
    - **Property 6: Blank and duplicate categories are rejected**
    - **Validates: Requirements 5.2**
    - Use fast-check to generate whitespace-only strings and existing category names; assert `valid === false` and category list unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 6: Blank and duplicate categories are rejected`

  - [ ]* 3.6 Write unit tests for all validators
    - `Validators.transaction`: empty amount, zero amount, negative amount, missing date, expense with no category, income with no category (should pass), valid income, valid expense
    - `Validators.category`: empty string, whitespace-only, duplicate (exact match), duplicate (different case), valid new name
    - `Validators.monthlyLimit`: zero, negative, non-numeric, valid positive number
    - _Requirements: 3.2, 3.3, 3.4, 5.2, 7.1_

- [ ] 4. Checkpoint — Ensure all tests pass
  - Ensure all tests pass. Ask the user if any questions arise before continuing.

- [x] 5. Implement computed value helpers and the Render module
  - [x] 5.1 Implement computed value helpers in `js/app.js`
    - `computeBalance(transactions)` → `Σ income − Σ expense` across all transactions
    - `computeMonthlyTotals(transactions, monthKey)` → `{ income, expenses, balance }`
    - `computeCategoryTotals(transactions, monthKey)` → `Map<category, amount>`
    - `computeCategoryPercents(categoryTotals, monthlyExpenses)` → `Map<category, percent>`
    - `isOverLimit(monthlyExpenses, monthlyLimit)` → boolean
    - `monthKey(dateStr)` → `"YYYY-MM"` string
    - _Requirements: 1.1, 4.1, 6.1, 7.2, 7.3_

  - [ ]* 5.2 Write property test for balance computation
    - **Property 1: Balance reflects all transactions**
    - **Validates: Requirements 1.1**
    - Use fast-check to generate arbitrary arrays of income/expense transactions; assert `computeBalance` equals manual sum of incomes minus sum of expenses
    - Tag: `// Feature: expense-budget-visualizer, Property 1: Balance reflects all transactions`

  - [ ]* 5.3 Write property test for monthly filtering consistency
    - **Property 7: Monthly filtering consistency**
    - **Validates: Requirements 6.1, 6.2**
    - Use fast-check to generate arbitrary transaction arrays and month keys; assert that all computed monthly totals and filtered lists include only transactions whose `monthKey(date)` matches the active month
    - Tag: `// Feature: expense-budget-visualizer, Property 7: Monthly filtering consistency`

  - [ ]* 5.4 Write property test for over-limit detection
    - **Property 8: Over-limit detection**
    - **Validates: Requirements 7.2, 7.3**
    - Use fast-check to generate monthly expenses and limit values; assert `isOverLimit` is true iff `expenses > limit` and limit is not null
    - Tag: `// Feature: expense-budget-visualizer, Property 8: Over-limit detection`

  - [x] 5.5 Implement `Render` module in `js/app.js`
    - `Render.balance(balance)`: updates `#balance-amount` text; toggles `.negative` CSS class when balance < 0
    - `Render.transactionList(transactions)`: rewrites `#transaction-list`; shows empty-state message `"No transactions yet. Add one above."` when empty; each item shows amount (2 dp), date, type, category (expenses only), and a delete button
    - `Render.categorySelect(categories)`: rebuilds `<select>` options in the add-transaction form
    - `Render.monthNavigator(monthKey, minMonth, maxMonth)`: updates month label; disables prev/next buttons at boundaries
    - `Render.monthlySummary(transactions, monthKey, monthlyLimit)`: updates `#summary-income`, `#summary-expenses`, `#summary-balance`; toggles `.over-limit` and shows/hides the over-limit notice
    - `Render.all(state, activeMonth)`: calls all Render functions in sequence
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.4, 2.5, 3.5, 6.1, 6.2, 6.3, 7.2, 7.3, 7.4, 10.3_

  - [ ]* 5.6 Write unit tests for Render helpers
    - `Render.balance` applies `.negative` class for negative balance and removes it for positive
    - `Render.transactionList` shows empty-state message when given an empty array
    - `Render.monthlySummary` applies `.over-limit` class and over-limit notice when expenses exceed limit
    - `Render.monthlySummary` shows no over-limit notice when limit is null
    - Amounts are formatted with exactly two decimal places
    - _Requirements: 1.3, 2.5, 3.5, 7.2, 7.3, 7.4_

- [x] 6. Implement the Chart module
  - [x] 6.1 Implement `Chart.render(canvasEl, segments)` in `js/app.js`
    - Draw proportional arcs on `<canvas>` to form a donut (pie with hollow center)
    - Assign colors from a fixed palette of 10 accessible colors (cycle if > 10 categories)
    - Render `"No data"` text centered on canvas when segments is empty or all values are zero
    - _Requirements: 4.1, 4.4_

  - [x] 6.2 Implement `Render.categoryChart(transactions, monthKey)` in `js/app.js`
    - Aggregate expenses for `monthKey`, build segments array, call `Chart.render()`
    - Show empty-state message `"No expense data for this month."` when no expenses exist for the month
    - Render the legend with each category name and its percentage of total expenses (2 dp)
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [ ]* 6.3 Write property test for category chart proportions summing to 100%
    - **Property 9: Category chart proportions sum to 100%**
    - **Validates: Requirements 4.1, 4.3**
    - Use fast-check to generate non-empty arrays of expense transactions; assert that the sum of computed category percentages is within ±0.1% of 100%
    - Tag: `// Feature: expense-budget-visualizer, Property 9: Category chart proportions sum to 100%`

  - [ ]* 6.4 Write unit tests for Chart module
    - Chart renders "No data" when segments array is empty
    - Chart renders "No data" when all segment values are zero
    - `Render.categoryChart` shows the empty-state message when there are no expenses in the month
    - Legend percentages for a known set of transactions match expected values
    - _Requirements: 4.1, 4.3, 4.4_

- [x] 7. Implement the Handlers module and Boot
  - [x] 7.1 Implement all event handlers in `js/app.js`
    - `handleAddTransaction(event)`: prevents default; runs `Validators.transaction`; on failure shows inline `.error-message` elements; on success assigns `crypto.randomUUID()` id, rounds amount to 2 dp, calls `DataStore.setState`, re-renders balance + transaction list + chart + summary; clears form
    - `handleDeleteTransaction(id)`: shows `window.confirm` dialog; on confirm removes transaction from state, calls `DataStore.save()`, re-renders
    - `handleAddCategory(event)`: prevents default; runs `Validators.category`; on failure shows inline error; on success updates state, re-renders category select
    - `handleDeleteCategory(name)`: checks if any transaction references the category; if yes shows inline message `"Cannot delete '<name>' — it is used by N transactions."`; otherwise removes from state and re-renders
    - `handleSetMonthlyLimit(event)`: prevents default; runs `Validators.monthlyLimit`; on success updates state, re-renders summary
    - `handlePrevMonth` / `handleNextMonth`: clamps to `[minMonth, maxMonth]`; re-renders month navigator, transaction list, chart, and summary
    - _Requirements: 1.2, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 5.1, 5.2, 5.3, 6.2, 6.3, 7.1, 10.3_

  - [ ]* 7.2 Write property test for in-use categories cannot be deleted
    - **Property 10: In-use categories cannot be deleted**
    - **Validates: Requirements 5.3**
    - Use fast-check to generate categories and transactions that reference them; call `handleDeleteCategory` on referenced categories; assert category list and transaction list are unchanged
    - Tag: `// Feature: expense-budget-visualizer, Property 10: In-use categories cannot be deleted`

  - [ ]* 7.3 Write unit tests for Handlers
    - `handleAddTransaction` with invalid form data shows error message and does not mutate state
    - `handleDeleteTransaction` cancelled via `window.confirm` does not mutate state
    - `handleAddCategory` with duplicate name shows error and does not add category
    - `handleDeleteCategory` on a category used by a transaction shows guard message and does not remove category
    - Month navigation prev/next correctly clamps to min/max month boundaries
    - _Requirements: 2.3, 3.2, 5.2, 5.3, 6.3_

  - [x] 7.4 Implement `Boot.init()` in `js/app.js`
    - Call `DataStore.load()`
    - Derive `activeMonth` from today's date (`new Date()`) as `"YYYY-MM"`
    - Wire all event listeners (form submits, delete buttons via event delegation, month nav buttons, limit form)
    - Call `Render.all(state, activeMonth)`
    - Attach to `DOMContentLoaded`
    - _Requirements: 8.2, 8.3, 10.2_

- [ ] 8. Checkpoint — Ensure all tests pass
  - Ensure all tests pass. Ask the user if any questions arise before continuing.

- [x] 9. Implement CSS styling and responsive layout
  - [x] 9.1 Write base and mobile-first styles in `css/style.css`
    - CSS reset/normalize, base typography, color variables (including `.negative` red and `.over-limit` red)
    - Mobile-first single-column layout (min-width 320px): header, month-nav, form, chart, summary, category panel, transaction list stacked vertically
    - _Requirements: 10.1, 10.4_

  - [x] 9.2 Add responsive breakpoints and desktop layout
    - At ≥ 640px: two-column layout (chart + summary side by side, or similar)
    - At ≥ 1024px: wider container, comfortable spacing, chart sized appropriately
    - Ensure layout remains usable up to 1920px
    - _Requirements: 10.1_

  - [~] 9.3 Style all UI components
    - Balance display: large prominent number, red when `.negative`
    - Month navigator: left/right arrow buttons, centered month label
    - Add-transaction form: labeled inputs, type toggle showing/hiding category select, submit button, inline `.error-message` styling
    - Spending chart: canvas centered, legend items with color swatches, category name, percentage
    - Monthly summary: income / expenses / balance figures, `.over-limit` red highlight, over-limit notice text
    - Category management: list of category chips with delete buttons, inline guard message
    - Transaction list: each item styled with amount, date, type badge, category tag (expenses), delete button; empty-state message centered
    - Monthly limit: input field and set button, current limit display
    - _Requirements: 1.3, 2.4, 3.5, 4.3, 7.2, 7.3, 10.1_

- [x] 10. Integration wiring and final polish
  - [x] 10.1 Verify full data flow end-to-end in `js/app.js`
    - Confirm that adding a transaction updates balance, transaction list, chart, and summary within 100ms (use `performance.now()` assertions in integration test)
    - Confirm that deleting a transaction does the same
    - Confirm that adding/deleting a category updates the category select immediately
    - Confirm that setting a monthly limit immediately updates the summary and over-limit indicator
    - _Requirements: 1.2, 4.2, 10.3_

  - [ ]* 10.2 Write integration / smoke tests
    - App loads from blank `localStorage`, displays default categories, shows empty-state messages
    - App restores full state after simulated reload (write state → clear in-memory → `DataStore.load()` → verify all fields)
    - Full add → view → delete transaction cycle (balance and list update correctly)
    - Full add category → use in transaction → attempt delete category (guard message appears, category not deleted)
    - _Requirements: 5.4, 8.1, 8.2, 8.3_

  - [x] 10.3 Final accessibility and cross-browser checks
    - Add `aria-label` attributes to icon-only buttons (delete, prev/next month)
    - Ensure form inputs have associated `<label>` elements
    - Verify color contrast for `.negative` and `.over-limit` states meets WCAG AA
    - _Requirements: 9.3, 10.1_

- [-] 11. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass. Ask the user if any questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at logical boundaries
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) and must run a minimum of 100 iterations per property
- Unit tests cover specific examples and edge cases; they complement but do not replace property tests
- The single-file constraint (`js/app.js`) is enforced throughout — no extra JS files
- `crypto.randomUUID()` is used for transaction IDs; a `Date.now().toString()` fallback covers older Safari versions
- All amounts are stored and rendered as numbers rounded to 2 decimal places

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3", "2.4", "2.5", "2.6"] },
    { "id": 4, "tasks": ["3.1", "3.2", "3.3"] },
    { "id": 5, "tasks": ["3.4", "3.5", "3.6"] },
    { "id": 6, "tasks": ["4"] },
    { "id": 7, "tasks": ["5.1"] },
    { "id": 8, "tasks": ["5.2", "5.3", "5.4", "5.5"] },
    { "id": 9, "tasks": ["5.6"] },
    { "id": 10, "tasks": ["6.1"] },
    { "id": 11, "tasks": ["6.2"] },
    { "id": 12, "tasks": ["6.3", "6.4"] },
    { "id": 13, "tasks": ["7.1"] },
    { "id": 14, "tasks": ["7.2", "7.3", "7.4"] },
    { "id": 15, "tasks": ["8"] },
    { "id": 16, "tasks": ["9.1"] },
    { "id": 17, "tasks": ["9.2", "9.3"] },
    { "id": 18, "tasks": ["10.1"] },
    { "id": 19, "tasks": ["10.2", "10.3"] },
    { "id": 20, "tasks": ["11"] }
  ]
}
```
