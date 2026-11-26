/* Expense & Budget Visualizer - application logic */

// [CONFIG]
// Default categories available for new transactions (Requirement 5.4).
const DEFAULT_CATEGORIES = ["Food", "Transport", "Bills", "Entertainment"];

// localStorage keys used for persistence (Requirement 8.1).
const LS_KEYS = {
  transactions: 'ebv_transactions',
  categories: 'ebv_categories',
  monthlyLimit: 'ebv_monthly_limit',
  initialized: 'ebv_initialized'
};

// [STATE]
// In-memory application state (Requirements 8.1, 8.2).
let AppState = {
  transactions: [],
  categories: [],
  monthlyLimit: null,
  initialized: false
};

// [DATA_STORE]
// Handles all localStorage reads/writes and the in-memory cache.
// Corrupted or missing data silently falls back to defaults (Requirement 8.3).

// Reads a JSON value from localStorage; returns defaultValue if the key is
// absent or the stored JSON is invalid (Requirement 8.3).
function safeRead(key, defaultValue) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

const DataStore = {
  // Reads all persisted keys into AppState; seeds default categories on
  // first run (Requirement 5.4), then persists the seeded state.
  load() {
    AppState.transactions = safeRead(LS_KEYS.transactions, []);
    AppState.categories = safeRead(LS_KEYS.categories, []);
    AppState.monthlyLimit = safeRead(LS_KEYS.monthlyLimit, null);
    AppState.initialized = safeRead(LS_KEYS.initialized, false);

    if (!AppState.initialized) {
      AppState.categories = DEFAULT_CATEGORIES.slice();
      AppState.initialized = true;
      this.save();
    }
  },

  // Writes all four state fields back to localStorage (Requirements 8.1, 8.2).
  save() {
    localStorage.setItem(LS_KEYS.transactions, JSON.stringify(AppState.transactions));
    localStorage.setItem(LS_KEYS.categories, JSON.stringify(AppState.categories));
    localStorage.setItem(LS_KEYS.monthlyLimit, JSON.stringify(AppState.monthlyLimit));
    localStorage.setItem(LS_KEYS.initialized, JSON.stringify(AppState.initialized));
  },

  // Returns a shallow copy of the in-memory state.
  getState() {
    return { ...AppState };
  },

  // Merges a partial state into AppState and persists immediately.
  setState(partial) {
    Object.assign(AppState, partial);
    this.save();
  }
};

// [VALIDATORS]
// Pure validation helpers. Each method returns a plain result object so
// callers can display errors without coupling validation to the DOM.

const Validators = {
  // Validates an add-transaction form submission (Requirements 3.2, 3.3, 3.4).
  //
  // formData: {
  //   type     : "income" | "expense"
  //   amount   : string | number   (raw form value — may be empty string)
  //   date     : string            (expected "YYYY-MM-DD"; may be empty)
  //   category : string | null     (required only when type === "expense")
  // }
  //
  // Returns { valid: boolean, errors: string[] }.
  // errors is an empty array when valid is true.
  transaction(formData) {
    const errors = [];

    // --- Amount (Requirement 3.2) ---
    // Treat empty string, null, undefined, or whitespace-only as missing.
    const rawAmount = formData.amount;
    if (rawAmount === null || rawAmount === undefined || String(rawAmount).trim() === '') {
      errors.push('Amount is required.');
    } else {
      const parsed = Number(rawAmount);
      if (!isFinite(parsed)) {
        errors.push('Amount must be a valid number.');
      } else if (parsed <= 0) {
        errors.push('Amount must be greater than zero.');
      }
    }

    // --- Date (Requirement 3.2) ---
    const rawDate = formData.date;
    if (rawDate === null || rawDate === undefined || String(rawDate).trim() === '') {
      errors.push('Date is required.');
    }

    // --- Category (Requirements 3.3, 3.4) ---
    // Only mandatory when the transaction type is "expense".
    if (formData.type === 'expense') {
      const cat = formData.category;
      if (cat === null || cat === undefined || String(cat).trim() === '') {
        errors.push('Category is required for expense transactions.');
      }
    }
    // Income without a category is explicitly valid (Requirement 3.4).

    return { valid: errors.length === 0, errors };
  },

  // Validates a proposed new category name against the existing list
  // (Requirement 5.2).
  // - name     {string}   The candidate name entered by the user.
  // - existing {string[]} Category names currently in AppState.
  // Returns { valid: boolean, error: string|null }.
  category(name, existing) {
    // Reject blank or whitespace-only names.
    if (typeof name !== 'string' || name.trim() === '') {
      return { valid: false, error: 'Category name cannot be blank.' };
    }

    // Reject duplicates using a case-insensitive comparison.
    const normalised = name.trim().toLowerCase();
    const isDuplicate = existing.some(
      (cat) => cat.toLowerCase() === normalised
    );
    if (isDuplicate) {
      return {
        valid: false,
        error: `Category "${name.trim()}" already exists.`
      };
    }

    return { valid: true, error: null };
  },

  // Validates a monthly spending limit value (Requirement 7.1).
  // - value {string | number} The candidate limit entered by the user.
  // Returns { valid: boolean, error: string|null }.
  monthlyLimit(value) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return { valid: false, error: 'Limit amount is required.' };
    }
    const parsed = Number(value);
    if (!isFinite(parsed)) {
      return { valid: false, error: 'Limit must be a valid number.' };
    }
    if (parsed <= 0) {
      return { valid: false, error: 'Limit must be greater than zero.' };
    }
    return { valid: true, error: null };
  }
};

