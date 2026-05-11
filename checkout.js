import { app, db } from "./firebase-config.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { 
    addDoc,
    setDoc, 
    collection, 
    getDocs, 
    doc, 
    getDoc, 
    updateDoc, 
    deleteDoc,
    arrayRemove, 
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const auth = getAuth(app);
const addressDropdown = document.getElementById("addressDropdown");

document.getElementById("kamiLogo")?.addEventListener("click", () => {
    window.location.href = "index.html";
});

document.getElementById("addAddressBtn")?.addEventListener("click", () => {
    window.location.href = "account.html";
});

document.addEventListener("DOMContentLoaded", async () => {
    onAuthStateChanged(auth, async (user) => {
        if (!user) return;
        await loadAddresses(user.uid);
        await loadCheckoutProducts();
        await loadAvailableVouchers();
        updateOrderSummary();
        updatePlaceOrderState();
    });
});

document.getElementById("voucher-code")?.addEventListener("focus", loadAvailableVouchers);
document.getElementById("applyVoucher")?.addEventListener("click", applyVoucher);
document.getElementById("placeOrderBtn")?.addEventListener("click", placeOrder);

async function loadAddresses(userId) {
    addressDropdown.innerHTML = '<option value="">Choose an Address</option>';
    const userRef = doc(db, "Users", userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
        const userData = userSnap.data();
        if (userData.address && Array.isArray(userData.address)) {  // Ensure it's an array
            userData.address.forEach((address, index) => {
                const option = document.createElement("option");
                option.value = address;
                option.textContent = `Address ${index + 1}: ${address}`;
                addressDropdown.appendChild(option);
            });
        }
    }
}

function updatePlaceOrderState() {
    const addressDropdown = document.getElementById("addressDropdown");
    const placeOrderBtn = document.getElementById("placeOrderBtn");
    const paymentSelected = document.querySelector('input[name="payment"]:checked');

    // Debugging logs
    console.log("Selected Address:", addressDropdown?.value);
    console.log("Payment Selected:", paymentSelected ? paymentSelected.value : "None");

    // Ensure an address and a payment method are selected
    const isAddressSelected = addressDropdown && addressDropdown.value.trim() !== "";
    const isPaymentSelected = paymentSelected !== null;

    // Enable or disable the Place Order button
    placeOrderBtn.disabled = !(isAddressSelected && isPaymentSelected);

    console.log("Place Order Button Disabled:", placeOrderBtn.disabled);
}

// Ensure event listeners are correctly attached
document.addEventListener("DOMContentLoaded", () => {
    const addressDropdown = document.getElementById("addressDropdown");
    const paymentOption = document.querySelector('input[name="payment"]');

    // Listen for address selection
    if (addressDropdown) {
        addressDropdown.addEventListener("change", updatePlaceOrderState);
    }

    // Listen for payment selection
    if (paymentOption) {
        paymentOption.addEventListener("change", updatePlaceOrderState);
    }

    // Run once on page load
    updatePlaceOrderState();
});

// Load Available Vouchers
async function loadAvailableVouchers() {
    const voucherDropdown = document.getElementById("voucherCode");
    if (!voucherDropdown) return;

    voucherDropdown.innerHTML = '<option value="">Select a Voucher</option>';
    const user = auth.currentUser;
    if (!user) return;

    const vouchersRef = collection(db, "Vouchers");
    const querySnapshot = await getDocs(vouchersRef);
    let totalCheckedOutItems = 0;

    const cartItems = JSON.parse(localStorage.getItem("checkedOutItems")) || [];
    cartItems.forEach((item) => totalCheckedOutItems += Number(item.qty) || 0);

    querySnapshot.forEach((doc) => {
        const voucher = doc.data();
        if (voucher.condition === "minItems" && totalCheckedOutItems >= voucher.conditionValue && voucher.availability !== "expired") {
            const option = document.createElement("option");
            option.value = doc.id;
            option.textContent = `Get ${voucher.displayValue}% Off`;
            voucherDropdown.appendChild(option);
        }
    });
}

