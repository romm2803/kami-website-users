import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc, deleteDoc, increment } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "./firebase-config.js";

document.addEventListener("DOMContentLoaded", () => {
    const auth = getAuth();
    const reservedItemsContainer = document.getElementById("reserved-items");

    if (!reservedItemsContainer) {
        console.error("Error: #reserved-items not found in the HTML.");
        return;
    }

    onAuthStateChanged(auth, async (user) => {
        if (user) {
            await checkExpiredReservations(user.uid);  // 🔥 Check for expired reservations
            await loadReservedItems(user.uid);
        } else {
            reservedItemsContainer.innerHTML = "<p>Please log in to view your reserved items.</p>";
        }
    });
});

async function checkExpiredReservations(userID) {
    try {
        const userRef = doc(db, "Users", userID);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) return;

        const userData = userSnap.data();
        const reservedItems = userData.reserved || [];

        const now = new Date();

        let validReservations = [];
        let expiredReservations = [];

        for (const item of reservedItems) {
            if (item.expiresAt && item.expiresAt.toDate() <= now) {
                expiredReservations.push(item); // Collect expired items
            } else {
                validReservations.push(item);  // Keep valid ones
            }
        }

        // Update the user's reserved items in Firebase
        if (expiredReservations.length > 0) {
            await updateDoc(userRef, { reserved: validReservations });

            // Restore stock for expired reservations
            for (const item of expiredReservations) {
                const productRef = doc(db, "Products", item.id);
                const productSnap = await getDoc(productRef);

                if (productSnap.exists()) {
                    const productData = productSnap.data();
                    const currentQty = productData.quantity || 0;
                    const restoredQty = currentQty + item.qty;

                    // Restore the stock
                    await updateDoc(productRef, {
                        quantity: restoredQty
                    });

                    // Remove the expired user from the reservedBy array
                    const reservationRef = doc(db, "Reservation", item.id);
                    const reservationSnap = await getDoc(reservationRef);

                    if (reservationSnap.exists()) {
                        const reservationData = reservationSnap.data();
                        const updatedReservedBy = reservationData.reservedBy.filter(user => user.userID !== userID);

                        if (updatedReservedBy.length > 0) {
                            await updateDoc(reservationRef, { reservedBy: updatedReservedBy });
                        } else {
                            await deleteDoc(reservationRef);  // Remove document if no reservations left
                        }
                    }
                }
            }

            console.log("Expired reservations removed and stock restored.");
        }

    } catch (error) {
        console.error("Error checking expired reservations:", error);
    }
}

async function loadReservedItems(userID) {
    const reservedItemsContainer = document.getElementById("reserved-items");
    reservedItemsContainer.innerHTML = "<p>Loading...</p>";

    try {
        const userRef = doc(db, "Users", userID);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            reservedItemsContainer.innerHTML = "<p>User data not found.</p>";
            return;
        }

        const userData = userSnap.data();
        const reservedItems = userData.reserved || [];

        if (reservedItems.length === 0) {
            reservedItemsContainer.innerHTML = "<p>No reserved items.</p>";
            return;
        }

        let reservationHTML = "";

        for (const item of reservedItems) {
            const productRef = doc(db, "Products", item.id);
            const productSnap = await getDoc(productRef);

            if (productSnap.exists()) {
                const productData = productSnap.data();

                const createdAt = item.createdAt
                    ? item.createdAt.toDate().toLocaleString()
                    : "N/A";

                const expiresAt = item.expiresAt
                    ? item.expiresAt.toDate().toLocaleString()
                    : "N/A";

                const productImage = productData.imageBase64 ? productData.imageBase64 : "prodsample.jpg";

                reservationHTML += `
                <div class="reserved-item" data-id="${item.id}" data-qty="${item.qty}">
                    <img src="${productImage}" alt="${productData.prodName}" class="product-image">
                    <h3 class="clickable-product" data-id="${item.id}">${productData.prodName}</h3>
                    <p><strong>Quantity:</strong> ${item.qty}</p>
                    <p><strong>Created At:</strong> ${createdAt}</p>
                    <p><strong>Expires At:</strong> ${expiresAt}</p>
                    <button class="cancel-reservation" data-id="${item.id}">Cancel</button>
                </div>
                `;
            }
        }

        reservedItemsContainer.innerHTML = reservationHTML;

        // Attach event listener for canceling reservations
        document.querySelectorAll(".cancel-reservation").forEach(button => {
            button.addEventListener("click", async (event) => {
                const itemId = event.target.getAttribute("data-id");
                const itemElement = document.querySelector(`.reserved-item[data-id='${itemId}']`);
                const qty = parseInt(itemElement.getAttribute("data-qty"), 10);

                await cancelReservation(userID, itemId, qty);
            });
        });

        // Attach event listener for product redirection
        document.querySelectorAll(".clickable-product").forEach(product => {
            product.addEventListener("click", (event) => {
                const prodId = event.target.getAttribute("data-id");
                window.location.href = `productdisplay.html?prodId=${prodId}`;
            });
        });

    } catch (error) {
        console.error("Error loading reserved items:", error);
        reservedItemsContainer.innerHTML = "<p>Error loading reserved items.</p>";
    }
}

async function cancelReservation(userID, itemId, qty) {
    try {
        console.log(`Canceling reservation for item: ${itemId}, restoring qty: ${qty}`);

        const userRef = doc(db, "Users", userID);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) return;

        const userData = userSnap.data();
        const updatedReservedItems = userData.reserved.filter(item => item.id !== itemId);

        // 1. Update the user's reserved items
        await updateDoc(userRef, { reserved: updatedReservedItems });
        console.log("Removed reservation from user data.");

        // 2. Restore the quantity back to the product
        const productRef = doc(db, "Products", itemId);
        const productSnap = await getDoc(productRef);

        if (productSnap.exists()) {
            const productData = productSnap.data();
            const currentQty = productData.quantity || 0;
            const updatedQty = currentQty + qty;

            console.log(`Current quantity: ${currentQty}, New quantity: ${updatedQty}`);

            await updateDoc(productRef, { quantity: updatedQty });
            console.log("Updated product quantity successfully.");
        } else {
            console.error("Product document does not exist.");
        }

        // 3. Remove the user from the reservedBy array in Reservation collection
        const reservationRef = doc(db, "Reservation", itemId);
        const reservationSnap = await getDoc(reservationRef);

        if (reservationSnap.exists()) {
            const reservationData = reservationSnap.data();
            const updatedReservedBy = reservationData.reservedBy.filter(user => user.userID !== userID);

            await updateDoc(reservationRef, { reservedBy: updatedReservedBy });
            console.log(`Removed user from reservedBy array in Reservation collection.`);
        } else {
            console.error("Reservation document does not exist.");
        }

        alert("Reservation canceled successfully. Quantity restored.");
        await loadReservedItems(userID);

    } catch (error) {
        console.error("Error canceling reservation:", error);
    }
}
