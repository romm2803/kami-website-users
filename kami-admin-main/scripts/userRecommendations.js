import { db } from "../configs/firebaseConfigs.js";
import { collection, getDocs, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.3.0/firebase-firestore.js";

// No need to import createClient since it's available globally via the script tag in your HTML

document.addEventListener("DOMContentLoaded", async function () {
    async function fetchTopLikedProducts() {
        try {
            const productsRef = collection(db, "Products");
            const q = query(productsRef, orderBy("likes", "desc"), limit(5));
            const querySnapshot = await getDocs(q);

            const recommendations = [];
            querySnapshot.forEach((doc) => {
                const data = doc.data();
                
                // Prioritize Supabase image, then fallback to Firestore imageBase64 or a default image
                let imageUrl = data.supabaseImageUrl || data.imageBase64 || "../assets/kami-logo.png";

                // If Supabase image is not provided, and Firestore images exist, construct the URL from Firestore
                if (!data.supabaseImageUrl && data.images && Array.isArray(data.images) && data.images.length > 0) {
                    const firstImage = data.images[0];
                    imageUrl = firstImage.startsWith("http")
                        ? firstImage
                        : `https://kvzufgklxexzgfzgvwpy.supabase.co/storage/v1/object/public/prod-images/${firstImage}`;
                }

                recommendations.push({
                    name: data.prodName || "Unknown",
                    image: imageUrl,
                    likes: data.likes || 0,
                });
            });

            console.log("Fetched Top Liked Products:", recommendations);
            displayTopLikedProducts(recommendations);
        } catch (error) {
            console.error("Error fetching top liked products:", error);
        }
    }

    function displayTopLikedProducts(products) {
        const container = document.getElementById("topLikedProducts");
        if (!container) {
            console.error("Top liked products container not found");
            return;
        }
        container.innerHTML = "";

        products.forEach((item) => {
            const productCard = document.createElement("div");
            productCard.className = "product-card";
            productCard.innerHTML = `
                <img src="${item.image}" alt="${item.name}">
                <h5>${item.name}</h5>
                <p>❤️ ${item.likes}</p>
            `;
            container.appendChild(productCard);
        });

        console.log(`Displayed ${products.length} top liked products`);
    }

    await fetchTopLikedProducts();
});
