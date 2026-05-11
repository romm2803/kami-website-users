import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, getDoc, collection } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app, db } from "./firebase-config.js";

const auth = getAuth(app);
const likedProductsContainer = document.getElementById("liked-products");

// Fetch liked products from `favorites`
async function fetchLikedProducts() {
    try {
        const user = auth.currentUser;
        if (!user) {
            console.error("No authenticated user.");
            return;
        }

        const userRef = doc(db, "Users", user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            console.error("User document does not exist.");
            return;
        }

        const userData = userSnap.data();
        const favorites = userData.favorites || []; // Ensure it's an array

        if (!Array.isArray(favorites) || favorites.length === 0) {
            console.log("No liked products found.");
            return;
        }

        const productPromises = favorites.map(async (productId) => {
            const productRef = doc(db, "Products", productId);
            const productSnap = await getDoc(productRef);
            return productSnap.exists() ? { id: productId, ...productSnap.data() } : null;
        });

        const likedProducts = (await Promise.all(productPromises)).filter(Boolean);
        displayLikedProducts(likedProducts);
    } catch (error) {
        console.error("Error fetching liked products:", error);
    }
}

function displayLikedProducts(products) {
    likedProductsContainer.innerHTML = ""; // Clear previous content

    if (products.length === 0) {
        likedProductsContainer.innerHTML = "<p>No liked products found.</p>";
        return;
    }

    products.forEach(displayProduct);
}

// Display each liked product
function displayProduct(productData) {
    const productCard = document.createElement("div");
    productCard.classList.add("product-card");

    // Handle product image (use imageBase64 if available, otherwise use prodImage or default)
    let productImageSrc = "prodsample.jpg"; // Default image

    if (productData.imageBase64) {
        if (!productData.imageBase64.startsWith("data:image")) {
            productImageSrc = `data:image/png;base64,${productData.imageBase64.trim()}`;
        } else {
            productImageSrc = productData.imageBase64.trim();
        }
    } else if (productData.prodImage?.trim()) {
        productImageSrc = productData.prodImage.trim();
    }

    productCard.innerHTML = `
        <div class="product-image-container">
            ${productData.isLimited ? `<span class="limited-label">Limited</span>` : ""}
            <img src="${productImageSrc}" alt="${productData.prodName}" class="product-img" onerror="this.src='prodsample.jpg';">
            <div class="category-type-labels">
                <span class="category-label">${productData.catValue}</span>
                <span class="type-label">${productData.typeValue}</span>
            </div>
        </div>
        <h3 class="product-name">${productData.prodName}</h3>
        <p class="product-price">₱${productData.prodPrice} | ¥${productData.priceYen}</p>
    `;

    // Redirect on click with correct `prodId`
    productCard.addEventListener("click", () => {
        window.location.href = `productdisplay.html?prodId=${productData.id}`;
    });

    likedProductsContainer.appendChild(productCard);
}

// Check authentication
onAuthStateChanged(auth, (user) => {
    if (user) {
        fetchLikedProducts(user.uid);
    } else {
        likedProductsContainer.innerHTML = "<p>Please log in to see your liked products.</p>";
    }
});
