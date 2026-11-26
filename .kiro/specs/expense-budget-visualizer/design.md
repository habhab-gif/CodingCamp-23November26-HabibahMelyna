# Design Document

## Overview

The Expense & Budget Visualizer is a fully client-side, mobile-first web application built with HTML, CSS, and Vanilla JavaScript. It runs as a single HTML page (or browser extension page) with no backend, no build step, and no external dependencies. All state is persisted to `localStorage`.

The design centers on a **single-page layout** with clearly separated UI regions: a header balance display, a month navigator, an add-transaction form, a spending chart, a monthly summary panel, and a transaction list. A single JavaScript module (`js/app.js`) owns all application logic, while `css/style.css` owns all presentation.

The key architectural principle is **unidirectional data flow**: every user action mutates the in-memory state store, persists it to `localStorage`, and triggers a full re-render of the affected UI regions. There is no two-way binding; rendering is always a pure projection of state.

---

## Architecture

### High-Level Flow

```mermaid
flowchart TD
    User([User Interaction]) --> Action[Action Handler\napp.js]
    Action --> Store[State Mutation\nDataStore module]
    Store --> LS[(localStorage)]
    Store --> Render[Render Pipeline\nRenderEngine module]
    Render --> DOM[DOM Update]
    DOM --> User
```

### Module Decomposition (single JS file, logical sections)

The single `js/app.js` file is organised into clearly commented logical modules:

```
app.js
├── [CONFIG]        — constants (default categories, localStorage keys)
├── [DATA_STORE]    — read/write localStorage, in-memory cache
├── [STATE]         — current in-memory application state
├── [VALIDATORS]    — pure validation functions
├── [CHART]         — canvas-based pie/donut chart renderer
├── [RENDER]        — DOM rendering functions (pure, no side effects)
├── [HANDLERS]      — event handler functions (mutate state → persist → render)
└── [BOOT]          — initialisation, event wiring
```

This keeps responsibilities separate while satisfying the single-file constraint.

### File Structure

```
index.html
css/
  style.css
js/
  app.js
```

---

## Components and Interfaces

### 1. DataStore Module

Responsible for all `localStorage` reads and writes. Provides an in-memory cache so the rest of the app never touches `localStorage` directly.

**Interface:**

```js
DataStore.load()   // → void  — reads localStorage into memory, handles corruption
DataStore.save()   // → void  — writes in-memory state to localStorage
DataStore.getState()  // → AppState
DataStore.setState(partial)  // → void — merges partial state, calls save()
```

**Keys used in localStorage:**

| Key | Type | Description |
|---|---|---|
| `ebv_transactions` | JSON array | All transaction records |
| `ebv_categories` | JSON array of strings | All category names |
| `ebv_monthly_limit` | JSON number or null | Active monthly spending limit |
| `ebv_initialized` | JSON boolean | Whether first-run defaults have been applied |

### 2. Validators Module

Pure functions; no side effects.

```js
Validators.transaction(formData) // → { valid: boolean, errors: string[] }
Validators.category(name, existing[]) // → { valid: boolean, error: string|null }
Validators.monthlyLimit(value) // → { valid: boolean, error: string|null }
```

### 3. Chart Module

Draws a pie/donut chart on a `<canvas>` element.

```js
Chart.render(canvasEl, segments)
// segments: Array<{ label: string, value: number, color: string }>
// Draws proportional arcs; leaves a hollow center (donut)
// Renders "No data" text if segments is empty or all values are zero
```

Color palette: a fixed array of 10 accessible, distinguishable colors assigned to categories by index (cycling if > 10 categories).

### 4. Render Module

Pure DOM-projection functions. Each function takes data and rewrites the relevant DOM subtree.

```js
Render.balance(balance)
// Updates #balance-amount text and toggles .negative class

Render.transactionList(transactions)
// Rewrites #transaction-list; shows empty-state message when empty

Render.categoryChart(transactions, monthKey)
// Aggregates expenses for monthKey, calls Chart.render()
// Shows empty-state message when no expenses

Render.monthlySummary(transactions, monthKey, monthlyLimit)
// Updates #summary-income, #summary-expenses, #summary-balance
// Toggles .over-limit class and shows/hides notice

Render.categorySelect(categories)
// Rebuilds <select> options in the add-transaction form

Render.monthNavigator(monthKey, minMonth, maxMonth)
// Updates the displayed month label and prev/next button disabled states

Render.all(state, activeMonth)
// Calls all of the above in sequence (used after bulk state changes)
```

