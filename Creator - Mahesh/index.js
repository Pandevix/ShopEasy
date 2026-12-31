let AddProductForm = document.querySelector("#Add-product-form");
let AddProductFormInput = document.querySelector("#Add-product-form-input");
let AddProductFormPrice = document.querySelector("#Add-product-form-price");
let AddProductFormStock = document.querySelector("#Add-product-form-stock");
let AddProductFormCategory = document.querySelector("#Add-product-form-category");
let productDataCard = document.querySelector("#product-data-card");
let searchProduct = document.querySelector("#search-product");
let btnSection1 = document.querySelector("#btn-section-1");
let cartArea = document.querySelector("#cart-area");
let totalSection = document.querySelector("#total-section");
let finalTotal = document.querySelector("#final-total");
let discountForm = document.querySelector("#discount-form");
let billingSoftware = document.querySelector("#billing-software");
let billCard = document.querySelector(".bill-modal");
let shopData = document.querySelector("#shop-data");
let footer = document.querySelector("#footer")


let products = [];
let cartItems = [];
let billData = [];

let editingCard = null;


let discountAmount = 0;
let billNumber = 0;
let lowStockNumber = 0;

AddProductForm.addEventListener("submit", (e) => {
    e.preventDefault();
    let productName = AddProductFormInput.value;
    let productPrice = AddProductFormPrice.value;
    let productStock = AddProductFormStock.value;
    let productCategory = AddProductFormCategory.value;

    const nameError = document.querySelector("#name-error");
    const hasProduct = products.some(
        (name) => name.trim().toLowerCase() === productName.trim().toLowerCase()
    );

    if (hasProduct) {
        nameError.classList.remove("hidden");  // message dikhao
        return;                                // add mat karo
    }
    nameError.classList.add("hidden");
    products.push(productName);

    let data = {
        name: productName,
        price: productPrice,
        stock: productStock,
        category: productCategory
    };
    productData(data);

    AddProductForm.reset()

});


function productData(data) {
    const div = document.createElement("div")
    div.classList = "border border-black rounded-lg p-3 hover:bg-[#F0F3F9] data-card";
    div.innerHTML = `
    <div class="flex flex-col gap-2 lg:grid lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto] lg:gap-4">
        <div class="flex justify-between items-center lg:flex-col lg:items-start lg:gap-1">
            <p class="text-[#6670A3] font-bold text-md">Name</p>
            <p id="product-name">${data.name}</p>
        </div>
        <div class="flex justify-between items-center lg:flex-col lg:items-start lg:gap-1">
            <p class="text-[#6670A3] font-bold text-md">Category</p>
            <p id="product-category">${data.category}</p>
        </div>
        <div class="flex justify-between items-center lg:flex-col lg:items-start lg:gap-1">
            <p class="text-[#6670A3] font-bold text-md">Price</p>
            <p id="product-price">₹${data.price}</p>
        </div>
        <div class="flex justify-between items-center lg:flex-col lg:items-start lg:gap-1">
            <p class="text-[#6670A3] font-bold text-md">Stock</p>
            <p id="product-stock">${data.stock}</p>
        </div>
        <div class="flex justify-between items-center lg:flex-col lg:items-start lg:gap-1">
            <p class="text-[#6670A3] font-bold text-md">Status</p>
            <div>
                <p id = "present-stock-shower" class="border rounded-full text-green-600 bg-green-200 text-sm px-2">In&nbsp;Stock</p>
                <p id ="no-stock-shower" class="hidden border rounded-full text-red-600 bg-red-200 text-sm px-2">No Stock</p>
            </div>
        </div>
        <div  id="btn-section-2" class="flex justify-between items-center lg:flex-col lg:items-start lg:gap-1">
            <p class="text-[#6670A3] font-bold text-md">Actions</p>
            <div class="flex gap-2">
                <button class="border px-2 py-1 rounded-lg bg-[#4A3CC4] font-semibold text-white text-sm hover:-translate-y-0.5 transition-transform duration-150 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0" id = "add-to-cart-btn">Add to Cart</button>
                <button class="border px-2 py-1 rounded-lg bg-[#F0F3F9] font-semibold text-black text-sm hover:-translate-y-0.5 transition-transform duration-150" id = "edit-product-btn">Edit</button>
                <button class="border px-2 py-1 rounded-lg bg-[#B8222E] font-semibold text-white text-sm hover:-translate-y-0.5 transition-transform duration-150" id = "delete-product-btn">Delete</button>
            </div>
        </div>
    </div>`
    productDataCard.append(div);
    if (data.stock === 0) {
        lowStockNumber++;
    }
    shopDataUpdate();
}

