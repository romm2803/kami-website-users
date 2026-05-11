import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "./firebase-config.js";

const auth = getAuth(app);
const cartContainer = document.getElementById("cart-items");
const emptyCartMessage = document.getElementById("empty-cart-message");
const checkoutBtn = document.getElementById("checkout-btn");
const summaryContainer = document.getElementById("summary-items");
const totalPriceElement = document.getElementById("total-price");

let cart = [];
let totalPrice = 0;

// Function to update cart badge
function updateCartBadge(userId) {
    if (!userId) return;

    const cartBadge = document.getElementById("cart-badge");
    if (!cartBadge) return;

    const userRef = doc(db, "Users", userId);

    // Listen for real-time cart updates
    onSnapshot(userRef, (docSnap) => {
        if (docSnap.exists()) {
            const cart = docSnap.data().cart || [];
            const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);

            cartBadge.textContent = totalItems;
            cartBadge.style.visibility = totalItems > 0 ? "visible" : "hidden";
        } else {
            cartBadge.style.visibility = "hidden";
        }
    }, (error) => {
        console.error("Error fetching cart:", error);
    });
}

// Check authentication state and update cart badge accordingly
auth.onAuthStateChanged((user) => {
    if (user) {
        updateCartBadge(user.uid);
    } else {
        const cartBadge = document.getElementById("cart-badge");
        if (cartBadge) cartBadge.style.visibility = "hidden";
    }
});

// Fetch user cart from Firestore
async function fetchCart(userId) {
    try {
        console.log("Fetching cart for user:", userId);
        const userRef = doc(db, "Users", userId);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            console.log("User document not found.");
            showEmptyCartMessage();
            return;
        }

        const cart = userSnap.data().cart || [];
        if (cart.length === 0) {
            console.log("Cart is empty.");
            showEmptyCartMessage();
            return;
        }

        emptyCartMessage.style.display = "none";
        cartContainer.innerHTML = "";
        summaryContainer.innerHTML = "";
        totalPrice = 0;

        for (const cartItem of cart) {
            console.log(`Fetching product: ${cartItem.id}`);
            const productDetails = await getProductDetails(cartItem.id);

            if (productDetails) {
                displayCartItem(userId, cartItem, productDetails);
            } else {
                console.log(`No details found for product ID: ${cartItem.id}`);
            }
        }

        attachCheckboxListeners(); // Attach event listeners after rendering items

    } catch (error) {
        console.error("Error fetching cart:", error);
    }
}

// Fetch product details from Firestore
async function getProductDetails(productId) {
    try {
        console.log(`Fetching product: ${productId}`);
        const productRef = doc(db, "Products", productId);
        const productSnap = await getDoc(productRef);

        if (productSnap.exists()) {
            const productData = productSnap.data();
            console.log("✅ Product found:", productData);

            // Include catValue in the returned data
            return {
                ...productData,
                catValue: productData.catValue || ""  // Include catValue
            };
        } else {
            console.log(`❌ Product with ID ${productId} not found.`);
            return null;
        }
    } catch (error) {
        console.error("❌ Error fetching product details:", error);
        return null;
    }
}

// Display each cart item with quantity controls
function displayCartItem(userId, cartItem, productData) {
    const stockLimit = productData.stock || 1;
    const productCard = document.createElement("div");
    productCard.classList.add("cart-item");

    let productImage = "prodsample.jpg";
    if (productData.imageBase64) {
        productImage = productData.imageBase64.startsWith("data:image")
            ? productData.imageBase64.trim()
            : `data:image/png;base64,${productData.imageBase64.trim()}`;
    }

    const itemPrice = parseFloat(productData.prodPrice) || 0;
    const totalItemPrice = itemPrice * (cartItem.qty || 1);

    productCard.innerHTML = `
        <input type="checkbox" class="select-checkbox" 
            data-id="${cartItem.id}" 
            data-price="${totalItemPrice}" 
            data-cat="${productData.catValue}">   <!-- Add catValue -->
        
        <img src="${productImage}" alt="${productData.prodName || "No Name"}" 
            data-id="${cartItem.id}" onerror="this.src='prodsample.jpg';">
        
        <div class="cart-item-details">
            <h3>${productData.prodName || "No Name"}</h3>
            <p>₱${totalItemPrice.toFixed(2)} | ¥${productData.priceYen || 0}</p>
            <div class="quantity-controls">
                <button class="minus-btn" data-id="${cartItem.id}">-</button>
                <input type="number" class="quantity-input" data-id="${cartItem.id}" 
                    value="${cartItem.qty || 1}" min="1" max="${stockLimit}">
                <button class="plus-btn" data-id="${cartItem.id}">+</button>
                <button class="remove-btn" data-id="${cartItem.id}">Remove</button>
            </div>
        </div>
    `;

    cartContainer.appendChild(productCard);
}

// Show empty cart message
function showEmptyCartMessage() {
    emptyCartMessage.style.display = "block";
    cartContainer.innerHTML = "";
}

