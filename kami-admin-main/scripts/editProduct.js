import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/11.3.0/firebase-firestore.js";
import { db } from "../configs/firebaseConfigs.js";

const urlParams = new URLSearchParams(window.location.search);
const productId = urlParams.get("productId");

if (!productId) {
    console.error("No product ID found in URL.");
} else {
    console.log("Editing product with ID:", productId);
    loadProductDetails(productId);
}

async function loadProductDetails(productId) {
    try {
        const productRef = doc(db, "Products", productId);
        const productSnap = await getDoc(productRef);

        if (productSnap.exists()) {
            const productData = productSnap.data();
            document.getElementById('prodName').value = productData.prodName || "";
            document.getElementById('prodDesc').value = productData.prodDesc || "";
            document.getElementById('catValue').value = productData.catValue || "";
            document.getElementById('typeValue').value = productData.typeValue || "";
            document.getElementById('prodPrice').value = productData.prodPrice || "";
            document.getElementById('quantity').value = productData.quantity || "";
            document.getElementById('isLimited').checked = productData.isLimited || false;
            document.getElementById('packValue').value = productData.packValue || "";
            document.getElementById('brand').value = productData.brand || "";

            const customCategoryInput = document.getElementById('customCategoryInput');
            if (productData.catValue === "Others" && productData.customCategory) {
                customCategoryInput.style.display = "inline-block";
                customCategoryInput.value = productData.customCategory || "";
            } else {
                customCategoryInput.style.display = "none";
            }
        } else {
            console.error("Product not found.");
        }
    } catch (error) {
        console.error("Error loading product details:", error.message);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const updateBtn = document.getElementById('updateProductBtn');
    const catValue = document.getElementById('catValue');
    const customCategoryInput = document.getElementById('customCategoryInput');

    if (catValue.value === "Others") {
        customCategoryInput.style.display = "inline-block";
    }

    catValue.addEventListener('change', function() {
        if (catValue.value === "Others") {
            customCategoryInput.style.display = "inline-block";
        } else {
            customCategoryInput.style.display = "none";
        }
    });

    if (updateBtn) {
        updateBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            const updatedProduct = {
                prodName: document.getElementById('prodName').value,
                prodDesc: document.getElementById('prodDesc').value,
                catValue: document.getElementById('catValue').value,
                typeValue: document.getElementById('typeValue').value,
                packValue: document.getElementById('packValue').value.trim(),
                brand: document.getElementById('brand').value.trim(),
                prodPrice: parseFloat(document.getElementById('prodPrice').value) || 0,
                priceYen: (parseFloat(document.getElementById('prodPrice').value) || 0) * 2.5,
                quantity: parseInt(document.getElementById('quantity').value) || 0,
                isLimited: document.getElementById('isLimited').checked,
            };

            if (catValue.value === "Others") {
                updatedProduct.customCategory = customCategoryInput.value.trim();
            } else {
                updatedProduct.customCategory = "";
            }

            console.log("Updating product data:", updatedProduct);

            try {
                const productRef = doc(db, "Products", productId);
                await updateDoc(productRef, updatedProduct);
                document.getElementById('successMessage').style.display = "block";
                document.getElementById('errorMessage').style.display = "none";
            } catch (error) {
                console.error("Error updating product:", error);
                document.getElementById('errorMessage').style.display = "block";
                document.getElementById('successMessage').style.display = "none";
            }
        });
    } else {
        console.error('Update button not found!');
    }
});