function filterProducts() {
    const searchValue = document.querySelector("#search-product_name").value.toLowerCase();
    const categoryValue = document.querySelector("#search-product_Category").value.toLowerCase();
    const cards = document.querySelectorAll(".data-card");

    cards.forEach((card) => {
        const name = card.querySelector("#product-name").textContent.toLowerCase();
        const category = card.querySelector("#product-category").textContent.toLowerCase();

        const isMatch = name.includes(searchValue) && category.includes(categoryValue);
        card.classList.toggle("hidden", !isMatch);
    });
}

function editProduct(e) {
    editingCard = e.target.closest(".data-card");   // jis card ka Edit dabaya
    let productName = editingCard.querySelector("#product-name").textContent;
    let productCategory = editingCard.querySelector("#product-category").textContent;
    let productPrice = editingCard.querySelector("#product-price").textContent.replace("₹", "");
    let productStock = editingCard.querySelector("#product-stock").textContent;
    AddProductFormInput.value = productName;
    AddProductFormCategory.value = productCategory;
    AddProductFormPrice.value = productPrice;
    AddProductFormStock.value = productStock;

    btnSection1.classList = "flex gap-2";
    btnSection1.innerHTML = `
        <button type="button" id = "update-product-data-btn" class="hover:bg-blue-900 flex-1 w-full border border-black py-3 text-white font-bold text-xl shadow-md shadow-black/50 bg-blue-800 rounded-lg">Update Product</button>
        <button type="button" id="cancel-edit-btn" class="border w-1/3 bg-[#F0F3F9] border-black text-black font-bold hover:border-blue-600 p-2 rounded-lg">Cancel</button>`;


}

function deleteProduct(e) {
    const card = e.target.closest(".data-card");
    const oldName = card.querySelector("#product-name").textContent;
    const index = products.indexOf(oldName);
    if (card.dataset.countedLow === "true") {
        lowStockNumber--;
    }
    cartItems = cartItems.filter((item) => {
        return item.name !== oldName;
    });
    products[index] = ""
    card.remove();


    if (card === editingCard) {
        editingCard = null;
        AddProductForm.reset();
        resetButton();
    }

    renderCart()
    shopDataUpdate()
}

function addToCart(e) {
    const card = e.target.closest(".data-card");
    const name = card.querySelector("#product-name").textContent;
    const stock = card.querySelector("#product-stock").textContent;
    const price = Number(card.querySelector("#product-price").textContent.replace("₹", ""));
    if (stock <= 0) return;

    const found = cartItems.find((item) => item.name === name);
    if (found) {
        found.quantity++;
        found.stock--;
    } else {
        cartItems.push({ name: name, price: price, quantity: 1, stock: stock - 1, originalStock: stock });   // naya: item jodo
    }
    renderCart();
}

