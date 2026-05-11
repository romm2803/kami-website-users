import { db, auth } from "./firebase-config.js";
import { collection, query, where, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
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

// Fetch shipping orders for logged-in user
async function fetchShippingOrders(userID) {
    try {
        const ordersRef = collection(db, "toShip");
        const q = query(ordersRef, where("orderedBy", "==", userID), where("status", "==", "Shipping"));
        const querySnapshot = await getDocs(q);

        const ordersContainer = document.getElementById("orders-container");
        ordersContainer.innerHTML = ""; // Clear previous content

        if (querySnapshot.empty) {
            ordersContainer.innerHTML = "<p>No shipping orders found.</p>";
            return;
        }

        for (const docSnap of querySnapshot.docs) {
            const orderData = docSnap.data();
            const orderDiv = document.createElement("div");
            orderDiv.classList.add("order-box");

            // Fetch images for each item in the order
            const itemsWithImages = await Promise.all(orderData.items.map(async (item) => {
                const imageUrl = await fetchProductImage(item.id);
                return { ...item, imageUrl };
            }));

            orderDiv.innerHTML = `
                <h3>Order ID: ${orderData.orderID}</h3>
                <p><strong>Status:</strong> ${orderData.status}</p>
                <p><strong>Delivery Address:</strong> ${orderData.deliveryAddress}</p>
                <p><strong>GCash Reference Number:</strong> 
                    <span id="gcashRef-${orderData.orderID}">${orderData.gcashRefNumber || "N/A"}</span>
                </p>
                <p><strong>Total Price:</strong> ₱${orderData.totalPrice}</p>
                <p><strong>Total Quantity:</strong> ${orderData.totalSelectedQuantity}</p>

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
            `;

            ordersContainer.appendChild(orderDiv);
        }
    } catch (error) {
        console.error("Error fetching shipping orders:", error);
        document.getElementById("orders-container").innerHTML = "<p>Failed to load orders. Please try again.</p>";
    }
}

// Authenticate user and fetch their orders
onAuthStateChanged(auth, (user) => {
    if (user) {
        fetchShippingOrders(user.uid);
    } else {
        document.getElementById("orders-container").innerHTML = "<p>Please log in to view orders.</p>";
    }
});
