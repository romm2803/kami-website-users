import { db, auth } from "./firebase-config.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

function updateLikesCount() {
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
                    const favorites = docSnap.data()?.favorites || []; // Get favorites array
                    const totalFavorites = favorites.length; // Count liked items

                    console.log("❤️ Favorites Data:", favorites);
                    console.log("❤️ Liked Items Count:", totalFavorites);

                    // Update the heart icon count
                    const likesCountElement = document.getElementById("likes-count");
                    if (likesCountElement) {
                        likesCountElement.textContent = totalFavorites;
                        likesCountElement.style.display = totalFavorites > 0 ? "block" : "none"; 
                    }
                } else {
                    console.log("⚠️ User document not found.");
                }
            }, (error) => {
                console.error("⚠️ Error fetching likes count:", error);
            });

        } catch (error) {
            console.error("⚠️ Error fetching likes count:", error);
        }
    });
}

document.addEventListener("DOMContentLoaded", updateLikesCount);