function renderCart() {
    const totalPieces = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    document.querySelector("#cart-count").textContent = totalPieces + (totalPieces === 1 ? " item" : " items");

    if (cartItems.length === 0) {
        cartArea.className = "flex flex-col gap-2 items-center justify-center h-36 border-dashed border-2 border-black";
        cartArea.innerHTML = `
        <p class="text-6xl text-center">&#128722;</p>
        <p class="text-black font-semibold">Your Cart is empty. Add a product to start billing.</p>`;
        totalAmount(0);             // ye line add karo
        return;
    }

    cartArea.className = "flex flex-col";
    cartArea.innerHTML = cartItems.map((item) =>
        `
    <div class="py-3 border-b border-slate-300 md:flex md:items-center md:gap-6">
        <div class="md:flex-1">
            <p class="text-black font-bold text-lg">${item.name}</p>
            <p id = "item-price" class="text-slate-500 text-sm">₹${item.price} each</p>
        </div>
        <div class="flex items-center justify-between mt-2 md:mt-0 md:contents">
            <div class="flex items-center gap-3">
                <button type="button" data-name="${item.name}"
                    class="minus-item border border-slate-300 bg-[#F0F3F9] text-black font-bold px-3 py-1 rounded-lg hover:bg-blue-100 hover:border-blue-600 hover:-translate-y-0.5 active:translate-y-0 active:bg-blue-200 transition-all duration-200 cursor-pointer">−</button>
                <span class="font-bold text-black w-6 text-center">${item.quantity}</span>
                <button type="button" data-name="${item.name}"
                    class="plus-item border border-slate-300 bg-[#F0F3F9] text-black font-bold px-3 py-1 rounded-lg hover:bg-blue-100 hover:border-blue-600 hover:-translate-y-0.5 active:translate-y-0 active:bg-blue-200 transition-all duration-200 cursor-pointer">+</button>
            </div>
            <div class="flex items-center gap-3">
                <p class="text-black font-bold text-lg md:w-24 md:text-right">₹${item.price * item.quantity}</p>
                <button type="button" data-name="${item.name}"
                    class="remove-item bg-[#B8222E] text-white font-semibold text-sm px-3 py-2 rounded-lg hover:bg-red-800 hover:-translate-y-0.5 hover:shadow-md hover:shadow-black/40 active:translate-y-0 active:bg-red-900 transition-all duration-200 cursor-pointer">Remove</button>
            </div>
        </div>
    </div>`).join("");

    const itemPrice = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    totalAmount(itemPrice);

    updateStockOnScreen();
}

function totalAmount(itemPrice) {
    itemPrice = Math.round(itemPrice * 100) / 100;
    const discount = Math.round(discountAmount * itemPrice) / 100;
    const discountedPrice = Math.round((itemPrice - discount) * 100) / 100;
    const gstAmount = Math.round(0.18 * discountedPrice * 100) / 100;
    const finalPrice = Math.round((discountedPrice + gstAmount) * 100) / 100;
    totalSection.classList = "flex rounded-lg justify-between p-3 hover:bg-[#F0F3F9]";
    totalSection.innerHTML = `
     <div class="flex flex-col gap-2">
                    <p class=" font-bold text-md">Subtotal</p>
                    <p class=" font-bold text-md">Discount</p>
                    <p class=" font-bold text-md">Amount after discount</p>
                    <p class=" font-bold text-md">GST (18%)</p>
                </div>
                <div class="flex flex-col items-end gap-2">
                    <p>₹${itemPrice}</p>
                    <p id="discount-amount">₹${discount}</p>
                    <p >₹${discountedPrice}</p>
                    <p>₹${gstAmount}</p>
                </div>
`

    finalTotal.classList = "flex justify-between border-t-2 border-black";
    finalTotal.innerHTML = `
                    <p class="text-2xl text-black font-bold">Final Total</p>
                <p class="text-2xl text-black font-bold">₹${finalPrice}</p>`

}

function updateStockOnScreen() {
    const cards = document.querySelectorAll(".data-card");

    cards.forEach((card) => {
        const name = card.querySelector("#product-name").textContent;
        const item = cartItems.find((i) => i.name === name);

        if (item) {
            card.querySelector("#product-stock").textContent = item.stock;
        }
        updateBadge(card);
    });
}