### 5. Handlers Module

Wires user events to state mutations + renders.

| Handler | Trigger | Behaviour |
|---|---|---|
| `handleAddTransaction` | Form submit | Validates → saves → re-renders balance, list, chart, summary |
| `handleDeleteTransaction` | Delete button click | Confirms → removes → re-renders |
| `handleAddCategory` | Category form submit | Validates → saves → re-renders category select |
| `handleDeleteCategory` | Category delete button | Guards (in-use check) → removes → re-renders |
| `handleSetMonthlyLimit` | Limit form submit | Validates → saves → re-renders summary |
| `handlePrevMonth` | Prev button click | Decrements active month → re-renders nav + filtered views |
| `handleNextMonth` | Next button click | Increments active month → re-renders nav + filtered views |

### 6. Boot Module

```js
Boot.init()
// 1. DataStore.load() — reads localStorage, applies defaults on first run
// 2. Derives activeMonth from today (YYYY-MM)
// 3. Wires all event listeners
// 4. Calls Render.all(state, activeMonth)
```

Called once on `DOMContentLoaded`.

---

## Data Models

### Transaction

```js
{
  id: string,         // crypto.randomUUID() or Date.now().toString()
  type: "income" | "expense",
  amount: number,     // positive, stored as float rounded to 2 dp
  date: string,       // "YYYY-MM-DD"
  category: string | null,  // null for income; required for expense
  description: string | null  // optional free-text note
}
```

### Category

A plain `string`. The categories list is `string[]`. Default categories on first run:

```
["Food", "Transport", "Bills", "Entertainment"]
```

### Monthly Limit

```js
monthlyLimit: number | null
// null = not set (unlimited)
// positive number = active limit in the same currency unit as transactions
```

### AppState (in-memory)

```js
{
  transactions: Transaction[],
  categories: string[],
  monthlyLimit: number | null,
  initialized: boolean
}
```

### MonthKey

A derived value, never stored directly:

```js
// Format: "YYYY-MM"  e.g. "2025-07"
function monthKey(dateStr) {
  return dateStr.slice(0, 7);
}
```

Used throughout the app to filter transactions to the active month.

### Computed Values (derived on render, never stored)

| Derived value | Computation |
|---|---|
| `balance` | `Σ income.amount − Σ expense.amount` (all time) |
| `monthlyIncome` | `Σ income.amount` where `monthKey(tx.date) === activeMonth` |
| `monthlyExpenses` | `Σ expense.amount` where `monthKey(tx.date) === activeMonth` |
| `monthlyBalance` | `monthlyIncome − monthlyExpenses` |
| `categoryTotals` | `Map<category, Σ amount>` for expenses in activeMonth |
| `categoryPercents` | `categoryTotals[c] / monthlyExpenses * 100` |
| `isOverLimit` | `monthlyExpenses > monthlyLimit && monthlyLimit !== null` |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Balance reflects all transactions

*For any* set of transactions, the displayed balance SHALL equal the sum of all income transaction amounts minus the sum of all expense transaction amounts.

**Validates: Requirements 1.1**

### Property 2: Transaction persistence round-trip

*For any* valid transaction, after it is saved and `DataStore.load()` is called on a fresh state, the transaction list SHALL contain an equivalent transaction (same `id`, `type`, `amount`, `date`, `category`).

**Validates: Requirements 3.1, 8.1, 8.2**

### Property 3: Category persistence round-trip

*For any* valid category name, after it is added and `DataStore.load()` is called on a fresh state, the category list SHALL contain that name.

**Validates: Requirements 5.1, 8.1, 8.2**

### Property 4: Monthly limit persistence round-trip

*For any* positive monthly limit value, after it is set and `DataStore.load()` is called on a fresh state, the loaded monthly limit SHALL equal the original value.

**Validates: Requirements 7.1, 8.1, 8.2**

### Property 5: Invalid transactions are rejected

*For any* transaction form input where the amount is missing, zero, or negative, or the date is missing, the validator SHALL return `valid: false` and the transaction SHALL NOT be added to the transaction list.

**Validates: Requirements 3.2**

### Property 6: Blank and duplicate categories are rejected

*For any* category name composed entirely of whitespace, or any name that already exists in the category list (case-insensitive comparison), the validator SHALL return `valid: false` and the category list SHALL remain unchanged.

**Validates: Requirements 5.2**

### Property 7: Monthly filtering consistency

