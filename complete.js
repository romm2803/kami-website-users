import { db, auth } from "./firebase-config.js";
import { 
    collection, 
    getDocs, 
    setDoc, 
    doc, 
    getDoc, 
    updateDoc, 
    arrayUnion, 
    serverTimestamp, 
    addDoc 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

// Fetch product image from Firebase
async function fetchProductImage(productID) {
    if (!productID) return "prodsample.jpg"; // Fallback image

    try {
        const productRef = doc(db, "Products", productID);
        const productSnap = await getDoc(productRef);

        if (productSnap.exists()) {
            return productSnap.data().imageBase64 || "prodsample.jpg"; // Return image or fallback
        }
    } catch (error) {
        console.error("Error fetching product image:", error);
    }

    return "prodsample.jpg"; // Return fallback on error
}

// Fetch completed orders for logged-in user
async function fetchCompletedOrders(userID) {
    try {
        const ordersContainer = document.getElementById("orders-container");
        if (!ordersContainer) {
            console.error("Error: orders-container element not found.");
            return;
        }

        ordersContainer.innerHTML = "<p>Loading completed orders...</p>"; // Show loading state

        const completedOrdersRef = collection(db, "Completed");
        const querySnapshot = await getDocs(completedOrdersRef);

        ordersContainer.innerHTML = ""; // Clear after loading
        let foundOrders = false;

        for (const docSnap of querySnapshot.docs) {
            const orderData = docSnap.data();
            if (orderData.orderedBy !== userID) continue;

            foundOrders = true;
            const orderDiv = document.createElement("div");
            orderDiv.classList.add("order-item");

            // Fetch images for all items
            const itemsWithImages = await Promise.all(orderData.items.map(async (item) => {
                const imageUrl = await fetchProductImage(item.id);
                return { ...item, imageUrl };
            }));

            // Render the order items
            orderDiv.innerHTML = `
            <div class="order-header">
                <h3>Order ID: ${orderData.orderID}</h3>
                <p><strong>Status:</strong> ${orderData.status}</p>
                <p><strong>Total Price:</strong> ₱${orderData.totalPrice}</p>
            </div>

            <h4>Items:</h4>
            <div class="items-list">
                ${itemsWithImages.map(item => `
                    <div class="item-box">
                        <img src="${item.imageUrl}" alt="${item.prodName}" class="product-image">
                        <div class="product-details">
                            <p><strong>Product:</strong> ${item.prodName}</p>
                            <p><strong>Category:</strong> ${item.catValue}</p>
                            <p><strong>Type:</strong> ${item.typeValue}</p>
                            <p><strong>Price:</strong> ₱${item.prodPrice}</p>
                            <p><strong>Quantity:</strong> ${item.qty}</p>
                        </div>
                    </div>`
                ).join('')}
            </div>

            <!-- Rating Section at the end of each order -->
            <div class="rating-section">
                <p><strong>Rate your experience for this order:</strong></p>
                <div class="star-rating" data-order-id="${orderData.orderID}">
                    ${[1, 2, 3, 4, 5].map(star => 
                        `<span class="star" data-star="${star}" onclick="rateOrder('${orderData.orderID}', ${star})">☆</span>`
                    ).join('')}
                </div>

                <textarea class="review-input" data-order-id="${orderData.orderID}" placeholder="Help us improve your shopping experience!"></textarea>

                <button class="submit-rating" onclick="submitOrderRating('${orderData.orderID}')">Submit Rating</button>
            </div>`;

            ordersContainer.appendChild(orderDiv);
        }

        if (!foundOrders) {
            ordersContainer.innerHTML = "<p>No completed orders found.</p>";
        }
    } catch (error) {
        console.error("Error fetching completed orders:", error);
        const ordersContainer = document.getElementById("orders-container");
        if (ordersContainer) {
            ordersContainer.innerHTML = "<p>Failed to load orders. Please try again.</p>";
        }
    }
}

// Global function to rate the order
window.rateOrder = function (orderID, rating) {
    const stars = document.querySelectorAll(`.star-rating[data-order-id="${orderID}"] .star`);
    stars.forEach(star => {
        const starValue = parseInt(star.getAttribute("data-star"));
        star.textContent = starValue <= rating ? "★" : "☆";
    });
};

// Submit order-level rating
window.submitOrderRating = async function (orderID) {
    try {
        const user = auth.currentUser;
        if (!user) {
            alert("You need to log in to submit a rating.");
            return;
        }

        const stars = document.querySelectorAll(`.star-rating[data-order-id="${orderID}"] .star`);
        let rating = 0;

        stars.forEach((star) => {
            if (star.textContent === "★") {
                rating++;
            }
        });

        if (rating === 0) {
            alert("Please select a star rating before submitting.");
            return;
        }

        const reviewInput = document.querySelector(`.review-input[data-order-id="${orderID}"]`);
        if (!reviewInput || reviewInput.value.trim() === "") {
            alert("Please enter a review before submitting.");
            return;
        }
        const reviewText = reviewInput.value.trim();

        // ✅ Update the order in Firebase with the rating and review
        const orderRef = doc(db, "Completed", orderID);
        await updateDoc(orderRef, {
            userRating: rating,
            userReview: reviewText
        });

        console.log(`Rating and review added to order with ID: ${orderID}`);

        // ✅ Add to user's recentlyPurchased field
        const orderSnap = await getDoc(orderRef);
        const orderData = orderSnap.data();

        const recentlyPurchasedData = {
            createdAt: new Date().toISOString(),
            deliveryAddress: orderData.deliveryAddress,
            message: orderData.items[0]?.message || "",
            id: orderID,
            items: orderData.items.map(item => ({
                catValue: item.catValue,
                id: item.id,
                image: item.imageBase64 || "prodsample.jpg",
                isLimited: item.isLimited || false,
                priceYen: item.priceYen || 0,
                prodDesc: item.prodDesc || "",
                prodName: item.prodName || "",
                prodPrice: item.prodPrice || 0,
                typeValue: item.typeValue || ""
            })),
            orderID: orderData.orderID,
            orderedBy: orderData.orderedBy,
            status: orderData.status,
            totalPrice: orderData.totalPrice,
            totalSelectedQuantity: orderData.totalSelectedQuantity,
            userRating: rating,
            userReview: reviewText
        };

        const userRef = doc(db, "Users", user.uid);
        await updateDoc(userRef, {
            recentlyPurchased: arrayUnion(recentlyPurchasedData)
        });

        console.log("Updated recentlyPurchased field with:", recentlyPurchasedData);

        // ✅ Store in `userFeedbacks`
        const feedbackData = {
            createdAt: new Date().toISOString(),
            deliveryAddress: orderData.deliveryAddress,
            items: orderData.items,
            orderID: orderID,
            totalPrice: orderData.totalPrice,
            userID: user.uid,
            rating: rating,
            review: reviewText
        };

        const feedbackRef = await addDoc(collection(db, "userFeedbacks"), feedbackData);
        console.log("Rating and review added to userFeedbacks with ID: ", feedbackRef.id);

        alert("Rating submitted successfully!");
    } catch (error) {
        console.error("Error submitting rating:", error);
        alert("Failed to submit rating. Please try again.");
    }
};

// Authenticate user and fetch their orders
onAuthStateChanged(auth, (user) => {
    const ordersContainer = document.getElementById("orders-container");
    if (!ordersContainer) {
        console.error("Error: orders-container element not found.");
        return;
    }

    if (user) {
        fetchCompletedOrders(user.uid);
    } else {
        ordersContainer.innerHTML = "<p>Please log in to view your orders.</p>";
    }
});
