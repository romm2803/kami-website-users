import { db, auth } from "./firebase-config.js";
import { collection, query, where, getDocs, updateDoc, doc, deleteDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

// Fetch product image from Firebase
async function fetchProductImage(productID) {
    if (!productID) return "prodsample.jpg"; // Fallback image if ID is missing

    try {
        const productRef = doc(db, "Products", productID);
        const productSnap = await getDoc(productRef);

        if (productSnap.exists()) {
            return productSnap.data().imageBase64 || "prodsample.jpg"; // Return image or fallback
        }
    } catch (error) {
        console.error("Error fetching product image:", error);
    }

    return "prodsample.jpg"; // Return fallback if error occurs
}

// Cancel order and delete from Firebase
async function cancelOrder(orderDocID) {
    if (!confirm("Are you sure you want to cancel this order?")) return;

    try {
        // Delete the order from Firebase
        await deleteDoc(doc(db, "toProcess", orderDocID));

        alert("Order canceled successfully!");

        // Refresh the orders list
        const user = auth.currentUser;
        if (user) {
            fetchProcessingOrders(user.uid);
        }
    } catch (error) {
        console.error("Error canceling order:", error);
        alert("Failed to cancel the order. Please try again.");
    }
}

// Fetch processing orders for logged-in user
async function fetchProcessingOrders(userID) {
    try {
        const ordersRef = collection(db, "toProcess");
        const q = query(ordersRef, where("orderedBy", "==", userID), where("status", "==", "Processing"));
        const querySnapshot = await getDocs(q);

        const ordersContainer = document.getElementById("orders-container");
        ordersContainer.innerHTML = ""; // Clear previous content

        if (querySnapshot.empty) {
            ordersContainer.innerHTML = "<p>No processing orders found.</p>";
            return;
        }

        for (const docSnap of querySnapshot.docs) {
            const orderData = docSnap.data();
            const orderDiv = document.createElement("div");
            orderDiv.classList.add("order-box");

            // Fetch images for each item in the order
            const itemsWithImages = await Promise.all(orderData.items.map(async (item) => {
                const imageUrl = await fetchProductImage(item.id);
                return { 
                    ...item, 
                    imageUrl
                };
            }));

            orderDiv.innerHTML = `
                <h3>Order ID: ${orderData.orderID}</h3>
                <p><strong>Status:</strong> ${orderData.status}</p>
                <p><strong>Delivery Address:</strong> ${orderData.deliveryAddress}</p>
                <p><strong>GCash Reference Number:</strong> 
                    <span id="gcashRef-${orderData.orderID}">${orderData.gcashRefNumber || "N/A"}</span> 
                    <button onclick="updateGcashRefNumber('${docSnap.id}')">Edit</button>
                </p>
                <p><strong>Total Price:</strong> ₱${orderData.totalPrice}</p>
                <p><strong>Total Quantity:</strong> ${orderData.totalSelectedQuantity}</p>
                <p><strong>Message:</strong> ${orderData.message ? orderData.message : "No message available"}</p>

                <h4>Items:</h4>
                <div class="items-list">
                    ${itemsWithImages.map(item => `
                        <div class="item-box">
                            <img src="${item.imageUrl}" alt="${item.prodName}" class="product-image">
                            <div class="product-details">
                                <p><strong>Product Name:</strong> ${item.prodName}</p>
                                <p><strong>Category:</strong> ${item.catValue}</p>
                                <p><strong>Type:</strong> ${item.typeValue}</p>
                                <p><strong>Price:</strong> ₱${item.prodPrice}</p>
                                <p><strong>Quantity:</strong> ${item.qty}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>

                <div class="order-actions">
                    <button class="cancel-btn" onclick="cancelOrder('${docSnap.id}')">Cancel Order</button>
                </div>
            `;

            ordersContainer.appendChild(orderDiv);
        }
    } catch (error) {
        console.error("Error fetching processing orders:", error);
        document.getElementById("orders-container").innerHTML = "<p>Failed to load orders. Please try again.</p>";
    }
}

// Update GCash Reference Number with validation
async function updateGcashRefNumber(orderDocID) {
    const newRefNumber = prompt("Enter new GCash Reference Number:");
    
    // Check if the input is empty or less than 13 characters
    if (!newRefNumber || newRefNumber.length < 13) {
        alert("GCash Reference Number must be at least 13 characters.");
        return;
    }

    try {
        const orderRef = doc(db, "toProcess", orderDocID);
        await updateDoc(orderRef, { gcashRefNumber: newRefNumber });

        // Update the displayed reference number
        document.getElementById(`gcashRef-${orderDocID}`).textContent = newRefNumber;
        alert("GCash Reference Number updated successfully!");
    } catch (error) {
        console.error("Error updating GCash Reference Number:", error);
        alert("Failed to update GCash Reference Number.");
    }
}

// Make functions globally accessible
window.updateGcashRefNumber = updateGcashRefNumber;
window.cancelOrder = cancelOrder;

// Authenticate user and fetch their orders
onAuthStateChanged(auth, (user) => {
    if (user) {
        fetchProcessingOrders(user.uid);
    } else {
        document.getElementById("orders-container").innerHTML = "<p>Please log in to view orders.</p>";
    }
});
