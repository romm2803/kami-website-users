import { getFirestore, collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "./firebase-config.js";

// Function to fetch and display reviews
async function loadReviews() {
    const reviewsContainer = document.getElementById("reviews-container");

    try {
        // Get all documents from userFeedbacks collection
        const userFeedbacksSnapshot = await getDocs(collection(db, "userFeedbacks"));

        if (userFeedbacksSnapshot.empty) {
            reviewsContainer.innerHTML = "<p>No reviews provided.</p>"; // Change text if no reviews
            return;
        }

        for (const docSnapshot of userFeedbacksSnapshot.docs) {
            const reviewData = docSnapshot.data();
            const { rating, review, userID, createdAt } = reviewData;

            // Get the user name based on userID
            const userRef = doc(db, "Users", userID);
            const userSnap = await getDoc(userRef);
            const userName = userSnap.exists() ? userSnap.data().userName : "Unknown User";

            // Format the review
            const reviewElement = document.createElement("div");
            reviewElement.classList.add("review");
            reviewElement.innerHTML = `
                <h3>Review</h3>
                <div class="stars">${"★".repeat(rating)}${"☆".repeat(5 - rating)}</div>
                <p>${review}</p>
                <div class="user-name">${userName}</div>
                <div class="created-at">${new Date(createdAt).toLocaleDateString()}</div>
            `;
            
            reviewsContainer.appendChild(reviewElement);
        }
    } catch (error) {
        console.error("Error fetching reviews:", error);
    }
}

// Load reviews when the page is loaded
document.addEventListener("DOMContentLoaded", loadReviews);
