import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.0.0/+esm';
import { db } from "../configs/firebaseConfigs.js";
import { collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.3.0/firebase-firestore.js";

// Supabase Configuration
const supabaseUrl = "https://kvzufgklxexzgfzgvwpy.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2enVmZ2tseGV4emdmemd2d3B5Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0MzQzODQzNSwiZXhwIjoyMDU5MDE0NDM1fQ.gOiNihvo09PUpZYQUOXFhtVilTyPd6ruFy6vCFWe6uY";
const supabase = createClient(supabaseUrl, supabaseKey);

// Function to get product details from Firestore
async function getProductDetails(productId) {
    try {
        const productDoc = await getDoc(doc(db, "Products", productId));
        if (productDoc.exists()) {
            return productDoc.data();
        } else {
            console.warn(`Product not found in 'Products' with ID: ${productId}`);
            return null;
        }
    } catch (err) {
        console.error(`Error getting product with ID ${productId}:`, err);
        return null;
    }
}

// Main function to fetch and display the top purchased categories
async function fetchTopPurchasedCategory() {
    const completedRef = collection(db, "Completed");
    const archivedRef = collection(db, "Archived");

    try {
        const [completedSnap, archivedSnap] = await Promise.all([
            getDocs(completedRef),
            getDocs(archivedRef),
        ]);

        const categoryCount = {};
        const productsByCategory = {};

        // Process Completed Collection
        for (const docSnap of completedSnap.docs) {
            const data = docSnap.data();
            const items = data.items || [];

            for (const item of items) {
                const cat = item.catValue;
                const prodId = item.id;
                if (!cat || !prodId) continue;

                categoryCount[cat] = (categoryCount[cat] || 0) + 1;

                const fullProduct = await getProductDetails(prodId);
                const merged = {
                    ...item,
                    ...(fullProduct || {})
                };

                if (!productsByCategory[cat]) productsByCategory[cat] = [];
                productsByCategory[cat].push(merged);
            }
        }

        // Process Archived Collection
        for (const docSnap of archivedSnap.docs) {
            const data = docSnap.data();
            const cat = data.catValue;
            const prodId = data.id;
            if (!cat || !prodId) continue;

            categoryCount[cat] = (categoryCount[cat] || 0) + 1;

            const fullProduct = await getProductDetails(prodId);
            const merged = {
                ...data,
                ...(fullProduct || {})
            };

            if (!productsByCategory[cat]) productsByCategory[cat] = [];
            productsByCategory[cat].push(merged);
        }

        const topCategories = Object.entries(categoryCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 2)
            .map(([cat]) => cat);

        document.getElementById("top-purchased-title").innerText =
            `Top Most Purchased: ${topCategories.join(", ")}`;

        const container = document.getElementById("topPurchasedCategory");
        container.innerHTML = "";
        container.style.display = "flex";
        container.style.flexDirection = "column";
        container.style.alignItems = "flex-start";

        topCategories.forEach(cat =>
            displayTopPurchasedCategory(cat, productsByCategory[cat], container)
        );

    } catch (err) {
        console.error("Fetch failed:", err);
        document.getElementById("top-purchased-category").innerHTML =
            "<p style='color: red; font-weight: bold;'>Failed to load top purchased categories.</p>";
    }
}

// Function to display each top purchased category
function displayTopPurchasedCategory(category, products, container) {
    if (!products || products.length === 0) return;

    const categoryCard = document.createElement("div");
    categoryCard.style.border = "2px solid white";
    categoryCard.style.padding = "15px";
    categoryCard.style.textAlign = "left";
    categoryCard.style.margin = "10px 0";

    categoryCard.innerHTML = `
        <h3 style="color: yellow; margin-bottom: 5px;">${category}</h3>
        <p>Browse products in this category!</p>
    `;
    container.appendChild(categoryCard);

    const productsContainer = document.createElement("div");
    productsContainer.style.display = "flex";
    productsContainer.style.flexWrap = "wrap";
    productsContainer.style.gap = "15px";
    productsContainer.style.marginBottom = "30px";

    products.forEach(product => {
        // Check if we are working with an Archived product
        const imageUrl = product.imageBase64 || product.localImage || product.image || "../assets/kami-logo.png";
        
        console.log("Product image URL:", imageUrl); // Log image URL for debugging

        const productName = product.prodName || product.name || "Unknown Product";
        const productPrice = product.price || "";

        const productCard = document.createElement("div");
        productCard.style.border = "2px solid white";
        productCard.style.padding = "10px";
        productCard.style.textAlign = "center";
        productCard.style.width = "180px";
        productCard.style.height = "300px"; // Fixed height for the product card
        productCard.style.overflow = "hidden"; // Ensures content that exceeds the box will not overflow

        const productImage = document.createElement("img");
        productImage.src = imageUrl;
        productImage.alt = productName;
        productImage.style.width = "100%";
        productImage.style.height = "180px"; // Fixed height for the product image
        productImage.style.objectFit = "cover"; // Ensures the image covers the area without distortion
        productImage.style.borderRadius = "5px";
        productImage.onerror = function () {
            this.src = "../assets/kami-logo.png"; // fallback image if there's an error
        };

        const nameEl = document.createElement("h4");
        nameEl.textContent = productName;
        nameEl.style.fontSize = "14px";
        nameEl.style.whiteSpace = "nowrap";
        nameEl.style.overflow = "hidden";
        nameEl.style.textOverflow = "ellipsis";

        const priceEl = document.createElement("p");
        priceEl.textContent = productPrice;
        priceEl.style.fontSize = "12px";

        productCard.appendChild(productImage);
        productCard.appendChild(nameEl);
        productCard.appendChild(priceEl);

        productsContainer.appendChild(productCard);
    });

    container.appendChild(productsContainer);
}


// Event listener to load data on page load
document.addEventListener("DOMContentLoaded", fetchTopPurchasedCategory);
