import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.0.0/+esm';
import { db } from "../configs/firebaseConfigs.js";
import { collection, getDoc, setDoc, getDocs, doc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/11.3.0/firebase-firestore.js";


// Supabase Configuration
const supabaseUrl = "https://kvzufgklxexzgfzgvwpy.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2enVmZ2tseGV4emdmemd2d3B5Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0MzQzODQzNSwiZXhwIjoyMDU5MDE0NDM1fQ.gOiNihvo09PUpZYQUOXFhtVilTyPd6ruFy6vCFWe6uY"; // Replace with your actual anon key
const supabase = createClient(supabaseUrl, supabaseKey);

document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("totalProducts")) {
        updateDashboardStats();
    }
    if (document.getElementById("productList")) {
        fetchProducts();
        setupSorting();
    }

    // Ensure preview modal is hidden on page load
    const modal = document.getElementById("productPreviewModal");
    if (modal) modal.style.display = "none";
});

document.addEventListener("DOMContentLoaded", () => {
    window.closePreviewModal = function () {
        const modal = document.getElementById("productPreviewModal");
        if (modal) modal.style.display = "none";
    };
});

async function fetchProducts() {
    try {
        const querySnapshot = await getDocs(collection(db, "Products"));
        const products = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        if (!products.length) console.warn("No products found in Firestore.");

        const now = Date.now(); // Get current timestamp

        for (const product of products) {
            if (product.quantity === 0) {
                const outOfStockTime = product.outOfStockTime || now; // Use stored timestamp or set it now

                if (!product.outOfStockTime) {
                    await updateDoc(doc(db, "Products", product.id), { outOfStockTime: now });
                } else if (now - outOfStockTime >= 60000) { // 1 min = 60,000 ms
                    // Move product to Archived collection
                    await setDoc(doc(db, "Archived", product.id), { ...product, archivedAt: now });

                    // Delete product from Products collection
                    await deleteDoc(doc(db, "Products", product.id));

                    console.log(`Archived and deleted product: ${product.prodName} (Out of Stock for 1 min)`);
                }
            }
        }

        // Display products that are either in stock or not archived
        displayProducts(products.filter(product => product.quantity > 0 || !product.outOfStockTime));
        setupSearch(products);
    } catch (error) {
        console.error("Error fetching products:", error);
    }
}




async function updateDashboardStats() {
    try {
        const productSnapshot = await getDocs(collection(db, "Products"));
        let totalProducts = productSnapshot.docs.reduce((sum, doc) => sum + (Number(doc.data().quantity) || 0), 0);
        document.getElementById("totalProducts").textContent = totalProducts;

        document.getElementById("totalUsers").textContent = (await getDocs(collection(db, "Users"))).size;

        let totalOrders = 0;
        const orderCollections = ["toProcess", "toPrepare", "toShip"];
        for (const collectionName of orderCollections) {
            totalOrders += (await getDocs(collection(db, collectionName))).size;
        }

        const completedOrdersSnapshot = await getDocs(collection(db, "Completed"));
        let completedOrders = completedOrdersSnapshot.size;

        document.getElementById("totalOrders").textContent = totalOrders;
        document.getElementById("completedOrders").textContent = completedOrders;
    } catch (error) {
        console.error("Error updating dashboard stats:", error);
    }
}