*For any* set of transactions and any active month, the monthly income total, monthly expense total, monthly balance, and the transactions shown in the history list SHALL all be derived exclusively from transactions whose `date` falls within that calendar month.

**Validates: Requirements 6.1, 6.2**

### Property 8: Over-limit detection

*For any* active monthly limit and any set of transactions, `isOverLimit` SHALL be true if and only if the sum of expense transaction amounts for the viewed month strictly exceeds the monthly limit.

**Validates: Requirements 7.2, 7.3**

### Property 9: Category chart proportions sum to 100%

*For any* non-empty set of expense transactions in the viewed month, the sum of all category percentages rendered in the chart legend SHALL equal 100% (within floating-point rounding tolerance of ±0.1%).

**Validates: Requirements 4.1, 4.3**

### Property 10: In-use categories cannot be deleted

*For any* category that is referenced by at least one transaction, attempting to delete it SHALL leave the category list unchanged and SHALL not remove or modify any transaction.

**Validates: Requirements 5.3**

---

## Error Handling

### Corrupt localStorage

When `JSON.parse` throws during `DataStore.load()`, the module catches the error, discards the corrupted key, and initialises that field with its default value (empty array for transactions/categories, null for monthly limit, default categories on first run). The app continues operating normally. The user is not shown a technical error; the state silently resets.

```js
function safeRead(key, defaultValue) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}
```

### Form Validation Errors

Validation errors are displayed inline, adjacent to the offending field, using a `.error-message` element that is shown/hidden via CSS class toggling. Errors are cleared on each new submission attempt before re-validation.

### Category Deletion Guard

When the user attempts to delete a category that is in use, a descriptive message is shown below the category list (e.g., "Cannot delete 'Food' — it is used by 3 transactions."). No dialog is used; the message appears inline.

### Transaction Deletion Confirmation

Before removing a transaction, a `window.confirm()` dialog is shown: "Delete this transaction? This cannot be undone." If the user cancels, no change is made.

### Empty States

| Condition | UI response |
|---|---|
| No transactions | "No transactions yet. Add one above." in the list area |
| No expenses in viewed month | "No expense data for this month." in the chart area |
| Monthly limit not set | Limit field shows placeholder; no over-limit UI shown |

---

## Testing Strategy

### Unit Tests (example-based)

Unit tests cover specific, concrete scenarios and edge cases:

- Balance computation with mixed income/expense transactions
- Balance displays as negative (red) when result is negative
- Transaction form validation rejects: empty amount, zero amount, negative amount, missing date, expense with no category
- Category validation rejects: empty string, whitespace-only string, duplicate name
- Monthly filtering returns only transactions within the target month
- Month navigation does not go beyond the earliest/latest transaction dates
- `safeRead` returns default value when localStorage is empty or contains invalid JSON
- Empty-state messages appear when transaction list / chart data is absent
- Amounts are formatted with exactly two decimal places

### Property-Based Tests

Property-based tests use a PBT library (e.g., [fast-check](https://github.com/dubzzz/fast-check) for JavaScript) and run a minimum of 100 iterations per property.

Each property test is tagged with a comment in the following format:
`// Feature: expense-budget-visualizer, Property N: <property_text>`

| Property | Tag |
|---|---|
| Property 1: Balance reflects all transactions | `Property 1: Balance reflects all transactions` |
| Property 2: Transaction persistence round-trip | `Property 2: Transaction persistence round-trip` |
| Property 3: Category persistence round-trip | `Property 3: Category persistence round-trip` |
| Property 4: Monthly limit persistence round-trip | `Property 4: Monthly limit persistence round-trip` |
| Property 5: Invalid transactions are rejected | `Property 5: Invalid transactions are rejected` |
| Property 6: Blank and duplicate categories are rejected | `Property 6: Blank and duplicate categories are rejected` |
| Property 7: Monthly filtering consistency | `Property 7: Monthly filtering consistency` |
| Property 8: Over-limit detection | `Property 8: Over-limit detection` |
| Property 9: Category chart proportions sum to 100% | `Property 9: Category chart proportions sum to 100%` |
| Property 10: In-use categories cannot be deleted | `Property 10: In-use categories cannot be deleted` |

### Integration / Smoke Tests

- App loads from a blank localStorage and displays default categories
- App restores full state after simulated reload (write state → clear in-memory → `DataStore.load()` → verify)
- Full add → view → delete transaction cycle
- Full add → use in transaction → attempt delete category (expect guard) cycle