function updateBadge(card) {
    const stock = Number(card.querySelector("#product-stock").textContent);
    const presentBadge = card.querySelector("#present-stock-shower");
    const noStockBadge = card.querySelector("#no-stock-shower");
    const addToCart = card.querySelector("#add-to-cart-btn");

    if (stock === 0) {
        presentBadge.classList.add("hidden");
        noStockBadge.classList.remove("hidden");

        if (card.dataset.countedLow !== "true") {
            card.dataset.countedLow = "true";
            lowStockNumber++;
            shopDataUpdate();
        }
    } else {
        presentBadge.classList.remove("hidden");
        noStockBadge.classList.add("hidden");

        if (card.dataset.countedLow === "true") {
            card.dataset.countedLow = "false";
            lowStockNumber = Math.max(0, lowStockNumber - 1);
            shopDataUpdate();
        }
    }

    if (!addToCart) {
        return;
    }

    if (stock === 0) {
        addToCart.disabled = true;
    } else {
        addToCart.disabled = false;
    }
}

function resetButton() {
    btnSection1.classList = "";
    btnSection1.innerHTML = `
         <button class="hover:bg-blue-900 w-full border border-black py-3 text-white font-bold text-xl shadow-md  shadow-black/50 bg-blue-800 rounded-lg">Add
                                Product</button>`
}

function restoreStock(item) {
    const cards = document.querySelectorAll(".data-card");
    cards.forEach((card) => {
        const name = card.querySelector("#product-name").textContent;
        if (name === item.name) {
            card.querySelector("#product-stock").textContent = item.originalStock;
            if (item.originalStock !== 0) {
                updateBadge(card)
            }
        }
    });
}

function renderBestSeller() {
    let top = null;
    cartItems.forEach((item) => {
        if (top === null || item.quantity > top.quantity) {
            top = item;
        }
    });

    if (top === null) return;   // cart khali

    const bestSeller = document.querySelector("#best-seller");
    bestSeller.textContent = `${top.name} (${top.quantity})`;
}

function toggleTheme() {
    const isDark = document.documentElement.classList.toggle("dark");
    themeBtn.innerHTML = isDark ? "&#9728;&#65039; Light" : "&#127769; Theme";
}

productDataCard.addEventListener("input", filterProducts);

productDataCard.addEventListener("click", (e) => {
    const card = e.target.closest(".data-card");
    const editProductBtn = e?.target?.closest("#edit-product-btn")
    const deleteProductBtn = e?.target?.closest("#delete-product-btn")
    const addToCartBtn = e?.target?.closest("#add-to-cart-btn");
    if (!editProductBtn && !deleteProductBtn && !addToCartBtn) return;

    if (editProductBtn) {
        editProduct(e)
    }
    if (deleteProductBtn) {
        deleteProduct(e)
    }
    if (addToCartBtn) {
        addToCart(e);
    }
});

btnSection1.addEventListener("click", (e) => {
    const updateProductBtn = e.target.closest("#update-product-data-btn");
    const cancelProductBtn = e.target.closest("#cancel-edit-btn");

    if (!updateProductBtn && !cancelProductBtn) return;
    if (updateProductBtn) {
        if (!AddProductForm.reportValidity()) return;
        const oldName = editingCard.querySelector("#product-name").textContent;
        const index = products.indexOf(oldName);
        const newName = AddProductFormInput.value;
        const newStock = Number(AddProductFormStock.value);
        products[index] = newName;

        // Step 1: cart ka data
        const cartItem = cartItems.find((i) => i.name === oldName);
        if (cartItem) {
            cartItem.name = newName;
            cartItem.price = Number(AddProductFormPrice.value);
            cartItem.stock = newStock - cartItem.quantity;
            cartItem.originalStock = newStock;
        }

        // Step 2: card
        editingCard.querySelector("#product-name").textContent = newName;
        editingCard.querySelector("#product-category").textContent = AddProductFormCategory.value;
        editingCard.querySelector("#product-price").textContent = "₹" + AddProductFormPrice.value;
        editingCard.querySelector("#product-stock").textContent = newStock;

        // Step 3: screen sync
        renderCart();
        updateStockOnScreen();
    }

    AddProductForm.reset();
    editingCard = null;
    resetButton();
});

