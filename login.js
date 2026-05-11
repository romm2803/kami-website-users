import { getAuth, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app } from "./firebase-config.js";

const auth = getAuth(app);
const db = getFirestore(app);

document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("login-form");

    if (!loginForm) {
        console.error("Login form not found!");
        return;
    }

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        try {
            // 🔥 Check if the user is an admin BEFORE Firebase authentication
            const checkForAdmin = async (email) => {
                try {
                    const adminRef = doc(db, "Admin", email);
                    const adminSnapshot = await getDoc(adminRef);
                    return adminSnapshot.exists();
                } catch (error) {
                    console.error("Error fetching document:", error);
                    return false;
                }
            };

            const isAdmin = await checkForAdmin(email);

            if (isAdmin) {
                // 🔥 Validate admin access code from Firestore
                const accessRef = doc(db, "Admin", "AdminCode");
                const accessSnapshot = await getDoc(accessRef);

                if (!accessSnapshot.exists() || password !== accessSnapshot.data().AccessCode) {
                    alert("Invalid Admin Password!");
                    return;
                }

                alert("Admin login successful!");
                window.location.href = "../kami-admin-main/general/admin-dashboard.html";  // Redirect to admin dashboard
                return;  // Exit early, no need to authenticate through Firebase
            }

            // 🔥 Proceed with regular user authentication in Firebase
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // Refresh user data to check email verification
            await user.reload();

            if (!user.emailVerified) {
                alert("Please verify your email before logging in.");
                auth.signOut();
                return;
            }

            console.log("User logged in:", user.uid);

            // Check if user already exists in Firestore
            const userRef = doc(db, "Users", user.uid);
            const userSnap = await getDoc(userRef);
            const userData = JSON.parse(localStorage.getItem("pendingUser"));

            if (userData && !userSnap.exists()) {
                // Save user data in Firestore
                await setDoc(userRef, {
                    fullName: userData.fullName,
                    email: user.email,
                    userName: userData.userName,
                    phoneNumber: userData.phoneNumber,
                    address: userData.address,
                    createdAt: serverTimestamp()
                });

                // Clear stored user data
                localStorage.removeItem("pendingUser");
                console.log("User added to Firestore after verification.");
            }

            alert("Login successful!");
            window.location.href = "index.html";  // Redirect after login

        } catch (error) {
            console.error("Login error:", error.code, error.message);
            
            if (error.code === "auth/invalid-credential") {
                alert("Incorrect email or password. Please try again.");
            } else {
                alert(`Error: ${error.message}`);
            }
        }
    });
});
