console.log("Firestore DB instance:", db);
import { app, db, auth } from "./firebase-config.js";
import { collection, getDocs, getDoc, doc, query, where, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// Ensure Firestore is initialized
if (!db) {
    console.error("Firestore instance (db) is not initialized.");
}

// Reference to "Products" collection
const productsRef = collection(db, "Products");
console.log("Products Collection Reference:", productsRef);
let allProducts = []; // Store fetched products globally

// Function to display products
async function displayProducts(products = allProducts, containerId = "product-list") {
    const productContainer = document.getElementById(containerId);
    if (!productContainer) {
        console.error(`Error: Element with ID '${containerId}' not found.`);
        return;
    }
    productContainer.innerHTML = ""; // Clear existing content

    if (products.length === 0) {
        productContainer.innerHTML = "<p>No products found.</p>";
        return;
    }

    products.forEach((productData) => {
        const productItem = document.createElement("div");
        productItem.classList.add("product-card");

        let productImage = "prodsample.jpg"; // Default image

        if (productData?.imageBase64) {
            productImage = productData.imageBase64.startsWith("data:image")
                ? productData.imageBase64.trim()
                : `data:image/png;base64,${productData.imageBase64.trim()}`;
        } else if (productData?.prodImage) {
            productImage = productData.prodImage;
        }

        productItem.innerHTML = `
            <a href="productdisplay.html?prodId=${productData?.id}">
                <div class="product-image-container">
                    ${productData?.isLimited ? '<span class="limited">Limited</span>' : ""}
                    <img src="${productImage}" alt="${productData?.prodName || 'Product Image'}" class="product-image" onerror="this.src='prodsample.jpg';">
                    <div class="category-type">
                        <span class="category">${productData?.catValue || "N/A"}</span>
                        <span class="type">${productData?.typeValue || "N/A"}</span>
                    </div>
                </div>
                <h3 class="product-name">${productData?.prodName || "Unknown Product"}</h3>
                <div class="price-container">
                    <span class="yen">¥${productData?.priceYen || "0"}</span>
                    <span class="peso">₱${productData?.prodPrice || "0"}</span>
                </div>
                <p>Quantity: ${productData?.quantity || "0"}</p>
                <p>Sold: ${productData?.purchases || "0"}</p>
            </a>
        `;

        productContainer.appendChild(productItem);
    });
}

// Fetch all products from Firebase
async function fetchProducts() {
    try {
        console.log("Fetching products from Firestore...");
        const querySnapshot = await getDocs(productsRef);
        allProducts = querySnapshot.docs.map(doc => ({
            id: doc.id, ...doc.data()
        }));

        console.log("Fetched products:", allProducts);

        // Display all products
        displayProducts(allProducts, "product-list");

        // Display only "Limited Edition" products under featured section
        const limitedProducts = allProducts.filter(product => !!product.isLimited);
        displayProducts(limitedProducts, "featured-products-list");

    } catch (error) {
        console.error("❌ Error fetching products:", error);
    }
}

// ✅ Fetch Collaborative Recently Purchased Products
const fetchCollaborativeRecentlyPurchased = async () => {
    const container = document.getElementById("collaborative-purchases-container");
    container.innerHTML = "";  // ✅ Clear container before rendering

    try {
        const user = auth.currentUser;
        if (!user) {
            console.log("No user logged in.");
            return;
        }

        // Get current user's purchases
        const currentUserRef = doc(db, "Users", user.uid);
        const currentUserSnap = await getDoc(currentUserRef);

        if (!currentUserSnap.exists()) {
            console.log("Current user data not found.");
            container.innerHTML = "<p>No recently purchased products available.</p>";
            return;
        }

        const currentUserPurchased = currentUserSnap.data().recentlyPurchased || [];
        const currentUserProductIds = currentUserPurchased.flatMap((purchase) =>
            purchase.items?.map((item) => item.id) || []
        );

        // Fetch all other users' purchases (force fresh data)
        const usersCollection = collection(db, "Users");
        const querySnapshot = await getDocs(usersCollection, { cache: "no-cache" });

        const otherUsersPurchased = [];

        // ✅ Rename the loop variable to avoid conflict
        for (const userDoc of querySnapshot.docs) {
            if (userDoc.id !== user.uid) {
                const otherUserPurchases = userDoc.data().recentlyPurchased || [];

                for (const purchase of otherUserPurchases) {
                    for (const item of purchase.items || []) {
                        if (!currentUserProductIds.includes(item.id)) {
                            const productRef = doc(db, "Products", item.id);  // ✅ Firestore doc() works properly here
                            const productSnap = await getDoc(productRef);

                            if (productSnap.exists()) {
                                otherUsersPurchased.push(item);  // ✅ Only add valid products
                            }
                        }
                    }
                }
            }
        }

        // Remove duplicates
        const uniqueProducts = [];
        const seenIds = new Set();

        otherUsersPurchased.forEach((product) => {
            if (!seenIds.has(product.id)) {
                uniqueProducts.push(product);
                seenIds.add(product.id);
            }
        });

        if (uniqueProducts.length === 0) {
            container.innerHTML = "<p>No collaborative recently purchased products available.</p>";
            return;
        }

        // ✅ Create horizontal scrolling wrapper
        const scrollWrapper = document.createElement("div");
        scrollWrapper.classList.add("scroll-wrapper");

        uniqueProducts.forEach((productData) => {
            const productItem = document.createElement("div");
            productItem.classList.add("product-card");

            let productImage = "prodsample.jpg";
            if (productData?.image) {
                productImage = productData.image.startsWith("data:image")
                    ? productData.image.trim()
                    : `data:image/png;base64,${productData.image.trim()}`;
            }

            productItem.innerHTML = `
                <a href="productdisplay.html?prodId=${productData?.id}">
                <div class="product-image-container">
                    ${productData?.isLimited ? '<span class="limited">Limited</span>' : ""}
                    <img src="${productImage}" alt="${productData?.prodName || 'Product Image'}" class="product-image" onerror="this.src='prodsample.jpg';">
                    <div class="category-type">
                        <span class="category">${productData?.catValue || "N/A"}</span>
                        <span class="type">${productData?.typeValue || "N/A"}</span>
                    </div>
                </div>
                <h3 class="product-name">${productData?.prodName || "Unknown Product"}</h3>
                <div class="price-container">
                    <span class="yen">¥${productData?.priceYen || "0"}</span>
                    <span class="peso">₱${productData?.prodPrice || "0"}</span>
                </div>
                <p>Quantity: ${productData?.quantity || "0"}</p>
                <p>Sold: ${productData?.purchases || "0"}</p>
            </a>
        `;

            scrollWrapper.appendChild(productItem);
        });

        container.appendChild(scrollWrapper);

    } catch (error) {
        console.error("❌ Error fetching collaborative recently purchased products:", error);
        container.innerHTML = "<p>Error loading recently purchased products.</p>";
    }
};

// Fetch liked products based on multiple users' favorites
const fetchLikedProducts = async () => {
    const user = auth.currentUser;
    if (!user) {
        console.warn("No authenticated user found.");
        return;
    }

    try {
        const usersSnapshot = await getDocs(collection(db, "Users"));
        let allFavorites = new Set();

        usersSnapshot.forEach(userDoc => {
            const favorites = userDoc.data().favorites || [];
            favorites.forEach(fav => allFavorites.add(fav));
        });

        if (allFavorites.size === 0) {
            console.warn("No favorite products found.");
            return;
        }

        const favArray = Array.from(allFavorites).slice(0, 10);
        const q = query(productsRef, where("__name__", "in", favArray));
        const querySnapshot = await getDocs(q);

        let likedProducts = [];
        querySnapshot.forEach(doc => {
            likedProducts.push({ ...doc.data(), id: doc.id });
        });

        displayLikedProducts(likedProducts);

    } catch (error) {
        console.error("Error fetching liked products:", error);
    }
};

// Display liked products with quantity and sold
const displayLikedProducts = (products) => {
    const container = document.getElementById("liked-products");
    container.innerHTML = "";

    if (products.length === 0) {
        container.innerHTML = "<p>No recommendations found.</p>";
        return;
    }

    products.slice(0, 10).forEach((productData) => {
        const productItem = document.createElement("div");
        productItem.classList.add("product-card");

        let productImage = "prodsample.jpg"; // Default image

        if (productData?.imageBase64) {
            productImage = productData.imageBase64.startsWith("data:image")
                ? productData.imageBase64.trim()
                : `data:image/png;base64,${productData.imageBase64.trim()}`;
        } else if (productData?.prodImage) {
            productImage = productData.prodImage;
        }

        productItem.innerHTML = `
            <a href="productdisplay.html?prodId=${productData?.id}">
                <div class="product-image-container">
                    ${productData?.isLimited ? '<span class="limited">Limited</span>' : ""}
                    <img src="${productImage}" alt="${productData?.prodName || 'Product Image'}" class="product-image" onerror="this.src='prodsample.jpg';">
                    <div class="category-type">
                        <span class="category">${productData?.catValue || "N/A"}</span>
                        <span class="type">${productData?.typeValue || "N/A"}</span>
                    </div>
                </div>
                <h3 class="product-name">${productData?.prodName || "Unknown Product"}</h3>
                <div class="price-container">
                    <span class="yen">¥${productData?.priceYen || "0"}</span>
                    <span class="peso">₱${productData?.prodPrice || "0"}</span>
                </div>
                <p>Quantity: ${productData?.quantity || "0"}</p>
                <p>Sold: ${productData?.purchases || "0"}</p>
            </a>
        `;

        container.appendChild(productItem);
    });
};

// Initialize functions
document.addEventListener("DOMContentLoaded", () => {
    fetchProducts();
    
    auth.onAuthStateChanged(user => {
        if (user) {
            fetchLikedProducts();
            fetchCollaborativeRecentlyPurchased();  // 🚀 Fetch collaborative recently purchased products
        }
    });
});
