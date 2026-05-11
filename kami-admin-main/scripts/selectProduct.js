import { collection, getDocs } from "https://www.gstatic.com/firebasejs/11.3.0/firebase-firestore.js";
import { db } from "../configs/firebaseConfigs.js";

const loadProducts = async () => {
    try {
        const productsRef = collection(db, "Products");
        const prodSnapshot = await getDocs(productsRef);
        const products = prodSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        displayProducts(products);
    } catch (error) {
        console.error("Error fetching products:", error.message);
    }
};

const displayProducts = (products) => {
    const productList = document.getElementById("productList");
    if (!productList) return;

    productList.innerHTML = "";

    products.forEach(product => {
        // Determine image URL
        let imageUrl = product.imageBase64 || product.localImage || "../assets/kami-logo.png";

        if (!product.imageBase64 && !product.localImage && product.images && Array.isArray(product.images) && product.images.length > 0) {
            imageUrl = product.images[0]; // Firestore contains the full URL
        }

        const productCard = document.createElement("div");
        productCard.classList.add("product-card");
        productCard.innerHTML = `
            <img src="${imageUrl}" alt="${product.prodName}" style="width: 100%; height: 200px; object-fit: cover; border-radius: 10px;">
            <h5 class="mt-2">${product.prodName}</h5>
            <p>${product.prodDesc}</p>
            <button class="btn btn-primary" data-id="${product.id}">Select</button>
        `;

        productList.appendChild(productCard);
    });

    document.querySelectorAll(".btn-primary").forEach(button => {
        button.addEventListener("click", (event) => {
            const productId = event.target.getAttribute("data-id");
            if (productId) {
                window.location.href = `editProduct.html?productId=${productId}`;
            } else {
                console.error("Product ID is missing");
            }
        });
    });
};

window.onload = loadProducts;
