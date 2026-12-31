/* =====================================================
   1. STATE
   All app data lives here. The screen is always drawn from it.
   ===================================================== */
const SHOP_NAME = "ShopEasy";
const GST_RATE = 0.18;       // 18% GST
const LOW_STOCK_LIMIT = 5;   // below this number, stock is "low"

// Why: one object holds every storage key, so a typo cannot create a new key by mistake.
const STORAGE_KEYS = {
  products: "shopeasy_products",
  cart: "shopeasy_cart",
  bills: "shopeasy_bills",
  billCounter: "shopeasy_bill_counter",
  coupon: "shopeasy_coupon",
  theme: "shopeasy_theme",
};

// Why: coupons are plain data, so adding a new coupon needs no new code.
// type "percent" = percentage off, type "flat" = fixed rupees off.
const COUPONS = {
  SAVE10: { type: "percent", value: 10, minSubtotal: 0 },
  SAVE20: { type: "percent", value: 20, minSubtotal: 500 },
  FLAT50: { type: "flat", value: 50, minSubtotal: 200 },
};

let products = [];             // array of product objects
let cart = [];                 // array of { productId, quantity }
let bills = [];                // array of bill objects (snapshots)
let billCounter = 0;           // last bill number used
let appliedCoupon = null;      // coupon code string or null
let editingProductId = null;   // id of the product being edited, or null
let pendingConfirm = null;     // what the confirm box will do, for example { action, id }
let searchText = "";           // what the user typed in the search box
let selectedCategory = "";     // "" means "all categories"
let couponFeedback = "";       // last coupon error message
let billMessageText = "";      // last "Generate Bill" error message
let idCounter = 0;             // makes ids created in the same millisecond different
let saveWarningShown = false;  // so the "cannot save" toast shows only once

// Saved DOM references so we do not search the page again and again.
const productForm = document.getElementById("product-form");
const formTitle = document.getElementById("form-title");
const nameInput = document.getElementById("product-name");
const categoryInput = document.getElementById("product-category");
const priceInput = document.getElementById("product-price");
const stockInput = document.getElementById("product-stock");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const searchInput = document.getElementById("search-input");
const categoryFilter = document.getElementById("category-filter");
const productList = document.getElementById("product-list");
const productCount = document.getElementById("product-count");
const cartList = document.getElementById("cart-list");
const cartCount = document.getElementById("cart-count");
const couponBox = document.getElementById("coupon-box");
const couponInput = document.getElementById("coupon-input");
const applyCouponBtn = document.getElementById("apply-coupon-btn");
const couponMessage = document.getElementById("coupon-message");
const billSummary = document.getElementById("bill-summary");
const generateBillBtn = document.getElementById("generate-bill-btn");
const billMessage = document.getElementById("bill-message");
const statRevenue = document.getElementById("stat-revenue");
const statBills = document.getElementById("stat-bills");
const statBest = document.getElementById("stat-best");
const statProducts = document.getElementById("stat-products");
const statLow = document.getElementById("stat-low");
const lowStockList = document.getElementById("low-stock-list");
const lowCount = document.getElementById("low-count");
const billsList = document.getElementById("bills-list");
const billsCount = document.getElementById("bills-count");
const sampleDataBtn = document.getElementById("sample-data-btn");
const resetDataBtn = document.getElementById("reset-data-btn");
const confirmModal = document.getElementById("confirm-modal");
const confirmTitle = document.getElementById("confirm-title");
const confirmText = document.getElementById("confirm-text");
const confirmCancelBtn = document.getElementById("confirm-cancel");
const confirmOkBtn = document.getElementById("confirm-ok");
const receiptModal = document.getElementById("receipt-modal");
const receiptContent = document.getElementById("receipt-content");
const receiptCloseBtn = document.getElementById("receipt-close");
const receiptPrintBtn = document.getElementById("receipt-print");
const storageNotice = document.getElementById("storage-notice");
const storageNoticeText = document.getElementById("storage-notice-text");
const storageNoticeClose = document.getElementById("storage-notice-close");
const toastContainer = document.getElementById("toast-container");
const themeToggle = document.getElementById("theme-toggle");

/* =====================================================
   2. HELPERS
   Small functions that do one job.
   ===================================================== */

