import { db, auth } from "./firebase-config.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

function updateReserveCount() {
    auth.onAuthStateChanged((user) => {
        if (!user) {
            console.log("❌ No user logged in.");
            return;
        }

        console.log("🔑 Logged-in User:", user.uid);

        try {
            const userRef = doc(db, "Users", user.uid); // Reference to user document

            console.log("📌 User Document Reference:", userRef);

            // Listen for real-time updates
            onSnapshot(userRef, (docSnap) => {
                if (docSnap.exists()) {
                    const reserved = docSnap.data()?.reserved || []; // Get reserved array
                    const totalReserved = reserved.length; // Count reserved items

                    console.log("📦 Reserved Data:", reserved);
                    console.log("📦 Reserved Items Count:", totalReserved);

                    // Update the reserved icon count
                    const reserveCountElement = document.getElementById("reserve-count");
                    if (reserveCountElement) {
                        reserveCountElement.textContent = totalReserved;
                        reserveCountElement.style.display = totalReserved > 0 ? "block" : "none"; 
                    }
                } else {
                    console.log("⚠️ User document not found.");
                }
            }, (error) => {
                console.error("⚠️ Error fetching reserve count:", error);
            });

        } catch (error) {
            console.error("⚠️ Error fetching reserve count:", error);
        }
    });
}

document.addEventListener("DOMContentLoaded", updateReserveCount);