async function updateRevenue(period) {
    try {
        const completedOrdersSnapshot = await getDocs(collection(db, "Completed"));
        const currentDate = new Date();
        const currentMonth = currentDate.getMonth() + 1;
        const currentYear = currentDate.getFullYear();
        let revenue = 0;
        let displayText = "";

        completedOrdersSnapshot.forEach(doc => {
            const orderData = doc.data();
            if (orderData.totalPrice) {
                let orderDate = null;

                // Check if createdAt exists and is a Firestore Timestamp
                if (orderData.createdAt?.toDate) {
                    orderDate = orderData.createdAt.toDate();
                } else if (orderData.createdAt) {
                    orderDate = new Date(orderData.createdAt);
                }

                if (orderDate) {
                    const orderMonth = orderDate.getMonth() + 1;
                    const orderYear = orderDate.getFullYear();
                    const orderDay = orderDate.getDate();
                    const orderWeek = Math.ceil(orderDay / 7); // Calculate the week of the month

                    if (period === "daily") {
                        // Always display today's date, even if there's no revenue
                        displayText = currentDate.toLocaleDateString();
                    
                        // Check if there is revenue for today
                        completedOrdersSnapshot.forEach(doc => {
                            const orderData = doc.data();
                            if (orderData.totalPrice) {
                                let orderDate = null;
                    
                                // Check if createdAt exists and is a Firestore Timestamp
                                if (orderData.createdAt?.toDate) {
                                    orderDate = orderData.createdAt.toDate();
                                } else if (orderData.createdAt) {
                                    orderDate = new Date(orderData.createdAt);
                                }
                    
                                if (orderDate) {
                                    // Compare the order date with today's date (year, month, and day)
                                    const isSameDay = orderDate.getFullYear() === currentDate.getFullYear() &&
                                                      orderDate.getMonth() === currentDate.getMonth() &&
                                                      orderDate.getDate() === currentDate.getDate();
                    
                                    if (isSameDay) {
                                        revenue += orderData.totalPrice;
                                    }
                                }
                            }
                        });
                    }                    
                    else if (period === "weekly" && orderYear === currentYear && orderMonth === currentMonth) {
                        const firstDayOfMonth = new Date(currentYear, currentMonth - 1, 1);
                        const currentWeek = Math.ceil((currentDate.getDate() - firstDayOfMonth.getDate() + 1) / 7);

                        if (orderWeek === currentWeek) {
                            revenue += orderData.totalPrice;
                            displayText = `${currentWeek}st week of ${currentDate.toLocaleString('default', { month: 'long' })}`;
                        }
                    } 
                    else if (period === "monthly" && orderMonth === currentMonth && orderYear === currentYear) {
                        revenue += orderData.totalPrice;
                        displayText = currentDate.toLocaleString('default', { month: 'long' }); // Display the month for monthly
                    }
                }
            }
        });

        // Update revenue display and period label
        document.getElementById("revenuePeriod").textContent = displayText;
        document.getElementById("revenueDisplay").textContent = `₱${revenue.toLocaleString()}`;
    } catch (error) {
        console.error("Error fetching revenue:", error);
    }
}

// Event listener for revenue selection change
document.getElementById("revenueSelect").addEventListener("change", (event) => {
    updateRevenue(event.target.value);
});

// Initial call to show monthly revenue by default
document.addEventListener("DOMContentLoaded", () => {
    updateRevenue("monthly"); // Show monthly revenue on load
});




function displayProducts(products) {
    const productList = document.getElementById("productList");
    if (!productList) return;

    productList.innerHTML = products.map(product => {
        const quantity = product.quantity || 0;
        const warningMessage = quantity === 0 ? `<span style="color: red; font-weight: bold;"> (Out of Stock!)</span>` : "";

        // Check for base64 image first, then local image, then use the image URL from Firestore
        let imageUrl = product.imageBase64 || product.localImage || "../assets/gianflex.png";

        // If no base64 or local image, check Firestore for the image URLs
        if (!product.imageBase64 && !product.localImage && product.images && Array.isArray(product.images) && product.images.length > 0) {
            // Use the first URL from the images field in Firestore
            imageUrl = product.images[0];  // Firestore already contains the full image URL
        }

        // For debugging: log the image URL to check if it's being fetched correctly

        return `
            <tr>
                <td><img src="${imageUrl}" alt="${product.prodName}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 5px;"></td>
                <td>${product.prodName || "N/A"}</td>
                <td>${product.catValue === "Others" ? product.customCategory || "Others" : product.catValue}</td>
                <td>${product.brand || "N/A"}</td>
                <td style="color: green;">₱${product.prodPrice || "0.00"}</td>
                <td>¥${product.priceYen || "0"}</td>
                <td>${quantity}${warningMessage}</td>
                <td>${product.likes || "0"}</td>
                <td>
                    <button class="preview-btn" data-id="${product.id}">Preview</button>
                    <button class="edit-btn" data-id="${product.id}">Edit</button>
                    <button class="delete-btn" data-id="${product.id}">Archive</button>
                </td>
            </tr>
        `;
    }).join("");

    setupDeleteButtons();
    setupEditButtons();
    setupPreviewButtons(products);
}




function setupDeleteButtons() {
    document.querySelectorAll(".delete-btn").forEach(button => {
        button.addEventListener("click", async (event) => {
            const productId = event.target.getAttribute("data-id");

            if (confirm("Are you sure you want to archive this product?")) {
                try {
                    const productRef = doc(db, "Products", productId);
                    const productSnap = await getDoc(productRef); // Use getDoc instead of getDocs

                    if (productSnap.exists()) {
                        const productData = productSnap.data();

                        // Move the product to the "Archived" collection
                        await setDoc(doc(db, "Archived", productId), productData);

                        // Delete from the original "Products" collection
                        await deleteDoc(productRef);

                        alert("Product archived successfully.");
                        fetchProducts(); // Refresh the product list
                    } else {
                        alert("Product not found.");
                    }
                } catch (error) {
                    console.error("Error archiving product:", error.message);
                }
            }
        });
    });
}


