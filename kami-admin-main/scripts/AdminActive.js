import { db } from "../configs/firebaseConfigs.js";
import { collection, getDocs, query, where, doc, updateDoc } from "https://www.gstatic.com/firebasejs/11.3.0/firebase-firestore.js";

// Function to check and set admin status
const checkAndSetAdminStatus = async () => {
    try {
        const isActive = localStorage.getItem('adminIsActive');
        if (isActive === 'true') {
            console.log("Admin is active (localStorage check).");

            // Query to find the admin document
            const adminQuery = query(collection(db, "Admin"), where("isAdmin", "==", true));
            const querySnapshot = await getDocs(adminQuery);

            if (!querySnapshot.empty) {
                querySnapshot.forEach(async (adminDoc) => {
                    const adminDocRef = doc(db, "Admin", adminDoc.id);
                    console.log(`Found admin document with ID: ${adminDoc.id}`);

                    // Update the isActive field in Firestore
                    try {
                        await updateDoc(adminDocRef, { isActive: true });
                        console.log("Admin status set to active in Firestore.");
                    } catch (error) {
                        console.error("Error updating admin isActive status:", error);
                    }
                });
            } else {
                console.error("No admin document found in Firestore.");
            }
        } else {
            console.log("Admin is not active (localStorage check).");
        }
    } catch (error) {
        console.error("Error checking admin status:", error);
    }
};

// Set admin status to active when page loads
const setAdminActiveStatus = () => {
    // Ensure localStorage is set to true to reflect admin activity
    localStorage.setItem('adminIsActive', 'true');
    checkAndSetAdminStatus(); // Update Firestore
};

// Set admin status to inactive when the page is closed or inactive
const updateAdminStatusToInactive = async () => {
    try {
        const adminQuery = query(collection(db, "Admin"), where("isAdmin", "==", true));
        const querySnapshot = await getDocs(adminQuery);

        if (!querySnapshot.empty) {
            querySnapshot.forEach(async (adminDoc) => {
                const adminDocRef = doc(db, "Admin", adminDoc.id);
                console.log(`Found admin document with ID: ${adminDoc.id}`);

                // Update the isActive field in Firestore to false
                try {
                    await updateDoc(adminDocRef, { isActive: false });
                    console.log("Admin status set to inactive in Firestore.");
                } catch (error) {
                    console.error("Error updating admin isActive status:", error);
                }
            });
        } else {
            console.error("No admin document found in Firestore.");
        }
    } catch (error) {
        console.error("Error setting admin status to inactive:", error);
    }
};

// Listen for visibility changes to detect when the admin goes inactive
const handlePageVisibilityChange = () => {
    // If the document becomes hidden, change isActive to false (mark as inactive)
    if (document.hidden) {
        localStorage.setItem('adminIsActive', 'false'); // Update localStorage to false
        updateAdminStatusToInactive(); // Set Firestore status to inactive
    }
};

// Run when the page loads
document.addEventListener("DOMContentLoaded", () => {
    // Check if the admin is active, set the status to active if needed
    setAdminActiveStatus();

    // Listen for visibility changes to handle page visibility
    document.addEventListener("visibilitychange", handlePageVisibilityChange);
});