// [COMPUTED]
// Pure helper functions that derive values from AppState.
// None of these functions read or write localStorage, touch the DOM, or
// produce side effects — they are plain data transformations.

// Returns the "YYYY-MM" prefix of a "YYYY-MM-DD" date string (Requirement 6.1).
function monthKey(dateStr) {
  return String(dateStr).slice(0, 7);
}

// Computes the all-time balance: Σ income.amount − Σ expense.amount
// across every transaction in the array (Requirement 1.1).
function computeBalance(transactions) {
  return transactions.reduce((acc, tx) => {
    return tx.type === 'income' ? acc + tx.amount : acc - tx.amount;
  }, 0);
}

// Returns { income, expenses, balance } for the given calendar month key.
// Only transactions whose monthKey(date) === mk are included (Requirements 6.1, 6.2).
function computeMonthlyTotals(transactions, mk) {
  let income = 0;
  let expenses = 0;
  for (const tx of transactions) {
    if (monthKey(tx.date) !== mk) continue;
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expenses += tx.amount;
    }
  }
  return { income, expenses, balance: income - expenses };
}

// Returns a Map<category, totalAmount> for expense transactions in the given
// month key (Requirement 4.1).
function computeCategoryTotals(transactions, mk) {
  const totals = new Map();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (monthKey(tx.date) !== mk) continue;
    const prev = totals.get(tx.category) || 0;
    totals.set(tx.category, prev + tx.amount);
  }
  return totals;
}

// Returns a Map<category, percent> from a categoryTotals Map and the total
// monthly expense sum.  Returns an empty Map when monthlyExpenses is 0 to
// avoid division-by-zero (Requirement 4.1, 4.3).
function computeCategoryPercents(categoryTotals, monthlyExpenses) {
  // Requirement 4.1, 4.3 — guard against 0, null, and undefined denominators.
  if (monthlyExpenses === null || monthlyExpenses === undefined || monthlyExpenses === 0) {
    return new Map();
  }
  const percents = new Map();
  for (const [cat, amount] of categoryTotals) {
    percents.set(cat, (amount / monthlyExpenses) * 100);
  }
  return percents;
}

// Returns true iff a non-null monthly limit exists and the monthly expenses
// strictly exceed it (Requirements 7.2, 7.3).
function isOverLimit(monthlyExpenses, monthlyLimit) {
  return monthlyLimit !== null && monthlyExpenses > monthlyLimit;
}

// [CHART]
// Canvas-based pie chart renderer.  Pure drawing logic — no DOM queries
// beyond the canvas element passed in by the caller.

// Fixed palette of 10 accessible, distinguishable colors assigned to
// categories by index (cycles when there are more than 10 categories).
const CHART_COLORS = [
  '#4E79A7', '#F28E2B', '#E15759', '#76B7B2',
  '#59A14F', '#EDC948', '#B07AA1', '#FF9DA7',
  '#9C755F', '#BAB0AC'
];

