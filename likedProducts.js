import { auth, db } from "./firebase-config.js";
import { 
    doc, 
    getDoc, 
    getDocs, 
    collection, 
    query, 
    where, 
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// Fetch liked products based on the user's preferences
const fetchLikedProducts = async () => {
    const user = auth.currentUser;
    if (!user) {
        console.warn("No authenticated user found.");
        return;
    }

    const userRef = doc(db, "Users", user.uid);

    onSnapshot(userRef, async (userDoc) => {
        if (!userDoc.exists()) {
            console.warn("User document does not exist.");
            return;
        }

        const favorites = userDoc.data().favorites || [];
        if (favorites.length === 0) {
            console.warn("No favorite products found.");
            displayNoRecommendations();
            return;
        }

        try {
            // Fetch user's liked products
            const likedProducts = await Promise.all(
                favorites.map(async (itemID) => {
                    const productDoc = await getDoc(doc(db, "Products", itemID));
                    return productDoc.exists() ? { ...productDoc.data(), id: itemID } : null;
                })
            ).then(products => products.filter(Boolean));

            const likedCategories = [...new Set(likedProducts.map(p => p?.catValue).filter(Boolean))];
            const likedTypes = new Set(likedProducts.map(p => p?.typeValue).filter(Boolean));

            if (likedCategories.length === 0) {
                console.warn("No valid categories to query.");
                displayNoRecommendations();
                return;
            }

            const productsRef = collection(db, "Products");
            const q = query(productsRef, where("catValue", "in", likedCategories.slice(0, 10)));
            const querySnapshot = await getDocs(q);

            let recommendations = [];
            querySnapshot.forEach(doc => {
                const product = doc.data();
                if (!favorites.includes(doc.id) && likedTypes.has(product.typeValue)) {
                    recommendations.push({ ...product, id: doc.id });
                }
            });

            displayLikedProducts(recommendations);
        } catch (error) {
            console.error("Error fetching liked products:", error);
            displayNoRecommendations();
        }
    });
};

// Display liked products on the page
const displayLikedProducts = (products) => {
    const container = document.getElementById("liked-products");
    container.innerHTML = "";

    if (products.length === 0) {
        displayNoRecommendations();
        return;
    }

    products.slice(0, 10).forEach((item) => {
        const card = document.createElement("div");
        card.className = "product-card";
        card.onclick = () => {
            window.location.href = `displaysearch.html?search=${encodeURIComponent(item.prodName)}`;
        };

        card.innerHTML = `
            <div style="position: relative;">
                <img src="${item.imageBase64}" alt="${item.prodName}">
                ${item.isLimited ? '<span class="limited-label">Limited</span>' : ""}
            </div>
            <h3>${item.prodName}</h3>
            <p>₱ ${item.prodPrice} | ¥ ${item.priceYen}</p>
            <p>Category: ${item.catValue} | Type: ${item.typeValue}</p>
        `;

        container.appendChild(card);
    });
};

// Display message if no recommendations are found
const displayNoRecommendations = () => {
    const container = document.getElementById("liked-products");
    container.innerHTML = "<p>No recommendations found.</p>";
};

// Wait for authentication to load before fetching products
auth.onAuthStateChanged((user) => {
    if (user) {
        fetchLikedProducts();
    }
});