function setupEditButtons() {
    document.querySelectorAll(".edit-btn").forEach(button => {
        button.addEventListener("click", (event) => {
            const productId = event.target.getAttribute("data-id");
            window.location.href = `../general/editProduct.html?productId=${productId}`;
        });
    });
}

// Setup Preview Modal
function setupPreviewButtons(products) {
    const modal = document.getElementById("productPreviewModal");
    const previewImage = document.getElementById("previewImage");
    const previewName = document.getElementById("previewName");
    const previewCategory = document.getElementById("previewCategory");
    const previewBrand = document.getElementById("previewBrand");
    const previewPricePhp = document.getElementById("previewPricePhp");
    const previewPriceYen = document.getElementById("previewPriceYen");
    const previewStock = document.getElementById("previewStock");
    const previewLikes = document.getElementById("previewLikes");
    const prevButton = document.getElementById("prevImage");
    const nextButton = document.getElementById("nextImage");

    let currentImageIndex = 0;
    let imageUrls = [];

    document.querySelectorAll(".preview-btn").forEach(button => {
        button.addEventListener("click", (event) => {
            const productId = event.target.getAttribute("data-id");
            const product = products.find(p => p.id === productId);

            if (product) {
                previewName.textContent = product.prodName || "N/A";
                previewCategory.textContent = product.catValue || "N/A";
                previewBrand.textContent = product.brand || "N/A";
                previewPricePhp.textContent = `₱${product.prodPrice || "0.00"}`;
                previewPriceYen.textContent = `¥${product.priceYen || "0"}`;
                previewStock.textContent = product.quantity || "0";
                previewLikes.innerHTML = `❤️ ${product.likes || 0}`;

                // Load images
                imageUrls = product.images && Array.isArray(product.images) && product.images.length > 0 
                    ? product.images 
                    : [product.imageBase64 || product.localImage || "../assets/gianflex.png"];

                currentImageIndex = 0;
                updatePreviewImage();

                modal.style.display = "block";
            } else {
                console.error("Product not found for preview.");
            }
        });
    });

    // Function to update image display
    function updatePreviewImage() {
        if (imageUrls.length > 0) {
            previewImage.src = imageUrls[currentImageIndex];
        }

        prevButton.style.display = imageUrls.length > 1 ? "block" : "none";
        nextButton.style.display = imageUrls.length > 1 ? "block" : "none";
    }

    // Navigation buttons
    prevButton.addEventListener("click", () => {
        if (currentImageIndex > 0) {
            currentImageIndex--;
            updatePreviewImage();
        }
    });

    nextButton.addEventListener("click", () => {
        if (currentImageIndex < imageUrls.length - 1) {
            currentImageIndex++;
            updatePreviewImage();
        }
    });
}



// Close Preview Modal
window.closePreviewModal = function () {
    const modal = document.getElementById("productPreviewModal");
    if (modal) modal.style.display = "none";
};


// Ensure function is globally available
window.closePreviewModal = closePreviewModal;

// Close modal when clicking outside content or close button
document.addEventListener("click", (event) => {
    const modal = document.getElementById("productPreviewModal");
    const modalContent = modal?.querySelector(".product-modal-content");

    if (!modal || !modalContent) return; 

    if (
        event.target.classList.contains("product-close-btn") || 
        (event.target === modal && !modalContent.contains(event.target))
    ) {
        closePreviewModal();
    }
});


function setupSearch(products) {
    const searchInput = document.getElementById("productSearch");
    if (!searchInput) return;
    searchInput.addEventListener("input", (event) => {
        const query = event.target.value.toLowerCase();
        displayProducts(products.filter(product => product.prodName.toLowerCase().includes(query)));
    });
}

function setupSorting() {
    const sortSelect = document.getElementById("sortOptions");
    if (!sortSelect) return;
    sortSelect.addEventListener("change", async () => {
        const querySnapshot = await getDocs(collection(db, "Products"));
        let products = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        const sortBy = sortSelect.value;
        products.sort((a, b) => sortBy === "name-asc" ? a.prodName.localeCompare(b.prodName) : sortBy === "name-desc" ? b.prodName.localeCompare(a.prodName) : sortBy === "price-low-high" ? a.prodPrice - b.prodPrice : b.prodPrice - a.prodPrice);
        displayProducts(products);
    });
}