// Update order summary and total
function updateOrderSummary() {
    summaryContainer.innerHTML = "";
    totalPrice = 0;

    document.querySelectorAll(".select-checkbox:checked").forEach(checkbox => {
        const cartItem = checkbox.closest(".cart-item");
        const productName = cartItem.querySelector("h3").textContent;
        const quantity = parseInt(cartItem.querySelector(".quantity-input").value, 10);
        const itemPrice = parseFloat(cartItem.querySelector(".select-checkbox").dataset.price) || 0;
        const totalItemPrice = itemPrice * quantity;

        const summaryItem = document.createElement("p");
        summaryItem.textContent = `${productName} - ₱${totalItemPrice.toFixed(2)}`;
        summaryContainer.appendChild(summaryItem);

        totalPrice += totalItemPrice;
    });

    totalPriceElement.textContent = totalPrice.toFixed(2);
}

// Enable or disable checkout button
function updateCheckoutButton() {
    const checkboxes = document.querySelectorAll(".select-checkbox");
    const isChecked = Array.from(checkboxes).some(checkbox => checkbox.checked);

    if (isChecked) {
        checkoutBtn.classList.add("active");
        checkoutBtn.removeAttribute("disabled");
    } else {
        checkoutBtn.classList.remove("active");
        checkoutBtn.setAttribute("disabled", "true");
    }
}

// Attach event listeners to checkboxes
function attachCheckboxListeners() {
    document.querySelectorAll(".select-checkbox").forEach(checkbox => {
        checkbox.addEventListener("change", () => {
            updateOrderSummary();
            updateCheckoutButton();
        });
    });
}

// Attach event listeners for quantity buttons using event delegation
cartContainer.addEventListener("click", async (event) => {
    const button = event.target;
    const user = auth.currentUser;

    if (!user) return;

    if (button.classList.contains("plus-btn") || button.classList.contains("minus-btn")) {
        const productId = button.getAttribute("data-id");
        const input = document.querySelector(`.quantity-input[data-id="${productId}"]`);

        if (!input) return;

        let newQuantity = parseInt(input.value, 10);
        const stockLimit = parseInt(input.max, 10);

        if (button.classList.contains("plus-btn")) {
            if (newQuantity < stockLimit) newQuantity++;
        } else if (button.classList.contains("minus-btn")) {
            if (newQuantity > 1) newQuantity--;
        }

        input.value = newQuantity; // Update input field immediately
        await updateCartQuantity(user.uid, productId, newQuantity);
    }

    if (button.classList.contains("remove-btn")) {
        const productId = button.getAttribute("data-id");
        await removeFromCart(user.uid, productId);
    }
});

async function removeFromCart(userId, productId) {
    try {
        const userRef = doc(db, "Users", userId);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) return;

        let cart = userSnap.data().cart || [];
        cart = cart.filter(item => item.id !== productId);

        await updateDoc(userRef, { cart });
        console.log(`✅ Removed product ${productId} from cart`);

        fetchCart(userId); // Refresh the cart
    } catch (error) {
        console.error("❌ Error removing product from cart:", error);
    }
}

// Handle direct input changes
cartContainer.addEventListener("input", async (event) => {
    if (!event.target.classList.contains("quantity-input")) return;

    const input = event.target;
    const productId = input.getAttribute("data-id");
    const user = auth.currentUser;

    if (!user) return;

    let newQuantity = parseInt(input.value, 10);
    const stockLimit = parseInt(input.max, 10);

    if (isNaN(newQuantity) || newQuantity < 1) newQuantity = 1;
    if (newQuantity > stockLimit) newQuantity = stockLimit;

    input.value = newQuantity;
    await updateCartQuantity(user.uid, productId, newQuantity);
});

// Function to update quantity in Firebase and UI
async function updateCartQuantity(userId, productId, newQuantity) {
    try {
        const userRef = doc(db, "Users", userId);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) return;

        let cart = userSnap.data().cart || [];
        cart = cart.map(item => (item.id === productId ? { ...item, qty: newQuantity } : item));

        await updateDoc(userRef, { cart });
        console.log(`✅ Updated quantity for product ${productId}: ${newQuantity}`);

        // Force UI to update
        setTimeout(() => {
            const inputField = document.querySelector(`.quantity-input[data-id="${productId}"]`);
            if (inputField) {
                inputField.value = newQuantity;
            }
        }, 200); // Small delay to ensure update

    } catch (error) {
        console.error("❌ Error updating cart quantity:", error);
    }
}

// Redirect to checkout page on button click
document.addEventListener("DOMContentLoaded", () => {
    const checkoutBtn = document.getElementById("checkout-btn");

    if (checkoutBtn) {
        checkoutBtn.addEventListener("click", () => {
            const selectedItems = [];
            document.querySelectorAll(".select-checkbox:checked").forEach(checkbox => {
                const cartItem = checkbox.closest(".cart-item");
                const productId = cartItem.querySelector("img").dataset.id;
                const quantityInput = cartItem.querySelector(".quantity-input");
                const qty = parseInt(quantityInput.value, 10);
                const catValue = checkbox.dataset.cat || "";

                if (productId) {
                    selectedItems.push({ id: productId, qty, catValue });
                }
            });

            if (selectedItems.length === 0) {
                alert("Please select at least one product to checkout.");
                return;
            }

            localStorage.setItem("checkedOutItems", JSON.stringify(selectedItems));
            window.location.href = "checkout.html";
        });
    } else {
        console.error("❌ checkout-btn not found. Make sure it exists in the HTML.");
    }
});

// Check authentication
onAuthStateChanged(auth, (user) => {
    if (user) {
        fetchCart(user.uid);
    } else {
        showEmptyCartMessage();
    }
});