// Apply Voucher Discount
async function applyVoucher() {
    const voucherDropdown = document.getElementById("voucherCode");
    const selectedVoucherId = voucherDropdown.value;
    

    const voucherRef = doc(db, "Vouchers", selectedVoucherId);
    const voucherSnap = await getDoc(voucherRef);

    if (voucherSnap.exists()) {
        const voucherData = voucherSnap.data();
        const subtotalElement = document.getElementById("subtotal-price");
        const totalElement = document.getElementById("total-price");
        const discountAppliedDiv = document.getElementById("discountApplied");

        let subtotal = parseFloat(subtotalElement.textContent);
        let discountAmount = 0;

        if (voucherData.rewardType === "discount") {
            discountAmount = subtotal * voucherData.rewardValue; // Correct formula
        } else if (voucherData.rewardType === "fixed") {
            discountAmount = voucherData.rewardValue;
        }

        discountAmount = Math.min(discountAmount, subtotal); // Ensure discount never exceeds subtotal
        const newTotal = subtotal - discountAmount;

        // Update UI
        document.getElementById("voucherDiscount").style.display = "block";
        document.getElementById("voucher-discount").textContent = discountAmount.toFixed(2);
        totalElement.textContent = newTotal.toFixed(2);

        // Show discount applied message
        discountAppliedDiv.innerHTML = `<p style="color: #00ff00;"><strong>Discount Applied: -₱${discountAmount.toFixed(2)}</strong></p>`;
    } else {
        alert("⚠️ Selected voucher is invalid.");
    }
}

async function loadCheckoutProducts() {
    const checkoutProducts = document.getElementById("checkoutProducts");
    if (!checkoutProducts) return;
    checkoutProducts.innerHTML = "";

    const cartItems = JSON.parse(localStorage.getItem("checkedOutItems")) || [];
    for (const item of cartItems) {
        const productRef = doc(db, "Products", item.id);
        const productSnap = await getDoc(productRef);

        if (productSnap.exists()) {
            const productData = productSnap.data();
            const productDiv = document.createElement("div");
            productDiv.classList.add("product-item");
            productDiv.innerHTML = `<p>${productData.prodName} - ₱${productData.prodPrice} x ${item.qty}</p>`;
            checkoutProducts.appendChild(productDiv);
        }
    }
}

// Buy button


async function updateOrderSummary() {
    const orderSummary = document.getElementById("orderSummary");
    const subtotalElement = document.getElementById("subtotal");
    if (!orderSummary || !subtotalElement) return;

    orderSummary.innerHTML = "";
    let subtotal = 0;
    let totalItems = 0;

    const cartItems = JSON.parse(localStorage.getItem("checkedOutItems")) || [];
    for (const cartItem of cartItems) {
        const productRef = doc(db, "Products", cartItem.id);
        const productSnap = await getDoc(productRef);
        if (productSnap.exists()) {
            const { prodName, prodPrice } = productSnap.data();
            subtotal += parseFloat(prodPrice) * cartItem.qty;
            totalItems += cartItem.qty;

            const itemElement = document.createElement("p");
            itemElement.textContent = `${prodName} - ₱${prodPrice} x ${cartItem.qty}`;
            orderSummary.appendChild(itemElement);
        }
    }

    document.getElementById("subtotal-price").textContent = subtotal.toFixed(2);
    document.getElementById("total-price").textContent = subtotal.toFixed(2);
    subtotalElement.innerHTML = `<strong>Subtotal (${totalItems} Items): ₱<span id="subtotal-price">${subtotal.toFixed(2)}</span></strong>`;
}

const generateOrderID = (selectedProducts) => {
    if (!selectedProducts || selectedProducts.length === 0) return Date.now().toString();

    const uniqueCategories = [...new Set(selectedProducts
        .filter(item => item.catValue)  // Ensure catValue exists
        .map(item => {
            const words = item.catValue.trim().split(" ");
            return words.map(word => word[0]).join("").toUpperCase();  // Create abbreviation
        })
    )];

    return uniqueCategories.length > 0 
        ? uniqueCategories.join("") + Date.now() 
        : Date.now().toString();
};