// Why: user text goes into innerHTML. Turning < and > into safe text stops
// someone from typing HTML or script that would run on our page.
function escapeHTML(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Why: 0.1 + 0.2 gives 0.30000000000000004 in JavaScript. Rounding fixes it.
function roundToTwo(number) {
  return Math.round((number + Number.EPSILON) * 100) / 100;
}

function formatCurrency(amount) {
  return "₹" + roundToTwo(amount).toFixed(2);
}

// Why: every product and bill needs its own id. Time + counter never repeats.
function generateId(prefix) {
  idCounter += 1;
  return prefix + Date.now() + "_" + idCounter;
}

// Why: "BILL-0007" looks like a real bill number. padStart adds the zeros.
function formatBillNumber(number) {
  return "BILL-" + String(number).padStart(4, "0");
}

// Why: we store dates as ISO text and only make them pretty when showing them.
function formatDate(isoText) {
  const date = new Date(isoText);
  if (isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Why: remove extra spaces once, so we save and compare the same clean text.
function cleanName(name) {
  return name.trim().replace(/\s+/g, " ");
}

// Why: "  Kaju   Katli " and "kaju katli" should count as the same name.
function normalizeName(name) {
  return cleanName(name).toLowerCase();
}

// Why: coupon matching must ignore spaces and capital letters.
function normalizeCouponCode(text) {
  return text.trim().toUpperCase();
}

// Why: one place decides the badge, so every screen agrees.
function getStatus(stock) {
  if (stock === 0) return { label: "Out of Stock", className: "badge--out" };
  if (stock < LOW_STOCK_LIMIT) return { label: "Low Stock", className: "badge--low" };
  return { label: "In Stock", className: "badge--in" };
}

// Why: find() gives back the product that matches an id (or undefined if none).
function findProductById(id) {
  return products.find((product) => product.id === id);
}

// Why: some() answers a yes/no question. While editing, the product's own
// current name must not count as a duplicate, so we skip it with ignoreId.
function isDuplicateName(name, ignoreId) {
  const wanted = normalizeName(name);
  return products.some(
    (product) => product.id !== ignoreId && normalizeName(product.name) === wanted
  );
}

// Why: the search box and the category dropdown must work TOGETHER.
// A product is shown only when it passes BOTH checks.
function getVisibleProducts() {
  const query = normalizeName(searchText);

  return products.filter((product) => {
    // includes("") is always true, so an empty search shows everything.
    const matchesSearch = normalizeName(product.name).includes(query);
    const matchesCategory = selectedCategory === "" || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });
}

// Why: the cart stores only id + quantity. Price and stock are looked up from
// the product each time, so they are always fresh (for example after an edit).
function getCartLines() {
  return cart
    .map((item) => ({ item: item, product: findProductById(item.productId) }))
    // Safety: skip any cart item whose product no longer exists.
    .filter((line) => line.product !== undefined);
}

// Why: reduce() adds up many numbers into one number.
function getTotalPieces(lines) {
  return lines.reduce((sum, line) => sum + line.item.quantity, 0);
}

function calculateSubtotal(lines) {
  const sum = lines.reduce((total, line) => total + line.product.price * line.item.quantity, 0);
  return roundToTwo(sum);
}

// Why: hasOwnProperty makes sure we only accept real coupons from our list.
function getCoupon(code) {
  if (code === null) return null;
  return Object.prototype.hasOwnProperty.call(COUPONS, code) ? COUPONS[code] : null;
}

function describeCoupon(code) {
  const coupon = getCoupon(code);
  if (!coupon) return "";
  return coupon.type === "percent" ? `${coupon.value}% off` : `${formatCurrency(coupon.value)} off`;
}

// Why: returns a friendly problem text, or "" when the coupon can be used.
function getCouponProblem(code, subtotal) {
  if (code === "") return "Please enter a coupon code.";
  const coupon = getCoupon(code);
  if (!coupon) return "This coupon code is not valid.";
  if (subtotal === 0) return "Add items to the cart before applying a coupon.";
  if (subtotal < coupon.minSubtotal) {
    return `${code} needs a minimum purchase of ${formatCurrency(coupon.minSubtotal)}.`;
  }
  return "";
}

// Why: the discount can never be bigger than the subtotal, so total is never negative.
function calculateDiscount(code, subtotal) {
  const coupon = getCoupon(code);
  if (!coupon || subtotal < coupon.minSubtotal) return 0;

  const rawDiscount = coupon.type === "percent" ? (subtotal * coupon.value) / 100 : coupon.value;
  return roundToTwo(Math.min(rawDiscount, subtotal));
}

// Why: ONE function does all the bill maths, so the cart, the receipt and the
// saved bill always show the same numbers.
// Order: subtotal -> discount -> GST on (subtotal - discount) -> total.
function calculateTotals() {
  const subtotal = calculateSubtotal(getCartLines());
  const discount = calculateDiscount(appliedCoupon, subtotal);
  const afterDiscount = roundToTwo(subtotal - discount);
  const gst = roundToTwo(afterDiscount * GST_RATE);
  const total = Math.max(0, roundToTwo(afterDiscount + gst));

  return {
    subtotal: subtotal,
    couponCode: appliedCoupon,
    discount: discount,
    afterDiscount: afterDiscount,
    gst: gst,
    total: total,
  };
}

// Why: stock can change after items were added to the cart, so we check again.
function findStockProblems(lines) {
  return lines
    .filter((line) => line.item.quantity > line.product.stock)
    .map((line) => `${line.product.name}: only ${line.product.stock} left in stock.`);
}

/* ----- Dashboard calculations ----- */

function getTotalRevenue() {
  // reduce() starts at 0 and adds the total of every bill.
  return roundToTwo(bills.reduce((sum, bill) => sum + bill.total, 0));
}

function getLowStockProducts() {
  return products.filter((product) => product.stock < LOW_STOCK_LIMIT);
}

// Why: best seller = the product with the most pieces sold across ALL bills.
function getBestSeller() {
  // Step 1: reduce() builds an object like { productId: { name, quantity } }.
  const soldByProduct = bills.reduce((result, bill) => {
    bill.items.forEach((item) => {
      if (!result[item.productId]) {
        result[item.productId] = { name: item.name, quantity: 0 };
      }
      result[item.productId].quantity += item.quantity;
    });
    return result;
  }, {});

  // Step 2: reduce() again to pick the biggest. On a tie, the first one wins.
  const list = Object.values(soldByProduct);
  if (list.length === 0) return null;
  return list.reduce((best, current) => (current.quantity > best.quantity ? current : best));
}

/* =====================================================
   3. RENDERING
   These functions only draw. They never change the data.
   ===================================================== */

function renderProductRow(product) {
  const status = getStatus(product.stock);
  const safeName = escapeHTML(product.name);
  // Why: ids are escaped too, because saved data could have been edited by hand.
  const safeId = escapeHTML(product.id);
  const rowClass = product.id === editingProductId ? "is-editing" : "";
  // Why: an out-of-stock product cannot be sold, so its cart button is disabled.
  const cartDisabled = product.stock === 0 ? "disabled" : "";

  // data-action tells us WHAT to do, data-id tells us WHICH product.
  return `
    <tr class="${rowClass}">
      <td data-label="Name">${safeName}</td>
      <td data-label="Category">${escapeHTML(product.category)}</td>
      <td data-label="Price">${formatCurrency(product.price)}</td>
      <td data-label="Stock">${product.stock}</td>
      <td data-label="Status"><span class="badge ${status.className}">${status.label}</span></td>
      <td data-label="Actions">
        <div class="row-actions">
          <button class="btn btn--small btn--primary" type="button" ${cartDisabled}
            data-action="add-to-cart" data-id="${safeId}" aria-label="Add ${safeName} to cart">Add to Cart</button>
          <button class="btn btn--small btn--ghost" type="button"
            data-action="edit" data-id="${safeId}" aria-label="Edit ${safeName}">Edit</button>
          <button class="btn btn--small btn--danger" type="button"
            data-action="delete" data-id="${safeId}" aria-label="Delete ${safeName}">Delete</button>
        </div>
      </td>
    </tr>
  `;
}

function renderEmptyBox(icon, message) {
  return `
    <div class="empty">
      <div class="empty__icon">${icon}</div>
      <p>${message}</p>
    </div>
  `;
}

function renderProductCount(visibleCount) {
  const total = products.length;
  const isFiltering = searchText.trim() !== "" || selectedCategory !== "";

  if (isFiltering) {
    productCount.textContent = `${visibleCount} of ${total} items`;
  } else {
    productCount.textContent = `${total} ${total === 1 ? "item" : "items"}`;
  }
}

function renderProducts() {
  const visibleProducts = getVisibleProducts();
  renderProductCount(visibleProducts.length);

  // Why: two different empty situations need two different messages.
  if (products.length === 0) {
    productList.innerHTML = renderEmptyBox("📦", "No products yet. Add your first product.");
    return;
  }
  if (visibleProducts.length === 0) {
    productList.innerHTML = renderEmptyBox("🔍", "No products match your search or category.");
    return;
  }

  // map() turns each product into HTML text, join() glues them together.
  const rows = visibleProducts.map(renderProductRow).join("");

  productList.innerHTML = `
    <table class="table">
      <thead>
        <tr>
          <th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderCartLine(line) {
  const product = line.product;
  const quantity = line.item.quantity;
  const safeName = escapeHTML(product.name);
  const safeId = escapeHTML(product.id);
  const lineTotal = roundToTwo(product.price * quantity);
  // Why: a small hint tells the user why "+" will not add more.
  const maxNote = quantity >= product.stock
    ? `<p class="cart-item__note">Maximum available stock reached.</p>`
    : "";

  return `
    <div class="cart-item">
      <p class="cart-item__name">${safeName}</p>
      <p class="cart-item__price">${formatCurrency(product.price)} each</p>
      ${maxNote}
      <div class="cart-item__controls">
        <div class="qty">
          <button class="btn btn--small btn--ghost" type="button"
            data-action="decrease" data-id="${safeId}" aria-label="Decrease quantity of ${safeName}">−</button>
          <span class="qty__value">${quantity}</span>
          <button class="btn btn--small btn--ghost" type="button"
            data-action="increase" data-id="${safeId}" aria-label="Increase quantity of ${safeName}">+</button>
        </div>
        <strong class="cart-item__total">${formatCurrency(lineTotal)}</strong>
        <button class="btn btn--small btn--danger" type="button"
          data-action="remove" data-id="${safeId}" aria-label="Remove ${safeName} from cart">Remove</button>
      </div>
    </div>
  `;
}

function renderCart() {
  const lines = getCartLines();
  const totalPieces = getTotalPieces(lines);
  cartCount.textContent = `${totalPieces} ${totalPieces === 1 ? "item" : "items"}`;

  if (lines.length === 0) {
    cartList.innerHTML = renderEmptyBox("🛒", "Your cart is empty. Add a product to start billing.");
    return;
  }

  cartList.innerHTML = lines.map(renderCartLine).join("");
}

// Why: the coupon area shows an error (if any) and the applied coupon (if any).
function renderCoupon() {
  let html = "";

  if (couponFeedback !== "") {
    html += `<div class="coupon__message--error">${escapeHTML(couponFeedback)}</div>`;
  }
  if (appliedCoupon !== null) {
    html += `<div class="coupon__message--success">
      ${escapeHTML(appliedCoupon)} applied: ${escapeHTML(describeCoupon(appliedCoupon))}.
      <button class="link-btn" type="button" data-action="remove-coupon">Remove coupon</button>
    </div>`;
  }

  couponMessage.innerHTML = html;
}

function renderSummaryRow(label, amountText, extraClass) {
  return `<div class="summary__row ${extraClass}"><span>${label}</span><span>${amountText}</span></div>`;
}

function renderBilling() {
  const totals = calculateTotals();
  const hasDiscount = totals.discount > 0;

  renderCoupon();

  billSummary.innerHTML = [
    renderSummaryRow("Subtotal", formatCurrency(totals.subtotal), ""),
    hasDiscount
      ? renderSummaryRow(`Discount (${escapeHTML(totals.couponCode)})`, "−" + formatCurrency(totals.discount), "summary__row--discount")
      : renderSummaryRow("Discount", formatCurrency(0), ""),
    renderSummaryRow("Amount after discount", formatCurrency(totals.afterDiscount), ""),
    renderSummaryRow("GST (18%)", formatCurrency(totals.gst), ""),
    renderSummaryRow("Final Total", formatCurrency(totals.total), "summary__row--total"),
  ].join("");

  // Why: an empty cart cannot make a bill, so the button is switched off.
  generateBillBtn.disabled = getCartLines().length === 0;
  billMessage.textContent = billMessageText;
}

function renderStats() {
  const best = getBestSeller();

  statRevenue.textContent = formatCurrency(getTotalRevenue());
  statBills.textContent = bills.length;
  statBest.textContent = best ? `${best.name} (${best.quantity} sold)` : "No sales yet";
  statProducts.textContent = products.length;
  statLow.textContent = getLowStockProducts().length;
}

function renderLowStock() {
  const lowProducts = getLowStockProducts();
  lowCount.textContent = lowProducts.length;

  if (products.length === 0) {
    lowStockList.innerHTML = renderEmptyBox("📦", "No products yet.");
    return;
  }
  if (lowProducts.length === 0) {
    lowStockList.innerHTML = renderEmptyBox("👍", "All products are well stocked.");
    return;
  }

  lowStockList.innerHTML = lowProducts
    .map((product) => {
      const isOut = product.stock === 0;
      const note = isOut ? "Out of stock" : `Only ${product.stock} left`;
      return `
        <div class="low-item ${isOut ? "low-item--out" : ""}">
          <span class="low-item__name">${escapeHTML(product.name)}</span>
          <span>${note}</span>
        </div>
      `;
    })
    .join("");
}

function renderBills() {
  billsCount.textContent = `${bills.length} ${bills.length === 1 ? "bill" : "bills"}`;

  if (bills.length === 0) {
    billsList.innerHTML = renderEmptyBox("🧾", "No bills yet. Generate your first bill from the cart.");
    return;
  }

  // Why: slice() makes a copy, so reverse() does not flip the real array.
  // Newest bill comes first.
  billsList.innerHTML = bills
    .slice()
    .reverse()
    .map((bill) => {
      const pieces = bill.items.reduce((sum, item) => sum + item.quantity, 0);
      return `
        <div class="bill-item">
          <div>
            <p class="bill-item__no">${escapeHTML(bill.billNumber)}</p>
            <p class="bill-item__meta">${formatDate(bill.date)} · ${pieces} ${pieces === 1 ? "item" : "items"}</p>
          </div>
          <div class="bill-item__right">
            <strong>${formatCurrency(bill.total)}</strong>
            <button class="btn btn--small btn--ghost" type="button"
              data-action="view-bill" data-id="${escapeHTML(bill.id)}">View</button>
          </div>
        </div>
      `;
    })
    .join("");
}

// Why: the receipt is built from the saved bill snapshot, so old bills
// never change when a product price changes later.
function buildReceiptHTML(bill) {
  const rows = bill.items
    .map((item) => `
      <tr>
        <td>${escapeHTML(item.name)}</td>
        <td>${item.quantity}</td>
        <td>${formatCurrency(item.price)}</td>
        <td>${formatCurrency(item.lineTotal)}</td>
      </tr>
    `)
    .join("");

  const discountLabel = bill.couponCode ? `Discount (${escapeHTML(bill.couponCode)})` : "Discount";
  const afterDiscount = roundToTwo(bill.subtotal - bill.discount);

  return `
    <p class="receipt__shop">${SHOP_NAME}</p>
    <p class="receipt__sub">Cash Memo</p>
    <div class="receipt__meta">
      <span>${escapeHTML(bill.billNumber)}</span>
      <span>${formatDate(bill.date)}</span>
    </div>
    <table class="receipt__table">
      <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="receipt__totals">
      <div class="receipt__row"><span>Subtotal</span><span>${formatCurrency(bill.subtotal)}</span></div>
      <div class="receipt__row"><span>${discountLabel}</span><span>−${formatCurrency(bill.discount)}</span></div>
      <div class="receipt__row"><span>After discount</span><span>${formatCurrency(afterDiscount)}</span></div>
      <div class="receipt__row"><span>GST (18%)</span><span>${formatCurrency(bill.gst)}</span></div>
      <div class="receipt__row receipt__row--total"><span>Total</span><span>${formatCurrency(bill.total)}</span></div>
    </div>
    <p class="receipt__thanks">Thank you! Visit again.</p>
  `;
}

// Why: the form also follows the state. If editingProductId has a value,
// we are in "edit mode", otherwise in "add mode".
function renderFormMode() {
  const isEditing = editingProductId !== null;
  formTitle.textContent = isEditing ? "Edit Product" : "Add Product";
  submitBtn.textContent = isEditing ? "Update Product" : "Add Product";
  cancelEditBtn.hidden = !isEditing;
}

function renderAll() {
  renderStats();
  renderProducts();
  renderCart();
  renderBilling();
  renderLowStock();
  renderBills();
  renderFormMode();
}

// Why: feedback must be visible on screen, since alert() is not allowed.
// type can be "success", "error" or "warning".
function showToast(message, type) {
  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.textContent = message; // textContent is safe, no HTML is parsed
  toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function showFieldError(inputElement, errorId, message) {
  document.getElementById(errorId).textContent = message;
  inputElement.classList.toggle("has-error", message !== "");
}

function clearAllErrors() {
  showFieldError(nameInput, "error-name", "");
  showFieldError(categoryInput, "error-category", "");
  showFieldError(priceInput, "error-price", "");
  showFieldError(stockInput, "error-stock", "");
}

function showValidationErrors(errors) {
  showFieldError(nameInput, "error-name", errors.name || "");
  showFieldError(categoryInput, "error-category", errors.category || "");
  showFieldError(priceInput, "error-price", errors.price || "");
  showFieldError(stockInput, "error-stock", errors.stock || "");
}

function showStorageNotice(message) {
  storageNoticeText.textContent = message;
  storageNotice.hidden = false;
}

/* =====================================================
   4. EVENT HANDLERS
   Pattern: read input, validate, change state, then commitChanges()
   (which saves and redraws).
   ===================================================== */

// Why: this is the ONE place that finishes every change. Keeping the
// steps together means we never forget to save or redraw.
function commitChanges() {
  couponFeedback = "";
  billMessageText = "";

  // The cart may have changed, so check that the coupon is still allowed.
  const notice = revalidateAppliedCoupon();
  if (notice !== "") {
    couponFeedback = notice;
    showToast(notice, "warning");
  }

  saveAll();
  renderAll();
}

// Why: if the cart total drops below a coupon's minimum, the coupon must go.
// Returns a message when it removed the coupon, otherwise "".
function revalidateAppliedCoupon() {
  if (appliedCoupon === null) return "";

  const lines = getCartLines();
  const coupon = getCoupon(appliedCoupon);

  // Unknown coupon or empty cart: just drop it quietly.
  if (!coupon || lines.length === 0) {
    appliedCoupon = null;
    return "";
  }

  if (calculateSubtotal(lines) < coupon.minSubtotal) {
    const code = appliedCoupon;
    appliedCoupon = null;
    return `${code} was removed. It needs a minimum purchase of ${formatCurrency(coupon.minSubtotal)}.`;
  }
  return "";
}

/* ---------- Product handlers ---------- */

// Why: validation is separate from saving, so each function does one job.
// It returns an object of errors. An empty object means everything is valid.
function validateProductInput(name, category, priceText, stockText) {
  const errors = {};
  const trimmedName = cleanName(name);

  if (trimmedName === "") {
    errors.name = "Product name is required.";
  } else if (trimmedName.length < 2 || trimmedName.length > 40) {
    errors.name = "Name must be 2 to 40 characters.";
  } else if (isDuplicateName(trimmedName, editingProductId)) {
    errors.name = "A product with this name already exists.";
  }

  if (category === "") {
    errors.category = "Please select a category.";
  }

  // Regex: digits, optionally a dot with 1 or 2 digits. Blocks "-5", "1.999", "abc".
  if (priceText.trim() === "") {
    errors.price = "Price is required.";
  } else if (!/^\d+(\.\d{1,2})?$/.test(priceText.trim())) {
    errors.price = "Enter a valid price (max 2 decimals).";
  } else if (Number(priceText) <= 0) {
    errors.price = "Price must be greater than 0.";
  }

  // Regex: only digits, so decimals and negatives are rejected.
  if (stockText.trim() === "") {
    errors.stock = "Stock is required.";
  } else if (!/^\d+$/.test(stockText.trim())) {
    errors.stock = "Stock must be a whole number (0 or more).";
  }

  return errors;
}

function createProduct(name, category, priceText, stockText) {
  return {
    id: generateId("p_"),
    name: cleanName(name),
    category: category,
    price: roundToTwo(Number(priceText)),
    stock: Number(stockText),
  };
}

// Why: we never edit the old object in place. map() builds a new array where
// only the matching product is replaced, and every other product stays as it was.
function updateProduct(id, name, category, priceText, stockText) {
  products = products.map((product) => {
    if (product.id !== id) return product;
    return {
      id: product.id, // the id never changes
      name: cleanName(name),
      category: category,
      price: roundToTwo(Number(priceText)),
      stock: Number(stockText),
    };
  });
}

// Why: when a product is deleted, the cart must not keep it.
// filter() keeps every cart item except the one for this product.
function removeProductFromCart(productId) {
  cart = cart.filter((item) => item.productId !== productId);
}

// Why: after a stock edit, the cart may hold more pieces than now exist.
// This repairs the cart and returns a message (or "" if nothing changed).
// The price needs no repair, because the cart reads the price from the product.
function syncCartWithProduct(productId) {
  const item = cart.find((cartItem) => cartItem.productId === productId);
  const product = findProductById(productId);
  if (!item || !product) return "";

  if (product.stock === 0) {
    removeProductFromCart(productId);
    return `"${product.name}" is now out of stock, so it was removed from the cart.`;
  }
  if (item.quantity > product.stock) {
    item.quantity = product.stock;
    return `Cart quantity of "${product.name}" was reduced to ${product.stock} (new stock).`;
  }
  return "";
}

// Why: leaving edit mode is needed in several places, so it has its own function.
function leaveEditMode() {
  editingProductId = null;
  productForm.reset();
  clearAllErrors();
}

function handleFormSubmit(event) {
  event.preventDefault(); // stop the page from reloading

  const errors = validateProductInput(
    nameInput.value,
    categoryInput.value,
    priceInput.value,
    stockInput.value
  );

  showValidationErrors(errors);

  // Object.keys(errors).length > 0 means at least one field is wrong.
  if (Object.keys(errors).length > 0) {
    showToast("Please fix the highlighted fields.", "error");
    return;
  }

  if (editingProductId !== null) {
    saveEditedProduct();
  } else {
    saveNewProduct();
  }
}

function saveNewProduct() {
  const newProduct = createProduct(
    nameInput.value,
    categoryInput.value,
    priceInput.value,
    stockInput.value
  );

  products.push(newProduct);
  productForm.reset();
  clearAllErrors();
  commitChanges();

  nameInput.focus();
  showToast(`"${newProduct.name}" added successfully.`, "success");
}

function saveEditedProduct() {
  const id = editingProductId;
  const savedName = cleanName(nameInput.value);

  updateProduct(id, nameInput.value, categoryInput.value, priceInput.value, stockInput.value);
  // Repair the cart BEFORE redrawing, so the screen shows the final result.
  const cartNotice = syncCartWithProduct(id);

  leaveEditMode();
  commitChanges();

  showToast(`"${savedName}" updated successfully.`, "success");
  if (cartNotice !== "") showToast(cartNotice, "warning");
}

// Why: copy the product's values into the form so the user can change them.
function startEditing(productId) {
  const product = findProductById(productId);
  if (!product) return; // safety: the product may not exist any more

  editingProductId = productId;
  nameInput.value = product.name;
  categoryInput.value = product.category;
  priceInput.value = product.price;
  stockInput.value = product.stock;

  clearAllErrors();
  renderAll();

  // Why: on phones the form is above the list, so we bring it into view.
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
  nameInput.focus();
}

function handleCancelEdit() {
  leaveEditMode();
  renderAll();
}

function deleteProduct(productId) {
  const product = findProductById(productId);
  if (!product) return;

  // filter() keeps every product except the deleted one.
  products = products.filter((item) => item.id !== productId);
  removeProductFromCart(productId);

  // Why: if we just deleted the product being edited, leave edit mode.
  if (editingProductId === productId) leaveEditMode();

  commitChanges();
  showToast(`"${product.name}" deleted.`, "success");
}

/* ---------- Cart handlers ---------- */

function addToCart(productId) {
  const product = findProductById(productId);
  if (!product) return;

  if (product.stock === 0) {
    showToast(`"${product.name}" is out of stock.`, "error");
    return;
  }

  // Why: the same product must not get a second line. We look for an existing one.
  const existingItem = cart.find((item) => item.productId === productId);

  if (existingItem) {
    if (existingItem.quantity >= product.stock) {
      showToast(`Only ${product.stock} left in stock.`, "error");
      return;
    }
    existingItem.quantity += 1;
  } else {
    cart.push({ productId: productId, quantity: 1 });
  }

  commitChanges();
  showToast(`"${product.name}" added to cart.`, "success");
}

// change is +1 or -1.
// RULE used everywhere: pressing "-" when the quantity is 1 REMOVES the item.
function changeCartQuantity(productId, change) {
  const item = cart.find((cartItem) => cartItem.productId === productId);
  const product = findProductById(productId);
  if (!item || !product) return;

  const newQuantity = item.quantity + change;

  if (newQuantity < 1) {
    removeProductFromCart(productId);
  } else if (newQuantity > product.stock) {
    // Why: we can never sell more than we have.
    showToast(`Only ${product.stock} left in stock.`, "error");
    return;
  } else {
    item.quantity = newQuantity;
  }

  commitChanges();
}

function handleRemoveFromCart(productId) {
  removeProductFromCart(productId);
  commitChanges();
}

/* ---------- Search and filter handlers ---------- */

// Why: "input" fires on every key press, so the search is live.
function handleSearchInput() {
  searchText = searchInput.value;
  renderProducts();
}

function handleCategoryFilterChange() {
  selectedCategory = categoryFilter.value;
  renderProducts();
}

/* ---------- Coupon handlers ---------- */

function applyCoupon() {
  const code = normalizeCouponCode(couponInput.value);
  const subtotal = calculateSubtotal(getCartLines());
  const problem = getCouponProblem(code, subtotal);

  // Why: a bad coupon must not change the totals, so we only show a message.
  if (problem !== "") {
    couponFeedback = problem;
    renderBilling();
    return;
  }

  appliedCoupon = code;
  couponInput.value = "";
  commitChanges();
  showToast(`Coupon ${code} applied.`, "success");
}

function removeCoupon() {
  appliedCoupon = null;
  commitChanges();
  showToast("Coupon removed.", "success");
}

// Why: pressing Enter in the coupon box should work like clicking Apply.
function handleCouponKeydown(event) {
  if (event.key === "Enter") {
    event.preventDefault();
    applyCoupon();
  }
}

// EVENT DELEGATION: the Remove coupon button is created later by renderCoupon(),
// so one listener on the parent box catches it.
function handleCouponBoxClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  if (button.dataset.action === "remove-coupon") removeCoupon();
}

/* ---------- Billing and receipt handlers ---------- */

// Why: reduce stock by building a NEW products array (map), so nothing is changed in place.
function reduceStock(lines) {
  products = products.map((product) => {
    const line = lines.find((cartLine) => cartLine.product.id === product.id);
    if (!line) return product;
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      price: product.price,
      stock: product.stock - line.item.quantity,
    };
  });
}

// Why: a bill is a SNAPSHOT. We copy name and price into it, so later edits
// or deletes of a product never change an old bill.
function buildBill(lines, totals) {
  return {
    id: generateId("b_"),
    billNumber: formatBillNumber(billCounter),
    date: new Date().toISOString(),
    items: lines.map((line) => ({
      productId: line.product.id,
      name: line.product.name,
      price: line.product.price,
      quantity: line.item.quantity,
      lineTotal: roundToTwo(line.product.price * line.item.quantity),
    })),
    subtotal: totals.subtotal,
    couponCode: totals.couponCode,
    discount: totals.discount,
    gst: totals.gst,
    total: totals.total,
  };
}

function generateBill() {
  const lines = getCartLines();

  if (lines.length === 0) {
    billMessageText = "Your cart is empty. Add a product first.";
    renderBilling();
    return;
  }

  // Step 1: check the stock again, in case something changed.
  const problems = findStockProblems(lines);
  if (problems.length > 0) {
    billMessageText = problems.join(" ");
    renderBilling();
    return;
  }

  // Step 2 to 5: bill, stock, bills list, clear cart. The cart is cleared
  // right away, so a double click cannot create two bills.
  const totals = calculateTotals();
  billCounter += 1;
  const bill = buildBill(lines, totals);

  reduceStock(lines);
  bills.push(bill);
  cart = [];
  appliedCoupon = null;
  commitChanges();

  // Step 6: show the receipt.
  openReceipt(bill);
  showToast(`${bill.billNumber} generated.`, "success");
}

function openReceipt(bill) {
  receiptContent.innerHTML = buildReceiptHTML(bill);
  receiptModal.hidden = false;
  receiptCloseBtn.focus();
}

function closeReceipt() {
  receiptModal.hidden = true;
}

function handlePrintReceipt() {
  window.print(); // the print stylesheet hides everything except the receipt
}

// EVENT DELEGATION for the "View" buttons in the past bills list.
function handleBillsListClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  if (button.dataset.action === "view-bill") {
    const bill = bills.find((item) => item.id === button.dataset.id);
    if (bill) openReceipt(bill);
  }
}

/* ---------- Confirm box (used for Delete and Reset) ---------- */

function openConfirm(config) {
  pendingConfirm = config;
  confirmTitle.textContent = config.title;
  confirmText.textContent = config.text;
  confirmOkBtn.textContent = config.okLabel;
  confirmModal.hidden = false;
  confirmCancelBtn.focus(); // the safe choice gets the focus first
}

function closeConfirm() {
  pendingConfirm = null;
  confirmModal.hidden = true;
}

function handleConfirmOk() {
  // Why: on a double click the first click already cleared this, so nothing runs twice.
  if (pendingConfirm === null) return;

  const config = pendingConfirm;
  closeConfirm();

  if (config.action === "delete-product") deleteProduct(config.id);
  if (config.action === "reset-all") resetAllData();
}

/* ---------- Data tools ---------- */

function askDeleteProduct(productId) {
  const product = findProductById(productId);
  if (!product) return;

  openConfirm({
    action: "delete-product",
    id: productId,
    title: "Delete this product?",
    text: `"${product.name}" will be removed permanently.`,
    okLabel: "Yes, delete",
  });
}

function askResetAll() {
  openConfirm({
    action: "reset-all",
    id: null,
    title: "Reset all data?",
    text: "All products, the cart and all past bills will be deleted. This cannot be undone.",
    okLabel: "Yes, reset everything",
  });
}

function resetAllData() {
  products = [];
  cart = [];
  bills = [];
  billCounter = 0;
  appliedCoupon = null;
  searchText = "";
  selectedCategory = "";
  searchInput.value = "";
  categoryFilter.value = "";
  couponInput.value = "";
  leaveEditMode();

  commitChanges();
  showToast("All data was reset.", "success");
}

function loadSampleData() {
  // Why: sample data must never mix with the shop owner's real products.
  if (products.length > 0) {
    showToast("Sample data can only be added when there are no products.", "error");
    return;
  }

  const samples = [
    { name: "Kaju Katli", category: "Sweets", price: 120, stock: 25 },
    { name: "Gulab Jamun", category: "Sweets", price: 80, stock: 40 },
    { name: "Samosa", category: "Snacks", price: 15, stock: 3 },
    { name: "Namkeen Mixture", category: "Snacks", price: 60, stock: 12 },
    { name: "Tea Powder 250g", category: "Grocery", price: 110, stock: 18 },
    { name: "Basmati Rice 1kg", category: "Grocery", price: 95, stock: 4 },
    { name: "Mango Lassi", category: "Drinks", price: 35, stock: 0 },
  ];

  products = samples.map((sample) => ({
    id: generateId("p_"),
    name: sample.name,
    category: sample.category,
    price: sample.price,
    stock: sample.stock,
  }));

  commitChanges();
  showToast("Sample data loaded.", "success");
}

/* ---------- Delegated click handlers ---------- */

// EVENT DELEGATION: one listener on the parent handles every button in the
// product list, even the ones created later by renderProducts().
function handleProductListClick(event) {
  // closest() finds the button even if the click landed on text inside it.
  const button = event.target.closest("button[data-action]");
  if (!button) return; // the click was not on an action button

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "add-to-cart") addToCart(id);
  if (action === "edit") startEditing(id);
  if (action === "delete") askDeleteProduct(id);
}

// Same idea for the cart: one listener for +, - and Remove buttons.
function handleCartListClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "increase") changeCartQuantity(id, 1);
  if (action === "decrease") changeCartQuantity(id, -1);
  if (action === "remove") handleRemoveFromCart(id);
}

/* ---------- Modal, keyboard and theme handlers ---------- */

// Why: clicking the dark area outside a box should close it.
function handleConfirmBackgroundClick(event) {
  if (event.target === confirmModal) closeConfirm();
}

function handleReceiptBackgroundClick(event) {
  if (event.target === receiptModal) closeReceipt();
}

// Why: the Escape key is the normal way to close a popup.
function handleKeydown(event) {
  if (event.key !== "Escape") return;
  if (!receiptModal.hidden) closeReceipt();
  else if (!confirmModal.hidden) closeConfirm();
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

function handleThemeToggle() {
  const isDark = document.documentElement.dataset.theme === "dark";
  applyTheme(isDark ? "light" : "dark");
  saveAll();
}

/* =====================================================
   5. LOCAL STORAGE
   Saved data can be missing, empty, broken or edited by hand,
   so everything is read in a safe way.
   ===================================================== */

// Why: localStorage can throw an error (for example in private mode),
// so every access is wrapped in try...catch.
function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    return false;
  }
}

/* ----- Checks for loaded data ----- */
// Why: JSON.parse can give us anything. We only trust items with the right shape.

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidProduct(product) {
  return (
    isPlainObject(product) &&
    typeof product.id === "string" && product.id !== "" &&
    typeof product.name === "string" && product.name.trim() !== "" &&
    typeof product.category === "string" &&
    typeof product.price === "number" && isFinite(product.price) && product.price >= 0 &&
    Number.isInteger(product.stock) && product.stock >= 0
  );
}

function isValidCartItem(item) {
  return (
    isPlainObject(item) &&
    typeof item.productId === "string" &&
    Number.isInteger(item.quantity) && item.quantity >= 1
  );
}

function isValidBillItem(item) {
  return (
    isPlainObject(item) &&
    typeof item.productId === "string" &&
    typeof item.name === "string" &&
    typeof item.price === "number" && isFinite(item.price) &&
    Number.isInteger(item.quantity) && item.quantity >= 1 &&
    typeof item.lineTotal === "number" && isFinite(item.lineTotal)
  );
}

function isValidBill(bill) {
  return (
    isPlainObject(bill) &&
    typeof bill.id === "string" && bill.id !== "" &&
    typeof bill.billNumber === "string" &&
    typeof bill.date === "string" && !isNaN(new Date(bill.date).getTime()) &&
    Array.isArray(bill.items) && bill.items.every(isValidBillItem) &&
    typeof bill.subtotal === "number" && isFinite(bill.subtotal) &&
    typeof bill.discount === "number" && isFinite(bill.discount) &&
    typeof bill.gst === "number" && isFinite(bill.gst) &&
    typeof bill.total === "number" && isFinite(bill.total)
  );
}

// Why: returns the good items and tells us if anything was damaged.
// A missing or empty key is normal (first visit), so it is NOT "damaged".
function loadList(key, isValidItem) {
  const raw = readStorage(key);
  if (raw === null || raw.trim() === "") return { items: [], damaged: false };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    return { items: [], damaged: true }; // broken JSON text
  }

  if (!Array.isArray(parsed)) return { items: [], damaged: true }; // wrong type

  // filter() throws away the invalid items and keeps the good ones.
  const items = parsed.filter(isValidItem);
  return { items: items, damaged: items.length !== parsed.length };
}

function loadBillCounter() {
  const raw = readStorage(STORAGE_KEYS.billCounter);
  if (raw === null || raw.trim() === "") return { value: 0, damaged: false };

  const number = Number(raw);
  if (Number.isInteger(number) && number >= 0) return { value: number, damaged: false };
  return { value: 0, damaged: true };
}

function loadCoupon() {
  const raw = readStorage(STORAGE_KEYS.coupon);
  return raw !== null && getCoupon(raw) ? raw : null;
}

// Why: a saved cart can hold products that no longer exist or more pieces
// than the stock. We repair it so the app never starts in a broken state.
function cleanLoadedCart() {
  cart = cart
    .filter((item, index) => cart.findIndex((other) => other.productId === item.productId) === index) // no duplicate lines
    .filter((item) => {
      const product = findProductById(item.productId);
      return product !== undefined && product.stock > 0;
    })
    .map((item) => {
      const product = findProductById(item.productId);
      return { productId: item.productId, quantity: Math.min(item.quantity, product.stock) };
    });
}

// Returns true if any saved data was damaged.
function loadAll() {
  const savedProducts = loadList(STORAGE_KEYS.products, isValidProduct);
  const savedCart = loadList(STORAGE_KEYS.cart, isValidCartItem);
  const savedBills = loadList(STORAGE_KEYS.bills, isValidBill);
  const savedCounter = loadBillCounter();

  products = savedProducts.items;
  cart = savedCart.items;
  bills = savedBills.items;
  // Why: the counter can never be lower than the number of saved bills,
  // so bill numbers keep increasing after a refresh.
  billCounter = Math.max(savedCounter.value, bills.length);
  appliedCoupon = loadCoupon();

  cleanLoadedCart();
  revalidateAppliedCoupon();

  const savedTheme = readStorage(STORAGE_KEYS.theme);
  applyTheme(savedTheme === "dark" ? "dark" : "light");

  return (
    savedProducts.damaged ||
    savedCart.damaged ||
    savedBills.damaged ||
    savedCounter.damaged
  );
}

// Why: we save after EVERY change (commitChanges calls this), so nothing is lost.
function saveAll() {
  const results = [
    writeStorage(STORAGE_KEYS.products, JSON.stringify(products)),
    writeStorage(STORAGE_KEYS.cart, JSON.stringify(cart)),
    writeStorage(STORAGE_KEYS.bills, JSON.stringify(bills)),
    writeStorage(STORAGE_KEYS.billCounter, String(billCounter)),
    writeStorage(STORAGE_KEYS.coupon, appliedCoupon === null ? "" : appliedCoupon),
    writeStorage(STORAGE_KEYS.theme, document.documentElement.dataset.theme),
  ];

  if (!results.every(Boolean) && !saveWarningShown) {
    saveWarningShown = true;
    showToast("Could not save in this browser. Changes may be lost on refresh.", "error");
  }
}

/* =====================================================
   6. INITIALIZATION
   Runs once when the page opens.
   ===================================================== */
function init() {
  const wasDamaged = loadAll();

  productForm.addEventListener("submit", handleFormSubmit);
  cancelEditBtn.addEventListener("click", handleCancelEdit);
  searchInput.addEventListener("input", handleSearchInput);
  categoryFilter.addEventListener("change", handleCategoryFilterChange);
  productList.addEventListener("click", handleProductListClick);
  cartList.addEventListener("click", handleCartListClick);
  billsList.addEventListener("click", handleBillsListClick);
  couponBox.addEventListener("click", handleCouponBoxClick);
  applyCouponBtn.addEventListener("click", applyCoupon);
  couponInput.addEventListener("keydown", handleCouponKeydown);
  generateBillBtn.addEventListener("click", generateBill);
  sampleDataBtn.addEventListener("click", loadSampleData);
  resetDataBtn.addEventListener("click", askResetAll);
  confirmOkBtn.addEventListener("click", handleConfirmOk);
  confirmCancelBtn.addEventListener("click", closeConfirm);
  confirmModal.addEventListener("click", handleConfirmBackgroundClick);
  receiptModal.addEventListener("click", handleReceiptBackgroundClick);
  receiptCloseBtn.addEventListener("click", closeReceipt);
  receiptPrintBtn.addEventListener("click", handlePrintReceipt);
  storageNoticeClose.addEventListener("click", () => { storageNotice.hidden = true; });
  document.addEventListener("keydown", handleKeydown);
  themeToggle.addEventListener("click", handleThemeToggle);

  renderAll();

  // Why: if saved data was broken, tell the user and save the cleaned data.
  if (wasDamaged) {
    showStorageNotice("Some saved data was damaged, so it was cleaned or reset.");
    saveAll();
  }
}

init();