const Chart = {
  // Draws a pie chart onto canvasEl from an array of segments.
  //
  // segments: Array<{ label: string, value: number, color?: string }>
  //   - If a segment omits color, CHART_COLORS[index % 10] is used automatically.
  //   - segments with value === 0 are skipped so they don't appear in the arc.
  //
  // When segments is empty or every value is zero the canvas shows "No data"
  // centered on the element (Requirements 4.1, 4.4).
  render(canvasEl, segments) {
    if (!canvasEl) return;

    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const w = canvasEl.width;
    const h = canvasEl.height;

    // Skip drawing on degenerate canvases.
    if (w === 0 || h === 0) return;

    // Always start clean.
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;

    // Filter out zero-value segments so they don't produce invisible arcs.
    // Assign palette colors (cycling with modulo) for any segment that lacks
    // an explicit color (Requirement 4.1).
    const active = (segments || [])
      .map((s, i) => ({
        ...s,
        color: s.color || CHART_COLORS[i % CHART_COLORS.length]
      }))
      .filter(s => s.value > 0);

    const total = active.reduce((sum, s) => sum + s.value, 0);

    // --- Empty / no-data state (Requirement 4.4) ---
    if (active.length === 0 || total === 0) {
      ctx.fillStyle = '#888';
      ctx.font = `${Math.round(Math.min(w, h) * 0.08)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No data', cx, cy);
      return;
    }

    // --- Pie geometry ---
    const outerRadius = Math.min(cx, cy) * 0.9;

    let startAngle = -Math.PI / 2;           // start at 12 o'clock

    for (const seg of active) {
      const sweep = (seg.value / total) * 2 * Math.PI;
      const endAngle = startAngle + sweep;

      ctx.beginPath();
      // Move to the centre, then sweep the outer arc (clockwise).
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerRadius, startAngle, endAngle);
      ctx.closePath();  // closes the pie slice back to the centre

      ctx.fillStyle = seg.color;
      ctx.fill();

      startAngle = endAngle;
    }
  }
};

// [RENDER]
// Pure DOM-projection functions.  Each function reads state data and rewrites
// the relevant DOM subtree; none of them read from localStorage directly.
// They depend on the [COMPUTED] and [CHART] helpers above.

// Formats a numeric amount for display in Indonesian Rupiah.
// Whole numbers show no decimals (e.g. "Rp15.000"); fractional amounts
// show up to 2 decimal places (e.g. "Rp15.000,50").
function formatAmount(n) {
  return 'Rp' + Number(n).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}


const Render = {
  // Updates #balance-amount text and toggles the .negative CSS class
  // (Requirements 1.1, 1.3).
  balance(balance) {
    const el = document.getElementById('balance-amount');
    if (!el) return;
    el.textContent = formatAmount(balance);
    if (balance < 0) {
      el.classList.add('negative');
    } else {
      el.classList.remove('negative');
    }
  },

  // Rewrites #transaction-list; shows/hides the empty-state message
  // (Requirements 2.1, 2.4, 2.5, 3.5).
  transactionList(transactions) {
    const list = document.getElementById('transaction-list');
    const emptyState = document.getElementById('transactions-empty-state');
    if (!list) return;

    // Clear previous items.
    list.innerHTML = '';

    if (transactions.length === 0) {
      if (emptyState) emptyState.hidden = false;
      return;
    }

    if (emptyState) emptyState.hidden = true;

    // Sort most-recent-first by date string (lexicographic on "YYYY-MM-DD").
    const sorted = transactions.slice().sort((a, b) => b.date.localeCompare(a.date));

    for (const tx of sorted) {
      const li = document.createElement('li');
      li.className = `transaction-item transaction-${tx.type}`;
      li.dataset.id = tx.id;

      // Amount
      const amountSpan = document.createElement('span');
      amountSpan.className = 'tx-amount';
      amountSpan.textContent = formatAmount(tx.amount);

      // Date
      const dateSpan = document.createElement('span');
      dateSpan.className = 'tx-date';
      dateSpan.textContent = tx.date;

      // Type badge
      const typeBadge = document.createElement('span');
      typeBadge.className = `tx-type tx-type--${tx.type}`;
      typeBadge.textContent = tx.type;

      li.appendChild(amountSpan);
      li.appendChild(dateSpan);
      li.appendChild(typeBadge);

      // Category tag — only for expenses (Requirement 2.4, 3.3).
      if (tx.type === 'expense' && tx.category) {
        const catTag = document.createElement('span');
        catTag.className = 'tx-category';
        catTag.textContent = tx.category;
        li.appendChild(catTag);
      }

      // Optional description
      if (tx.description) {
        const descSpan = document.createElement('span');
        descSpan.className = 'tx-description';
        descSpan.textContent = tx.description;
        li.appendChild(descSpan);
      }

      // Delete button (Requirement 2.3).
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-delete-tx';
      deleteBtn.dataset.id = tx.id;
      deleteBtn.setAttribute('aria-label', 'Delete transaction');
      deleteBtn.textContent = '✕';
      li.appendChild(deleteBtn);

      list.appendChild(li);
    }
  },

  // Rebuilds the <select id="tx-category"> options from the categories array
  // (Requirements 5.5).
  categorySelect(categories) {
    const select = document.getElementById('tx-category');
    if (!select) return;
    select.innerHTML = '';

    // Default disabled placeholder as the first option.
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '— Select a category —';
    placeholder.disabled = true;
    placeholder.selected = true;
    select.appendChild(placeholder);

    for (const cat of categories) {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      select.appendChild(opt);
    }
  },

  // Renders category chips in #category-list with delete buttons
  // (Requirements 5.1, 5.3, 9.3).
  categoryList(categories) {
    const list = document.getElementById('category-list');
    if (!list) return;
    list.innerHTML = '';

    for (const cat of categories) {
      const li = document.createElement('li');

      const nameSpan = document.createElement('span');
      nameSpan.className = 'category-name';
      nameSpan.textContent = cat;

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-delete-cat';
      deleteBtn.dataset.name = cat;
      deleteBtn.setAttribute('aria-label', `Delete category ${cat}`);
      deleteBtn.textContent = '✕';

      li.appendChild(nameSpan);
      li.appendChild(deleteBtn);
      list.appendChild(li);
    }
  },

  // Updates the month navigator label and disables prev/next buttons at
  // the data boundaries (Requirements 6.2, 6.3).
  monthNavigator(mk, minMonth, maxMonth) {
    const label = document.getElementById('month-label');
    const prevBtn = document.getElementById('prev-month');
    const nextBtn = document.getElementById('next-month');

    // Format "YYYY-MM" as a human-readable label like "July 2025".
    if (label) {
      if (mk) {
        const [year, month] = mk.split('-');
        const date = new Date(Number(year), Number(month) - 1, 1);
        label.textContent = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      } else {
        label.textContent = '';
      }
    }

    // If there are no transactions minMonth/maxMonth will be null — disable both.
    const noData = !minMonth || !maxMonth;
    if (prevBtn) prevBtn.disabled = noData || mk <= minMonth;
    if (nextBtn) nextBtn.disabled = noData || mk >= maxMonth;
  },

  // Updates the monthly summary totals and toggles the over-limit indicator
  // (Requirements 6.1, 7.2, 7.3, 7.4).
  monthlySummary(transactions, mk, monthlyLimit) {
    const { income, expenses, balance } = computeMonthlyTotals(transactions, mk);

    const incomeEl = document.getElementById('summary-income');
    const expensesEl = document.getElementById('summary-expenses');
    const balanceEl = document.getElementById('summary-balance');
    const notice = document.getElementById('over-limit-notice');

    if (incomeEl) incomeEl.textContent = formatAmount(income);
    if (expensesEl) expensesEl.textContent = formatAmount(expenses);
    if (balanceEl) balanceEl.textContent = formatAmount(balance);

    const over = isOverLimit(expenses, monthlyLimit);
    if (expensesEl) {
      if (over) {
        expensesEl.classList.add('over-limit');
      } else {
        expensesEl.classList.remove('over-limit');
      }
    }
    if (notice) {
      notice.style.display = over ? 'block' : 'none';
    }
  },

  // Renders the pie chart and legend for the given month key.
  // Aggregates expenses via computeCategoryTotals, builds segments with colors
  // from CHART_COLORS, then delegates drawing to Chart.render.
  // Shows/hides the empty-state element depending on whether expense data
  // exists (Requirements 4.1, 4.2, 4.3, 4.4).
  categoryChart(transactions, mk) {
    const canvasEl = document.getElementById('category-chart');
    const emptyState = document.getElementById('chart-empty-state');
    const legendEl = document.getElementById('chart-legend');

    // Aggregate category totals for this month (Requirement 4.1).
    const totals = computeCategoryTotals(transactions, mk);

    // Sum all expense values to detect the no-data case.
    let totalExpenses = 0;
    for (const amount of totals.values()) {
      totalExpenses += amount;
    }

    // --- Empty-state branch (Requirement 4.4) ---
    // Show the HTML empty-state message; skip Chart.render entirely so the
    // canvas is blank (the <p> message replaces the chart visually).
    if (totals.size === 0 || totalExpenses === 0) {
      if (emptyState) emptyState.hidden = false;
      if (legendEl) legendEl.innerHTML = '';
      // Clear any previously-drawn chart from the canvas.
      if (canvasEl) {
        const ctx = canvasEl.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      }
      return;
    }

    // Data is present — hide the empty-state element.
    if (emptyState) emptyState.hidden = true;

    // Build segments array; assign CHART_COLORS by insertion-order index
    // (cycles with modulo when categories > 10) (Requirement 4.1).
    const segments = [];
    let idx = 0;
    for (const [cat, amount] of totals) {
      segments.push({
        label: cat,
        value: amount,
        color: CHART_COLORS[idx % CHART_COLORS.length]
      });
      idx++;
    }

    // Draw the pie chart.
    Chart.render(canvasEl, segments);

    // --- Legend (Requirement 4.3) ---
    // Compute per-category percentages using the shared helper.
    const percents = computeCategoryPercents(totals, totalExpenses);

    if (legendEl) {
      legendEl.innerHTML = '';
      segments.forEach((seg) => {
        const pct = percents.get(seg.label) || 0;

        const li = document.createElement('li');
        li.className = 'legend-item';

        // Color swatch square.
        const swatch = document.createElement('span');
        swatch.className = 'legend-swatch';
        swatch.style.backgroundColor = seg.color;
        swatch.setAttribute('aria-hidden', 'true');

        // Category name.
        const name = document.createElement('span');
        name.className = 'legend-label';
        name.textContent = seg.label;

        // Percentage formatted to exactly 2 decimal places.
        const pctSpan = document.createElement('span');
        pctSpan.className = 'legend-percent';
        pctSpan.textContent = `${pct.toFixed(2)}%`;

        li.appendChild(swatch);
        li.appendChild(name);
        li.appendChild(pctSpan);
        legendEl.appendChild(li);
      });
    }
  },

  // Calls all render functions in sequence after any bulk state change
  // (Requirement 10.3).
  all(state, activeMonth) {
    // Derive minMonth and maxMonth from transaction dates.
    let minMonth = null;
    let maxMonth = null;
    for (const tx of state.transactions) {
      const mk = monthKey(tx.date);
      if (minMonth === null || mk < minMonth) minMonth = mk;
      if (maxMonth === null || mk > maxMonth) maxMonth = mk;
    }

    Render.balance(computeBalance(state.transactions));
    Render.transactionList(
      state.transactions.filter(tx => monthKey(tx.date) === activeMonth)
    );
    Render.categorySelect(state.categories);
    Render.categoryList(state.categories);
    Render.monthNavigator(activeMonth, minMonth, maxMonth);
    Render.monthlySummary(state.transactions, activeMonth, state.monthlyLimit);
    // Update the spending chart and legend (Requirement 4.2).
    Render.categoryChart(state.transactions, activeMonth);
  }
};

// [HANDLERS]
// Event handlers: the glue layer that connects DOM events to the data and
// rendering modules. Each handler validates input, mutates AppState via
// DataStore.setState, and triggers a re-render of the affected UI regions
// (Requirements 1.2, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 5.1, 5.2, 5.3, 6.2,
// 6.3, 7.1, 10.3).

// The currently selected month, as a "YYYY-MM" key.  Set on boot (task 7.4)
// and stepped by the prev/next month handlers.
let activeMonth = null;

// Internal helpers -----------------------------------------------------------

// Returns the current AppState snapshot via DataStore.
function currentState() {
  return DataStore.getState();
}

// Derives the min and max month keys across all transactions.
// Returns { minMonth: string|null, maxMonth: string|null }.
function monthBounds(transactions) {
  let minMonth = null;
  let maxMonth = null;
  for (const tx of transactions) {
    const mk = monthKey(tx.date);
    if (minMonth === null || mk < minMonth) minMonth = mk;
    if (maxMonth === null || mk > maxMonth) maxMonth = mk;
  }
  return { minMonth, maxMonth };
}

// Formats an "YYYY-MM" key as a human-readable label like "July 2025".
function monthLabel(mk) {
  if (!mk) return '';
  const [year, month] = mk.split('-');
  return new Date(Number(year), Number(month) - 1, 1)
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// Generates a unique transaction id. Uses crypto.randomUUID() when available
// and falls back to Date.now() for older environments (e.g. older Safari).
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// Clears all inline error messages inside a form element.
function clearFormErrors(formEl) {
  if (!formEl) return;
  const errors = formEl.querySelectorAll('.error-message');
  errors.forEach((el) => {
    el.textContent = '';
    el.hidden = true;
  });
}

// Shows a single inline error message on the element with the given id.
function showFieldError(elementId, message) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message || '';
  el.hidden = !message;
}

// Shows the inline guard message in the category management panel.
// Pass a message string to display, or null to hide.
function showCategoryGuard(message) {
  const el = document.getElementById('category-guard-message');
  if (!el) return;
  if (message) {
    el.textContent = message;
    el.hidden = false;
  } else {
    el.textContent = '';
    el.hidden = true;
  }
}

// Updates the "Current limit: ..." display in the monthly limit panel.
function updateCurrentLimitDisplay(limit) {
  const el = document.getElementById('current-limit-display');
  if (!el) return;
  el.textContent = limit !== null && limit !== undefined
    ? formatAmount(Number(limit))
    : 'Not set';
}

// Re-renders every region that depends on the transaction collection:
// balance, transaction list, month navigator, chart, and summary
// (Requirements 1.2, 2.2, 10.3).
function rerenderTransactionViews() {
  const state = currentState();
  Render.balance(computeBalance(state.transactions));
  Render.transactionList(
    state.transactions.filter((tx) => monthKey(tx.date) === activeMonth)
  );
  Render.monthlySummary(state.transactions, activeMonth, state.monthlyLimit);
  Render.categoryChart(state.transactions, activeMonth);
}

// Re-renders the month navigator along with all month-scoped views.
function rerenderMonthViews() {
  const state = currentState();
  const { minMonth, maxMonth } = monthBounds(state.transactions);
  Render.monthNavigator(activeMonth, minMonth, maxMonth);
  Render.transactionList(
    state.transactions.filter((tx) => monthKey(tx.date) === activeMonth)
  );
  Render.monthlySummary(state.transactions, activeMonth, state.monthlyLimit);
  Render.categoryChart(state.transactions, activeMonth);
}

// Maps validator error strings to their target error elements.  The first
// matching field for each error message is shown in the correct slot.
function showTransactionErrors(errors) {
  const mappings = [
    { match: /amount/i, id: 'tx-amount-error' },
    { match: /date/i, id: 'tx-date-error' },
    { match: /category/i, id: 'tx-category-error' }
  ];

  // Reset all three fields first.
  for (const m of mappings) showFieldError(m.id, null);

  for (const err of errors) {
    const target = mappings.find((m) => m.match.test(err));
    if (target) {
      showFieldError(target.id, err);
    }
  }
}

// Handlers -------------------------------------------------------------------

const Handlers = {
  // Add-transaction form submit (Requirements 3.1, 3.2, 3.3, 3.4, 1.2, 2.2).
  handleAddTransaction(event) {
    event.preventDefault();

    const form = event.target;

    // Gather raw form values.
    const typeEl = form.querySelector('#tx-type');
    const amountEl = form.querySelector('#tx-amount');
    const dateEl = form.querySelector('#tx-date');
    const categoryEl = form.querySelector('#tx-category');
    const descriptionEl = form.querySelector('#tx-description');

    const type = typeEl ? typeEl.value : 'expense';
    const categoryValue = categoryEl ? categoryEl.value : '';
    const description = descriptionEl ? descriptionEl.value.trim() : '';

    const formData = {
      type,
      amount: amountEl ? amountEl.value : '',
      date: dateEl ? dateEl.value : '',
      category: type === 'expense' ? categoryValue : null
    };

    clearFormErrors(form);

    // Validate (Requirements 3.2, 3.3, 3.4).
    const result = Validators.transaction(formData);
    if (!result.valid) {
      showTransactionErrors(result.errors);
      return;
    }

    // Build the transaction record.  The amount is rounded to 2 dp so
    // stored and rendered values always agree (Requirement 2.2).
    const amount = Math.round(Number(formData.amount) * 100) / 100;

    const tx = {
      id: generateId(),
      type: formData.type,
      amount,
      date: formData.date,
      category: formData.type === 'expense' ? (categoryValue || null) : null,
      description: description || null
    };

    const state = currentState();
    DataStore.setState({
      transactions: state.transactions.concat([tx])
    });

    // If the new transaction is in a month outside the current navigator
    // bounds, jump the active month so the user sees their entry.
    const txMonth = monthKey(tx.date);
    if (!activeMonth) {
      activeMonth = txMonth;
    }

    rerenderMonthViews();
    rerenderTransactionViews();

    // Reset the form for the next entry.
    form.reset();
    // reset() clears the select back to its placeholder, which is the
    // expected state for a fresh expense entry.
    // Re-sync the category row visibility after reset (type reverts to "expense").
    const txCategoryRowEl = document.getElementById('tx-category-row');
    if (txCategoryRowEl) txCategoryRowEl.hidden = false;
  },

  // Delete-transaction button (Requirement 2.3).
  handleDeleteTransaction(id) {
    const confirmed = window.confirm(
      'Delete this transaction? This cannot be undone.'
    );
    if (!confirmed) return;

    const state = currentState();
    const remaining = state.transactions.filter((tx) => tx.id !== id);
    if (remaining.length === state.transactions.length) return; // not found

    DataStore.setState({ transactions: remaining });
    DataStore.save();

    // If the deleted transaction was the last one in the active month,
    // fall back to a month that still has data (or null when empty).
    const { minMonth, maxMonth } = monthBounds(remaining);
    if (activeMonth && (activeMonth < minMonth || activeMonth > maxMonth)) {
      activeMonth = maxMonth;
    }

    rerenderMonthViews();
    rerenderTransactionViews();
  },

  // Add-category form submit (Requirements 5.1, 5.2).
  handleAddCategory(event) {
    event.preventDefault();

    const form = event.target;
    const nameInput = form.querySelector('#new-category-name');
    const name = nameInput ? nameInput.value : '';

    const state = currentState();

    clearFormErrors(form);
    showCategoryGuard(null);

    const result = Validators.category(name, state.categories);
    if (!result.valid) {
      showFieldError('category-error', result.error);
      return;
    }

    const trimmed = name.trim();
    DataStore.setState({
      categories: state.categories.concat([trimmed])
    });

    Render.categorySelect(currentState().categories);
    Render.categoryList(currentState().categories);
    form.reset();
  },

  // Delete-category chip (Requirements 5.3, 5.1).
  handleDeleteCategory(name) {
    const state = currentState();
    showCategoryGuard(null);

    // Guard: refuse to delete a category that is still referenced by any
    // transaction (Requirement 5.3).
    const usedCount = state.transactions.filter(
      (tx) => tx.category === name
    ).length;
    if (usedCount > 0) {
      showCategoryGuard(
        `Cannot delete '${name}' — it is used by ${usedCount} transactions.`
      );
      return;
    }

    const remaining = state.categories.filter((cat) => cat !== name);
    DataStore.setState({ categories: remaining });
    Render.categorySelect(remaining);
    Render.categoryList(remaining);
  },

  // Set-monthly-limit form submit (Requirements 7.1, 7.2, 7.3).
  handleSetMonthlyLimit(event) {
    event.preventDefault();

    const form = event.target;
    const limitInput = form.querySelector('#limit-input');
    const value = limitInput ? limitInput.value : '';

    clearFormErrors(form);

    const result = Validators.monthlyLimit(value);
    if (!result.valid) {
      showFieldError('limit-error', result.error);
      return;
    }

    const limit = Math.round(Number(value) * 100) / 100;
    DataStore.setState({ monthlyLimit: limit });

    updateCurrentLimitDisplay(limit);
    Render.monthlySummary(
      currentState().transactions,
      activeMonth,
      limit
    );
  },

  // Previous-month button (Requirements 6.2, 6.3).
  handlePrevMonth() {
    const state = currentState();
    const { minMonth, maxMonth } = monthBounds(state.transactions);
    if (!minMonth || !activeMonth) return;

    // Step back one month and clamp to the data bounds.
    let [year, month] = activeMonth.split('-').map(Number);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
    let prev = `${year}-${String(month).padStart(2, '0')}`;
    if (prev < minMonth) prev = minMonth;
    if (prev > maxMonth) prev = maxMonth;

    activeMonth = prev;
    rerenderMonthViews();
  },

  // Next-month button (Requirements 6.2, 6.3).
  handleNextMonth() {
    const state = currentState();
    const { minMonth, maxMonth } = monthBounds(state.transactions);
    if (!maxMonth || !activeMonth) return;

    // Step forward one month and clamp to the data bounds.
    let [year, month] = activeMonth.split('-').map(Number);
    month += 1;
    if (month === 13) {
      month = 1;
      year += 1;
    }
    let next = `${year}-${String(month).padStart(2, '0')}`;
    if (next > maxMonth) next = maxMonth;
    if (next < minMonth) next = minMonth;

    activeMonth = next;
    rerenderMonthViews();
  }
};

// [BOOT]
// Initialises the application on DOMContentLoaded.
// Wires all event listeners and performs the first full render.

const Boot = {
  init() {
    // 1. Restore persisted state from localStorage (Requirements 8.2, 8.3).
    DataStore.load();

    // 2. Set the module-level activeMonth to the current calendar month
    //    formatted as "YYYY-MM" (Requirement 10.2).
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    activeMonth = `${yyyy}-${mm}`;

    // 3. Wire event listeners -------------------------------------------

    // Add-transaction form submit.
    const transactionForm = document.getElementById('transaction-form');
    if (transactionForm) {
      transactionForm.addEventListener('submit', Handlers.handleAddTransaction);
    }

    // Toggle category row visibility when transaction type changes (Task 9.3).
    // The category row is only relevant for expenses (Requirement 3.3, 3.4).
    const txTypeSelect = document.getElementById('tx-type');
    const txCategoryRow = document.getElementById('tx-category-row');
    function updateCategoryRowVisibility() {
      if (!txTypeSelect || !txCategoryRow) return;
      txCategoryRow.hidden = txTypeSelect.value === 'income';
    }
    if (txTypeSelect) {
      txTypeSelect.addEventListener('change', updateCategoryRowVisibility);
      // Set initial state to match the default select value.
      updateCategoryRowVisibility();
    }

    // Add-category form submit.
    const categoryForm = document.getElementById('category-form');
    if (categoryForm) {
      categoryForm.addEventListener('submit', Handlers.handleAddCategory);
    }

    // Set-monthly-limit form submit.
    const limitForm = document.getElementById('limit-form');
    if (limitForm) {
      limitForm.addEventListener('submit', Handlers.handleSetMonthlyLimit);
    }

    // Delete-transaction via event delegation on #transaction-list.
    // Buttons carry class "btn-delete-tx" and data-id (Requirement 2.3).
    const transactionList = document.getElementById('transaction-list');
    if (transactionList) {
      transactionList.addEventListener('click', (event) => {
        const btn = event.target.closest('.btn-delete-tx');
        if (!btn) return;
        const id = btn.dataset.id;
        if (id) Handlers.handleDeleteTransaction(id);
      });
    }

    // Delete-category via event delegation on #category-list.
    // Buttons carry class "btn-delete-cat" and data-name (Requirement 5.3).
    const categoryList = document.getElementById('category-list');
    if (categoryList) {
      categoryList.addEventListener('click', (event) => {
        const btn = event.target.closest('.btn-delete-cat');
        if (!btn) return;
        const name = btn.dataset.name;
        if (name) Handlers.handleDeleteCategory(name);
      });
    }

    // Month navigation prev/next buttons (Requirements 6.2, 6.3).
    const prevBtn = document.getElementById('prev-month');
    const nextBtn = document.getElementById('next-month');
    if (prevBtn) prevBtn.addEventListener('click', Handlers.handlePrevMonth);
    if (nextBtn) nextBtn.addEventListener('click', Handlers.handleNextMonth);

    // 4. Initial full render (Requirement 10.2).
    const state = DataStore.getState();
    Render.all(state, activeMonth);

    // Keep the current-limit display in sync with any persisted limit.
    updateCurrentLimitDisplay(state.monthlyLimit);
  }
};

// Kick everything off once the HTML is fully parsed (Requirement 10.2).
document.addEventListener('DOMContentLoaded', Boot.init);
