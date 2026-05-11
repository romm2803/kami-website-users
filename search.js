console.log("✅ search.js loaded");

import { app, db } from "./firebase-config.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { doc, getDoc, setDoc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const auth = getAuth();
let currentUser = null;

// Listen for auth state changes
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        console.log("🔑 Logged-in User:", user.uid);
    } else {
        console.warn("❌ No user logged in.");
    }
});

// Function to save search history in Firestore
async function saveSearchHistory(userId, searchQuery) {
    if (!userId || !searchQuery) {
        console.warn("⛔ Missing userId or searchQuery");
        return;
    }

    const userRef = doc(db, "searchHistory", userId);

    try {
        console.log(`📂 Checking Firestore for user: ${userId}`);
        const userDoc = await getDoc(userRef);

        if (userDoc.exists()) {
            const data = userDoc.data();
            console.log("📄 Existing Document Data:", data);

            if (!data.searches || !Array.isArray(data.searches)) {
                console.warn("⚠️ 'searches' field missing or invalid. Initializing...");
                await setDoc(userRef, { searches: [searchQuery] }, { merge: true });
                console.log("✅ searchHistory array initialized and search added.");
            } else {
                console.log(`✏️ Adding search: "${searchQuery}"`);
                await updateDoc(userRef, {
                    searches: arrayUnion(searchQuery)
                });
                console.log(`✅ Search "${searchQuery}" added to history.`);
            }
        } else {
            console.log("🆕 No document found. Creating new searchHistory document...");
            await setDoc(userRef, { searches: [searchQuery] });
            console.log("✅ Created new search history document with first search.");
        }
    } catch (error) {
        console.error("❌ Firestore Error:", error.code, error.message);
    }
}

// Function to handle search and redirection
function redirectToSearch(searchInput) {
    if (!searchInput) {
        console.error("❌ Search input not found!");
        return;
    }

    const searchQuery = searchInput.value.trim();
    if (!searchQuery) {
        console.warn("⚠️ Search query is empty.");
        return;
    }

    console.log(`🔎 Processing search: "${searchQuery}"`);

    if (currentUser) {
        console.log("📌 Saving search history for user:", currentUser.uid);
        saveSearchHistory(currentUser.uid, searchQuery);
    } else {
        console.warn("⚠️ User not logged in. Search history not saved.");
    }

    const searchUrl = `displaysearch.html?query=${encodeURIComponent(searchQuery)}`;
    console.log("🔀 Redirecting to:", searchUrl);
    window.location.href = searchUrl;
}

// Ensure the DOM is fully loaded before attaching event listeners
window.addEventListener("load", () => {
    console.log("✅ DOM fully loaded!");

    // Detect which page we're on
    const isIndexPage = document.getElementById("index-search-btn") !== null;
    const isAccountPage = document.getElementById("account-search-btn") !== null;

    let searchBtn, searchInput;

    if (isIndexPage) {
        console.log("🏠 Index page detected.");
        searchBtn = document.getElementById("index-search-btn");
        searchInput = document.getElementById("index-search-bar");
    } else if (isAccountPage) {
        console.log("👤 Account page detected.");
        searchBtn = document.getElementById("account-search-btn");
        searchInput = document.getElementById("account-search-bar");
    } else {
        console.error("❌ No matching search button found!");
        return;
    }

    if (searchBtn && searchInput) {
        searchBtn.addEventListener("click", () => {
            console.log("🔍 Search button clicked!");
            redirectToSearch(searchInput);
        });
    } else {
        console.error("❌ Search button or input field not found!");
    }
});

window.saveSearchHistory = saveSearchHistory;