document.addEventListener("DOMContentLoaded", () => {
    const placeOrderBtn = document.getElementById("placeOrderBtn");
    if (placeOrderBtn) {
        placeOrderBtn.addEventListener("click", placeOrder);
    }
});

async function placeOrder() {
    const auth = getAuth();
    const user = auth.currentUser;

    if (!user) {
        alert("Please log in to place an order.");
        return;
    }

    const userID = user.uid;

    let checkedItems = JSON.parse(localStorage.getItem("checkedOutItems")) || [];
    
    if (checkedItems.length === 0) {
        alert("No items selected for checkout.");
        return;
    }

    const orderID = generateOrderID(checkedItems);
    const orderRef = doc(db, "toProcess", orderID);
    const userRef = doc(db, "Users", userID);
    const userDoc = await getDoc(userRef);

    if (!userDoc.exists()) {
        console.error("❌ User document not found.");
        return;
    }

    const userData = userDoc.data();
    let cartItems = userData.cart || [];

    const deliveryAddress = document.getElementById("addressDropdown").value;
    let totalPrice = 0;
    let totalSelectedQuantity = 0;
    let items = [];

    for (let item of checkedItems) {
        const productRef = doc(db, "Products", item.id);
        const productDoc = await getDoc(productRef);

        if (!productDoc.exists()) {
            console.warn(`⚠️ Missing product data: ${item.id}`);
            continue;
        }

        const productData = productDoc.data();
        totalPrice += parseFloat(productData.prodPrice) * item.qty;
        totalSelectedQuantity += item.qty;

        items.push({
            id: item.id,
            prodName: productData.prodName,
            prodDesc: productData.prodDesc,
            prodPrice: productData.prodPrice,
            priceYen: productData.priceYen,
            catValue: productData.catValue,
            typeValue: productData.typeValue,
            isLimited: productData.isLimited,
            qty: item.qty
        });
    }

    if (items.length === 0) {
        alert("No valid items in the cart.");
        return;
    }

    // Ensure the message field exists
    const messageInput = document.getElementById("messageForSeller");
    const message = messageInput ? messageInput.value.trim() : "";

    const orderData = {
        orderID: orderID,
        orderedBy: userID,
        deliveryAddress: deliveryAddress,
        items: items, // Message removed from items array
        totalPrice: totalPrice,
        totalSelectedQuantity: totalSelectedQuantity,
        status: "Processing",
        createdAt: serverTimestamp(),
        gcashRefNumber: "",
        message: message // Now named "message" instead of "messageForSeller"
    };

    await setDoc(orderRef, orderData);
    await processOrder(userID, checkedItems);
    showPaymentPopup(orderID);
}

