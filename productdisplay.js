import { app, db } from "./firebase-config.js";
import { getDoc, doc, updateDoc, setDoc, arrayUnion, increment, collection, query, where, getDocs, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

const auth = getAuth();
const addToCartBtn = document.querySelector(".add-to-cart");
const quantityInput = document.getElementById("quantityInput");
const urlParams = new URLSearchParams(window.location.search);
const prodId = urlParams.get("prodId");

const productImage = document.getElementById("product-image");
const productName = document.getElementById("product-name");
const productCategory = document.getElementById("product-category");
const minusBtn = document.getElementById("minusBtn");
const plusBtn = document.getElementById("plusBtn");
const productSold = document.getElementById("product-sold");
const productType = document.getElementById("product-type");
const productPrice = document.getElementById("product-price");
const productPriceYen = document.getElementById("product-price-yen");
const heartIcon = document.getElementById("heart-icon");
const recommendationList = document.getElementById("recommendation-list");

let isLiked = false;

let maxStock = 1; // Default value to prevent undefined errors

async function loadProductDetails() {
    if (!prodId) return;

    const productRef = doc(db, "Products", prodId);
    const productSnap = await getDoc(productRef);

    if (productSnap.exists()) {
        const product = productSnap.data();

        // Handle product image
        let productImageSrc = "prodsample.jpg";
        if (product.imageBase64) {
            productImageSrc = product.imageBase64.startsWith("data:image") ? product.imageBase64.trim() : `data:image/png;base64,${product.imageBase64.trim()}`;
        } else if (product.prodImage?.trim()) {
            productImageSrc = product.prodImage.trim();
        }

        productImage.src = productImageSrc;
        productImage.onerror = () => productImage.src = "prodsample.jpg"; 

        productName.textContent = product.prodName || "Unknown Product";
        productCategory.textContent = product.catValue || "N/A";
        productType.textContent = product.typeValue || "N/A";
        productPrice.textContent = `₱${product.prodPrice || 0}`;
        productPriceYen.textContent = `¥${product.priceYen || 0}`;
        
        // Fetch and set product description
        const productDesc = document.getElementById("product-desc");
        productDesc.textContent = `(${product.prodDesc || "No description available."})`;


        // Set stock limit
        maxStock = product.quantity || 1;
        quantityInput.value = 1;

        // Check if the product is liked
        checkIfLiked();

        // Load recommendations
        loadRecommendations(product.catValue);
    } else {
        document.querySelector(".product-details-container").innerHTML = `<p>Product not found.</p>`;
    }
}

document.addEventListener("DOMContentLoaded", function () {
    const reserveIcon = document.getElementById("reserveIcon");
    const reservePopup = document.getElementById("reservePopup");
    const closePopup = document.getElementById("closePopup");
    const confirmReserve = document.getElementById("confirmReserve");
    const decreaseQty = document.getElementById("decreaseQty");
    const increaseQty = document.getElementById("increaseQty");
    const reserveQty = document.getElementById("reserveQty");

    let quantity = 0;

    reserveIcon.addEventListener("click", () => {
        reservePopup.style.display = "flex";
    });

    closePopup.addEventListener("click", () => {
        reservePopup.style.display = "none";
    });

    increaseQty.addEventListener("click", () => {
        if (quantity < maxStock) {
            quantity++;
            reserveQty.textContent = quantity;
        }
    });

    decreaseQty.addEventListener("click", () => {
        if (quantity > 0) {
            quantity--;
            reserveQty.textContent = quantity;
        }
    });

    confirmReserve.addEventListener("click", async () => {
        if (quantity > 0) {
            const user = auth.currentUser;
            if (!user) {
                alert("Please log in to reserve items.");
                return;
            }
    
            const userRef = doc(db, "Users", user.uid);
            const productRef = doc(db, "Products", prodId); // Reference to product document
            const reservationRef = doc(db, "Reservation", prodId); // Use prodId as document ID
            const expiresAt = new Date();
            expiresAt.setMinutes(expiresAt.getMinutes() + 10);
    
            try {
                // Fetch product data
                const productSnap = await getDoc(productRef);
                if (!productSnap.exists()) {
                    alert("Product not found!");
                    return;
                }
    
                const productData = productSnap.data();
                if (productData.quantity < quantity) {
                    alert("Not enough stock available for reservation.");
                    return;
                }
    
                // Deduct the reserved quantity from product stock
                const newQuantity = productData.quantity - quantity;
                await updateDoc(productRef, { quantity: newQuantity });
    
                const reservationData = {
                    itemID: prodId,
                    createdAt: serverTimestamp(),
                    reservedBy: [
                        {
                            userID: user.uid,
                            qty: quantity,
                            expiresAt: expiresAt
                        }
                    ]
                };
    
                // Check if reservation document already exists
                const reservationDoc = await getDoc(reservationRef);
                if (reservationDoc.exists()) {
                    // If it exists, update reservedBy array
                    await updateDoc(reservationRef, {
                        reservedBy: arrayUnion({
                            userID: user.uid,
                            qty: quantity,
                            expiresAt: expiresAt,
                            createdAt: serverTimestamp()
                        })
                    });
                } else {
                    // If it doesn't exist, create a new document
                    await setDoc(reservationRef, reservationData);
                }
    
                // Update user's reserved array
                const userDoc = await getDoc(userRef);
                let reservedArray = [];
    
                if (userDoc.exists() && userDoc.data().reserved) {
                    reservedArray = userDoc.data().reserved;
                }
    
                reservedArray.push({
                    id: prodId,
                    qty: quantity,
                    expiresAt: expiresAt,
                    createdAt: new Date()
                });
    
                await updateDoc(userRef, { reserved: reservedArray });
    
                alert("Item Reserved Successfully! Stock updated.");
                reservePopup.style.display = "none";
    
            } catch (error) {
                console.error("Error reserving item:", error);
                alert("Failed to reserve item. Please try again.");
            }
        } else {
            alert("Please select at least one item to reserve.");
        }
    });    
});

async function checkIfLiked() {
    const user = auth.currentUser;
    if (!user) return;

    const userFavoritesRef = doc(db, "Users", user.uid);
    const userSnap = await getDoc(userFavoritesRef);

    if (userSnap.exists()) {
        const favorites = userSnap.data().favorites || [];
        isLiked = favorites.includes(prodId); // Check if prodId is in the array
    } else {
        isLiked = false;
    }

    // Update UI
    heartIcon.classList.toggle("fas", isLiked);
    heartIcon.classList.toggle("far", !isLiked);
    heartIcon.style.color = isLiked ? "red" : "gray";
}

// Quantity button functionality
minusBtn.addEventListener("click", () => {
    let currentQuantity = parseInt(quantityInput.value, 10);
    if (currentQuantity > 1) {
        quantityInput.value = currentQuantity - 1;
    }
});

plusBtn.addEventListener("click", () => {
    let currentQuantity = parseInt(quantityInput.value, 10);
    if (currentQuantity < maxStock) {
        quantityInput.value = currentQuantity + 1;
    }
});

// Restrict direct input in the quantity field
quantityInput.addEventListener("input", () => {
    let currentQuantity = parseInt(quantityInput.value, 10);
    if (isNaN(currentQuantity) || currentQuantity < 1) {
        quantityInput.value = 1;
    } else if (currentQuantity > maxStock) {
        quantityInput.value = maxStock;
    }
});

heartIcon.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user) {
        alert("Please log in to like this product.");
        return;
    }

    const userFavoritesRef = doc(db, "Users", user.uid);
    const productRef = doc(db, "Products", prodId);

    try {
        // Fetch user favorites
        const userSnap = await getDoc(userFavoritesRef);
        let favorites = userSnap.exists() ? userSnap.data().favorites || [] : [];

        // Fetch product details
        const productSnap = await getDoc(productRef);
        if (!productSnap.exists()) {
            console.error("❌ Product not found in Firebase.");
            return;
        }

        if (favorites.includes(prodId)) {
            // Remove from favorites and decrease likes count
            favorites = favorites.filter(favId => favId !== prodId);
            await updateDoc(productRef, { likes: increment(-1) });
        } else {
            // Add to favorites and increase likes count
            favorites.push(prodId);
            await updateDoc(productRef, { likes: increment(1) });
        }

        await updateDoc(userFavoritesRef, { favorites });

        // Update UI
        isLiked = favorites.includes(prodId);
        heartIcon.classList.toggle("fas", isLiked);
        heartIcon.classList.toggle("far", !isLiked);
        heartIcon.style.color = isLiked ? "red" : "gray";

    } catch (error) {
        console.error("🔥 Error updating likes or favorites:", error);
    }
});