cartArea.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-name]");
    if (!btn) return;

    const name = btn.dataset.name;
    const item = cartItems.find((i) => i.name === name);

    if (btn.classList.contains("plus-item")) {
        if (item.stock > 0) {        // stock bacha ho tabhi
            item.quantity++;
            item.stock--;
        }
    }
    if (btn.classList.contains("minus-item")) {
        item.quantity--;
        item.stock++;
        if (item.quantity < 1) {
            item.stock = item.originalStock;
            restoreStock(item);
            cartItems = cartItems.filter((i) => i.name !== name);
        }
    }
    if (btn.classList.contains("remove-item")) {
        restoreStock(item);
        cartItems = cartItems.filter((i) => i.name !== name);
    }
    renderCart();
});


discountForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const couponInput = discountForm.querySelector("#coupon");
    if (!couponInput) return;

    const code = couponInput.value.trim().toUpperCase();

    if (code === "SAVE10") {
        discountAmount = 10;
    } else {
        discountAmount = 0;
    };

    renderCart();
});

billingSoftware.addEventListener("click", (e) => {
    if (cartItems.length === 0) return;
    const generateBtn = e.target.closest("#generate-bill-btn");
    const closeBillBtn = e?.target?.closest("#close-bill-btn");
    if (!generateBtn && !closeBillBtn) return;
    if (generateBtn) {
        generateBill(e)
    }
    if (closeBillBtn) {
        closeBill(e)
    }


});

function renderBill() {
    const total = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const itemPrice = Math.round(total * 100) / 100;
    const discount = Math.round(discountAmount * itemPrice) / 100;
    const discountedPrice = Math.round((itemPrice - discount) * 100) / 100;
    const gstAmount = Math.round(0.18 * discountedPrice * 100) / 100;
    const finalPrice = Math.round((discountedPrice + gstAmount) * 100) / 100;

    const now = new Date();
    const datePart = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
    const timePart = now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    }).toLowerCase();

    const billRowsHtml = cartItems.map((item) => `
        <span>${item.name}</span>
        <span class="text-right">${item.quantity}</span>
        <span class="text-right">₹${item.price}</span>
        <span class="text-right">₹${item.price * item.quantity}</span>
    `).join("");

    let modal = billingSoftware.querySelector(".bill-modal");
    if (!modal) {
        modal = document.createElement("div");
        billingSoftware.append(modal);
    }

    modal.className = "bill-backdrop bill-modal";
    modal.innerHTML = `
        <div class="bill-box font-mono">
            <h2 class="text-center font-bold text-lg text-slate-900">ShopEasy</h2>
            <p class="text-center text-xs text-slate-500 mb-4">Cash Memo</p>
            <div class="flex justify-between text-xs text-slate-600 border-t border-b border-dashed border-slate-300 py-2 mb-3">
                <span>BILLno.-${billNumber}</span>
                <span>${datePart}, ${timePart}</span>
            </div>

            <div class="grid grid-cols-[2fr_0.7fr_1fr_1fr] text-xs font-semibold text-slate-700 pb-1">
                <span>Item</span>
                <span class="text-right">Qty</span>
                <span class="text-right">Price</span>
                <span class="text-right">Total</span>
            </div>
            <div id="bill-detail" class="grid grid-cols-[2fr_0.7fr_1fr_1fr] text-xs text-slate-800 border-b border-dashed border-slate-300 pb-3 mb-3">
                ${billRowsHtml}
            </div>

            <div class="space-y-1 text-xs text-slate-700 border-b border-dashed border-slate-300 pb-3 mb-3">
                <div class="flex justify-between"><span>Subtotal</span><span>₹${itemPrice}</span></div>
                <div class="flex justify-between"><span>Discount</span><span>₹${discount}</span></div>
                <div class="flex justify-between"><span>After discount</span><span>₹${discountedPrice}</span></div>
                <div class="flex justify-between"><span>GST (18%)</span><span>₹${gstAmount}</span></div>
            </div>

            <div class="flex justify-between font-bold text-sm text-slate-900 mb-4">
                <span>Total</span>
                <span>₹${finalPrice}</span>
            </div>

            <p class="text-center text-xs text-slate-600 mb-4">Thank you! Visit again.</p>

            <div class="flex justify-end gap-2">
                <button type="button" class="bill-close px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold" id="close-bill-btn">Close</button>
                <button type="button" class="bill-print px-3 py-1.5 rounded-lg bg-[#4A3CC4] text-white text-xs font-semibold" id="print-bill-btn">Print</button>
            </div>
        </div>
    `;

    const billCardHtml = modal.querySelector(".bill-box").outerHTML;
    billData.push({ Total: finalPrice, Card: billCardHtml });
    shopDataUpdate();
    storeBills();
}

