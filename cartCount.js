import { db, auth } from "./firebase-config.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js"; // ✅ Import this

function updateCartCount() {
    onAuthStateChanged(auth, (user) => { // ✅ Correctly use onAuthStateChanged
        if (!user) {
            console.log("No user logged in.");
            return;
        }

        console.log("User UID:", user.uid);
        console.log("DB Instance:", db);

        try {
            const userRef = doc(db, "Users", user.uid);

            console.log("User Reference:", userRef);

            onSnapshot(userRef, (docSnap) => {
                if (docSnap.exists()) {
                    const cart = docSnap.data()?.cart || [];
                    const totalItems = cart.length; // ✅ Count the cart items

                    console.log("Cart Data:", cart);

                    // ✅ Update cart icon count
                    const cartCountElement = document.getElementById("cart-count");
                    if (cartCountElement) {
                        cartCountElement.textContent = totalItems;
                        cartCountElement.style.display = totalItems > 0 ? "block" : "none"; // ✅ Hide if empty
                    }
                } else {
                    console.log("User document not found.");
                }
            }, (error) => {
                console.error("Error fetching cart count:", error);
            });

        } catch (error) {
            console.error("Error fetching cart count:", error);
        }
    });
}

document.addEventListener("DOMContentLoaded", updateCartCount);