async function loadRecommendations(category) {
    if (!category) return;
    recommendationList.innerHTML = "";

    try {
        const q = query(collection(db, "Products"), where("catValue", "==", category));
        const querySnapshot = await getDocs(q);

        let hasRecommendations = false;

        querySnapshot.forEach((doc) => {
            if (doc.id !== prodId) {
                hasRecommendations = true;
                const product = doc.data();
        
                // Handle product image (use imageBase64 if available, otherwise use prodImage or default)
                let productImageSrc = "prodsample.jpg"; // Default image
        
                if (product.imageBase64) {
                    if (!product.imageBase64.startsWith("data:image")) {
                        productImageSrc = `data:image/png;base64,${product.imageBase64.trim()}`;
                    } else {
                        productImageSrc = product.imageBase64.trim();
                    }
                } else if (product.prodImage?.trim()) {
                    productImageSrc = product.prodImage.trim();
                }
        
                const productItem = document.createElement("div");
                productItem.classList.add("product-card");
                productItem.innerHTML = `
                    <div class="product-image">
                        <img src="${productImageSrc}" alt="${product.prodName}" onerror="this.src='prodsample.jpg';">
                        ${product.isLimited ? `<div class="limited-label">Limited</div>` : ""}
                        <div class="category-type-labels">
                            <span class="category-label">${product.catValue}</span>
                            <span class="type-label">${product.typeValue}</span>
                        </div>
                    </div>
                    <div class="product-details">
                        <h3 class="product-name">${product.prodName}</h3>
                        <p class="product-price">₱${product.prodPrice} <span class="yen">${product.priceYen}¥</span></p>
                        <p class="quantity">Quantity: ${product.quantity}</p>
                        <p class="sold">Sold: ${product.purchases || 0}</p>
                    </div>
                `;
                productItem.addEventListener("click", () => {
                    window.location.href = `productdisplay.html?prodId=${doc.id}`;
                });
        
                recommendationList.appendChild(productItem);
            }
        });        

        if (!hasRecommendations) {
            recommendationList.innerHTML = "<p>No recommendations available.</p>";
        }
    } catch (error) {
        console.error("Error loading recommendations:", error);
        recommendationList.innerHTML = "<p>Error loading recommendations.</p>";
    }
}

