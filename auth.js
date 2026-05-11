import { auth } from "./firebase-config.js"; // ✅ Import auth directly
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

// Function to redirect based on authentication status
function redirectToAccount() {
    onAuthStateChanged(auth, (user) => {
        if (user) {
            window.location.href = "account.html"; // ✅ Redirect if logged in
        } else {
            window.location.href = "login.html"; // ✅ Redirect to login if not logged in
        }
    });
}

// Ensure the event listener is added when the DOM is ready
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => { // ✅ Small delay to ensure element is loaded
        const accountLink = document.getElementById("account-link");
        if (accountLink) {
            accountLink.addEventListener("click", (event) => {
                event.preventDefault(); // ✅ Prevent default link behavior
                redirectToAccount();
            });
        } else {
            console.error("❌ Error: Account link element not found.");
        }
    }, 100); // ✅ Small delay (100ms) to ensure element exists
});

export { redirectToAccount };
