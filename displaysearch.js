import { app, db } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const productsRef = collection(db, "Products");
const searchResultsContainer = document.getElementById("search-results");
const resultsTitle = document.querySelector(".container h1");
const sortSelect = document.getElementById("sort-options");

const urlParams = new URLSearchParams(window.location.search);
const searchQuery = urlParams.get("query") ? urlParams.get("query").toLowerCase() : "";
const animeName = urlParams.get("anime") ? urlParams.get("anime").toLowerCase() : "";

let allProducts = [];

async function fetchAndDisplayProducts() {
    try {
        let querySnapshot;

        if (animeName) {
            querySnapshot = await getDocs(productsRef);
            allProducts = querySnapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(product => product.catValue?.toLowerCase() === animeName);
            resultsTitle.textContent = `Products for '${animeName}'`;
        } else {
            querySnapshot = await getDocs(productsRef);
            allProducts = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            resultsTitle.textContent = searchQuery ? `Search Results for '${searchQuery}'` : "All Products";
        }

        displayProducts();
    } catch (error) {
        console.error("❌ Error fetching products:", error);
        searchResultsContainer.innerHTML = "<p>Failed to load products.</p>";
    }
}

function displayProducts() {
    let filteredProducts = allProducts;

    if (searchQuery) {
        filteredProducts = allProducts.filter(product =>
            product.prodName?.toLowerCase().includes(searchQuery)
        );
    }

    const sortValue = sortSelect?.value;
    if (sortValue === "low-to-high") {
        filteredProducts.sort((a, b) => (parseFloat(a.prodPrice) || 0) - (parseFloat(b.prodPrice) || 0));
    } else if (sortValue === "high-to-low") {
        filteredProducts.sort((a, b) => (parseFloat(b.prodPrice) || 0) - (parseFloat(a.prodPrice) || 0));
    } else if (sortValue === "a-z") {
        filteredProducts.sort((a, b) => (a.prodName || "").localeCompare(b.prodName || ""));
    } else if (sortValue === "z-a") {
        filteredProducts.sort((a, b) => (b.prodName || "").localeCompare(a.prodName || ""));
    }

    searchResultsContainer.innerHTML = filteredProducts.length
        ? filteredProducts.map(product => {
            // Handle product image (Base64, Firebase image, or default)
            let productImage = "prodsample.jpg";
            
            if (product.imageBase64) {
                productImage = product.imageBase64.startsWith("data:image")
                    ? product.imageBase64.trim()
                    : `data:image/png;base64,${product.imageBase64.trim()}`;
            } else if (product.prodImage?.trim()) {
                productImage = product.prodImage.trim();
            }

            return `
                <div class="product-item">
                    <a href="productdisplay.html?prodId=${product.id}">
                        
                        <!-- Limited label -->
                        ${product.isLimited ? `<div class="limited">Limited</div>` : ""}

                        <img src="${productImage}" 
                             alt="Product Image" class="product-image"
                             onerror="this.src='prodsample.jpg';">

                        <div class="category-type">
                            <div class="category">${product.catValue || "N/A"}</div>
                            <div class="type">${product.typeValue || "N/A"}</div>
                        </div>

                        <h3 class="product-name">${product.prodName || "Unknown Product"}</h3>
                        <p>${product.prodDesc || "No description available."}</p>

                        <div class="price-container">
                            <span class="peso">₱${parseFloat(product.prodPrice) || "0"}</span>
                            <span class="yen">¥${parseFloat(product.priceYen) || "0"}</span>
                        </div>

                        <p>Stock: ${product.quantity || "0"}</p>
                    </a>
                </div>
            `;
        }).join("")
        : `<p>No products found for '${searchQuery || animeName}'.</p>`;
}

document.addEventListener("DOMContentLoaded", fetchAndDisplayProducts);

if (sortSelect) {
    sortSelect.addEventListener("change", displayProducts);
}