document.getElementById("scroll-left").addEventListener("click", () => {
    recommendationList.scrollBy({ left: -300, behavior: "smooth" });
});

document.getElementById("scroll-right").addEventListener("click", () => {
    recommendationList.scrollBy({ left: 300, behavior: "smooth" });
});


async function addToCart(userId) {
    if (!prodId || !userId) return;

    const userRef = doc(db, "Users", userId);
    const userSnap = await getDoc(userRef);

    let cartData = userSnap.exists() ? userSnap.data().cart || [] : [];

    const existingItemIndex = cartData.findIndex(item => item.id === prodId);

    if (existingItemIndex !== -1) {
        // Update quantity if item already exists
        cartData[existingItemIndex].qty += parseInt(quantityInput.value, 10);
    } else {
        // Add new item to cart
        cartData.push({
            id: prodId,
            qty: parseInt(quantityInput.value, 10)
        });
    }

    // Update the user document with the new cart data
    await updateDoc(userRef, { cart: cartData });

    alert("Added to cart successfully!");
}

onAuthStateChanged(auth, (user) => {
    if (user) {
        checkIfLiked(); // Check if product is liked when user logs in
        addToCartBtn.addEventListener("click", () => addToCart(user.uid));
    } else {
        addToCartBtn.addEventListener("click", () => alert("Please log in to add items to your cart."));
    }
});

loadProductDetails();