function storeBills() {
    if (!footer) return;
    footer.innerHTML = billData
        .map((bill) => `<div class="mb-4">${bill.Card}</div>`)
        .join("");
}

function shopDataUpdate() {
    const data = cartItems.filter((item) => {
        item.originalStock === 0;
    })
    const totalRevenue = billData.reduce((sum, bill) => sum + Number(bill.Total || 0), 0).toFixed(2);
    const totalBills = billData.length;
    const totalProducts = document.querySelectorAll(".data-card").length;

    shopData.innerHTML = `
        <div class="border flex-1 max-w-full border-slate-500 py-4 pl-4 pr-10 flex flex-col min-w-40 hover:-translate-y-1 transition-all duration-300 justify-between items-start rounded-2xl bg-white shadow-md shadow-black/40">
            <p class="text-slate-600 font-bold">Total Revenue</p>
            <p class="font-bold text-black text-2xl">₹${totalRevenue}</p>
        </div>
        <div class="border flex-1 max-w-full border-slate-500 py-4 pl-4 pr-10 flex flex-col min-w-40 hover:-translate-y-1 transition-all duration-300 justify-between items-start rounded-2xl bg-white shadow-md shadow-black/40">
            <p class="text-slate-600 font-bold">Bills</p>
            <p class="font-bold text-black text-2xl">${totalBills}</p>
        </div>
        <div class="border flex-1 max-w-full border-slate-500 py-4 pl-4 pr-10 flex flex-col min-w-40 hover:-translate-y-1 transition-all duration-300 justify-between items-start rounded-2xl bg-white shadow-md shadow-black/40">
            <p class="text-slate-600 font-bold">Best Seller</p>
            <p id= "best-seller" class="font-bold text-black text-xl">-</p>
        </div>
        <div class="border flex-1 max-w-full border-slate-500 py-4 pl-4 pr-10 flex flex-col min-w-40 hover:-translate-y-1 transition-all duration-300 justify-between items-start rounded-2xl bg-white shadow-md shadow-black/40">
            <p class="text-slate-600 font-bold">Products</p>
            <p class="font-bold text-black text-2xl">${totalProducts}</p>
        </div>
        <div class="border flex-1 max-w-full border-slate-500 py-4 pl-4 pr-10 flex flex-col min-w-40 hover:-translate-y-1 transition-all duration-300 justify-between items-start rounded-2xl bg-white shadow-md shadow-black/40">
            <p class="text-slate-600 font-bold">Low Stock</p>
            <p class="font-bold text-black text-2xl">${lowStockNumber}</p>
        </div>
    `;

    renderBestSeller()
}

function generateBill(e) {
    billNumber++;
    renderBill();
    renderBestSeller()
}

function closeBill(e) {
    const billModal = e?.target?.closest(".bill-modal");
    billModal.className = "bill-modal"
    billModal.innerHTML = ""
    cartItems = [];
    renderCart();
    location.href = "#footer"
}

const themeBtn = document.querySelector("#theme-btn");
themeBtn.addEventListener("click", toggleTheme);

renderCart();
shopDataUpdate();