function showPaymentPopup(orderID) {
    // Remove any existing popup before adding a new one
    const existingPopup = document.getElementById("paymentPopup");
    if (existingPopup) existingPopup.remove();

    const popupHtml = `
        <div id="paymentPopup" class="popup-overlay" style="background: rgba(0, 0, 0, 0.7); position: fixed; top: 0; left: 0; width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; z-index: 9999;">
            <div class="popup-content" style="background: #15202b; color: #fff; padding: 30px; border-radius: 10px; box-shadow: 0 0 15px rgba(0, 0, 0, 0.5); width: 400px; text-align: center;">
                <h2 style="margin-bottom: 20px;">Scan QR Code to Pay</h2>
                <img src="qrcodekami.png" alt="QR Code" class="qr-code" style="width: 100%; max-width: 300px; height: auto; margin-bottom: 20px;" />
                <div class="gcash-info" style="display: flex; align-items: center; gap: 10px; justify-content: center; margin-bottom: 20px;">
                    <img src="gcash.jpg" alt="GCash" class="gcash-logo" style="width: 50px; height: auto;" />
                    <span style="font-size: 18px; font-weight: bold;">09178711817</span>
                </div>
                <input type="text" id="gcashRefInput" placeholder="Transaction Reference Number..." minlength="13" style="width: 100%; padding: 10px; margin-bottom: 15px; border: 1px solid #ccc; border-radius: 5px;" />
                <button id="verifyPaymentBtn" style="width: 100%; padding: 10px; background: #1da1f2; color: white; border: none; border-radius: 5px; cursor: pointer; margin-bottom: 10px;">Verify</button>
                <button id="cancelOrderBtn" class="cancel-btn" style="width: 100%; padding: 10px; background: #ff4d4d; color: white; border: none; border-radius: 5px; cursor: pointer;">Cancel Order</button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML("beforeend", popupHtml);

    // Attach event listeners AFTER inserting into the DOM
    document.getElementById("verifyPaymentBtn").addEventListener("click", () => {
        const refInput = document.getElementById("gcashRefInput").value.trim();

        if (refInput.length < 13) {
            alert("Transaction reference number must be at least 13 characters.");
        } else {
            verifyPayment(orderID);
        }
    });

    document.getElementById("cancelOrderBtn").addEventListener("click", () => cancelOrder(orderID));
}

window.verifyPayment = async function(orderID) {
    await new Promise((resolve) => setTimeout(resolve, 100)); // Small delay to ensure input is available

    const inputField = document.getElementById("gcashRefInput");

    if (!inputField) {
        console.error("❌ Transaction input field not found.");
        return;
    }

    const refNumber = inputField.value.trim();
    console.log("Entered Reference Number:", `"${refNumber}"`); // Debugging log to check input

    if (!refNumber) {
        alert("Please enter the transaction reference number.");
        return;
    }

    try {
        const orderRef = doc(db, "toProcess", orderID);
        await updateDoc(orderRef, { gcashRefNumber: refNumber });
        alert("✅ Payment Verified!");
        closePopup();
        window.location.href = "processing.html";
    } catch (error) {
        console.error("❌ Error updating payment:", error);
        alert("An error occurred while verifying the payment.");
    }
};

window.cancelOrder = async function(orderID) {
    try {
        const auth = getAuth();
        const user = auth.currentUser;

        if (!user) {
            alert("Please log in.");
            return;
        }

        const userID = user.uid;
        const orderRef = doc(db, "toProcess", orderID);
        const userRef = doc(db, "Users", userID);

        // Get the order data
        const orderSnap = await getDoc(orderRef);
        if (!orderSnap.exists()) {
            console.warn("⚠️ Order not found.");
            return;
        }
        
        const orderData = orderSnap.data();
        const orderItems = orderData.items || [];

        // Get user's cart
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
            console.warn("⚠️ User document not found.");
            return;
        }

        let userData = userSnap.data();
        let currentCart = userData.cart || [];

        // Merge canceled items back into the cart
        orderItems.forEach(orderItem => {
            const existingCartItem = currentCart.find(cartItem => cartItem.id === orderItem.id);
            if (existingCartItem) {
                existingCartItem.qty += orderItem.qty;
            } else {
                currentCart.push(orderItem);
            }
        });

        // Update Firestore with the restored cart
        await updateDoc(userRef, { cart: currentCart });

        // Delete the order
        await deleteDoc(orderRef);
        
        alert("Order Cancelled. Items have been restored to your cart.");
        closePopup();
    } catch (error) {
        console.error("Error canceling order:", error);
        alert("An error occurred while canceling the order.");
    }
};

function closePopup() {
    const popup = document.getElementById("paymentPopup");
    if (popup) popup.remove();
}

async function processOrder(userId, checkedOutItems) {
    if (!Array.isArray(checkedOutItems) || checkedOutItems.length === 0) {
        console.error("No items to process.");
        return;
    }

    const userRef = doc(db, "Users", userId);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return;

    let userCart = userSnap.data().cart || [];

    if (!Array.isArray(userCart)) {
        console.error("User cart is not an array.");
        return;
    }

    // Remove only ordered products from the cart
    const updatedCart = userCart.filter(cartItem => 
        !checkedOutItems.some(orderedItem => orderedItem.id === cartItem.id)
    );

    // Update user cart in Firestore
    await updateDoc(userRef, { cart: updatedCart });
    console.log("Ordered items removed from cart:", checkedOutItems);
}

window.addEventListener("beforeunload", () => {
    localStorage.removeItem("checkedOutItems");
});