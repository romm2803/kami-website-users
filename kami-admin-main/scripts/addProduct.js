import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.0.0/+esm';
import { setDoc, doc, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/11.3.0/firebase-firestore.js";
import { db } from "../configs/firebaseConfigs.js";

// Supabase Configuration
const supabaseUrl = "https://kvzufgklxexzgfzgvwpy.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2enVmZ2tseGV4emdmemd2d3B5Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0MzQzODQzNSwiZXhwIjoyMDU5MDE0NDM1fQ.gOiNihvo09PUpZYQUOXFhtVilTyPd6ruFy6vCFWe6uY"; // Replace with your actual anon key
const supabase = createClient(supabaseUrl, supabaseKey);

// Upload Multiple Images to Supabase
const uploadImagesToSupabase = async (files) => {
    const imageUrls = [];

    // Ensure that there are files to upload
    if (files.length === 0) {
        console.error("No files selected for upload.");
        return null;
    }

    // Loop through the files and upload each one
    for (const file of files) {
        const fileName = `${Date.now()}-${file.name}`;
        
        // Upload the file to Supabase storage
        const { data, error } = await supabase.storage.from("prod-images").upload(fileName, file);

        if (error) {
            console.error(`Image upload failed for ${file.name}: ${error.message}`);
            return null;  // Return null if any file upload fails
        }

        // If upload is successful, push the image URL to the array
        const imageUrl = `${supabaseUrl}/storage/v1/object/public/prod-images/${fileName}`;
        imageUrls.push(imageUrl);
    }

    return imageUrls;
};


// Add Product to Firestore
const addToDatabase = async (prodName, prodDesc, prodPrice, catValue, typeValue, packValue, brand, priceYen, isLimited, quantity, purchases, likes, imageUrls) => {
    console.log("Adding to database...");
    try {
        const productsRef = collection(db, "Products");
        const q = query(productsRef, where("prodName", "==", prodName));
        const prodSnapshot = await getDocs(q);

        if (!prodSnapshot.empty) {
            console.log("Product exists");
            alert("Product already exists!");
            return false;
        }

        const productRef = doc(productsRef);
        await setDoc(productRef, {
            prodName,
            prodDesc,
            prodPrice,
            catValue,
            typeValue,
            packValue, // New field for pack type
            brand,     // New field for brand
            priceYen,
            isLimited,
            quantity,
            purchases,
            likes,
            images: imageUrls, 
            createdAt: new Date(),
        });

        console.log("Stored:", prodName);
        return true;
    } catch (error) {
        console.error("Error adding product:", error.message);
        return false;
    }
};

// Handle category change
document.getElementById('catValue').addEventListener('change', function() {
    const customCategoryInput = document.getElementById('customCategoryInput');
    customCategoryInput.style.display = this.value === "Others" ? "inline-block" : "none";
});
// Function to fetch the exchange rate from PHP to JPY using the provided API key
const fetchExchangeRate = async () => {
    const apiKey = 'eb2a0d53858c2d21a3ed0e35';  // Your API key
    const url = `https://v6.exchangerate-api.com/v6/${apiKey}/latest/PHP`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Error fetching exchange rate: ${response.status}`);
        }

        const data = await response.json();
        if (data.result !== 'success') {
            throw new Error('Failed to fetch exchange rate data');
        }

        // Return the exchange rate for JPY
        return data.conversion_rates.JPY;
    } catch (error) {
        console.error(error);
        return null;  // Return null if there was an error fetching the exchange rate
    }
};

// Standalone function to convert PHP to JPY (Yen)
const convertPhpToYen = async (prodPrice) => {
    const exchangeRate = await fetchExchangeRate();

    if (exchangeRate) {
        // Convert the product price from PHP to JPY
        const priceYen = (prodPrice * exchangeRate).toFixed(2);
        console.log(`Converted Price: ¥${priceYen}`);  // Log the converted price
        return priceYen;  // Return the converted price
    } else {
        console.error('Conversion failed: Could not fetch exchange rate.');
        return null;  // Return null if exchange rate couldn't be fetched
    }
};

// Handle confirm button click
document.getElementById('addProductBtn').addEventListener('click', async function () {
    const prodName = document.getElementById('prodName').value;
    const prodDesc = document.getElementById('prodDesc').value;
    let catValue = document.getElementById('catValue').value;
    const typeValue = document.getElementById('typeValue').value;
    const packValue = document.getElementById('packValue').value; // New field for pack type
    const brand = document.getElementById('brand').value;         // New field for brand
    const prodPrice = parseFloat(document.getElementById('prodPrice').value);
    
    console.log("Product price in PHP:", prodPrice);
    
    try {
        // Fetch and wait for the price in Yen
        const priceYen = await convertPhpToYen(prodPrice);
        if (priceYen) {
            console.log(`The product price in Yen is: ¥${priceYen}`);
        } else {
            console.error("Failed to convert PHP to Yen.");
            return; // Exit if conversion fails
        }

        const isLimited = document.getElementById('isLimited').checked;
        const quantity = parseInt(document.getElementById('quantity').value);
        let likes = 0;
        let purchases = 0;

        // Collect all the selected files from the dynamically added inputs
        const imageFiles = [];
        document.querySelectorAll('.image-input').forEach(input => {
            if (input.files.length > 0) {
                imageFiles.push(...input.files); // Add the files of each input to the array
            }
        });

        console.log("Selected image files:", imageFiles);

        if (catValue === "Others") {
            catValue = document.getElementById('customCategoryInput').value.trim();
            if (!catValue) {
                document.getElementById('errorMessage').innerText = "Please enter a category name!";
                document.getElementById('errorMessage').style.display = 'block';
                return;
            }
        }

        if (!prodName || !prodDesc || !catValue || !typeValue || !prodPrice || imageFiles.length === 0 || !packValue || !brand) {
            console.error("Missing fields:", { prodName, prodDesc, catValue, typeValue, prodPrice, imageFiles, packValue, brand });
            document.getElementById('errorMessage').innerText = "All fields are required, including at least one image!";
            document.getElementById('errorMessage').style.display = 'block';
            return;
        }

        document.getElementById('errorMessage').style.display = 'none';

        try {
            console.log("Uploading images to Supabase...");
            const imageUrls = await uploadImagesToSupabase(imageFiles);
            
            if (!imageUrls) throw new Error("Image upload failed!");

            console.log("Images uploaded successfully. URLs:", imageUrls);

            const success = await addToDatabase(prodName, prodDesc, prodPrice, catValue, typeValue, packValue, brand, priceYen, isLimited, quantity, purchases, likes, imageUrls);

            if (success) {
                console.log("Product added successfully to database.");
                document.getElementById('successMessage').innerText = "Product added successfully!";
                document.getElementById('successMessage').style.display = 'block';
            } else {
                throw new Error("Database insertion failed.");
            }
        } catch (error) {
            console.error("Error during product addition:", error);
            document.getElementById('errorMessage').innerText = "Image upload failed!";
            document.getElementById('errorMessage').style.display = 'block';
        }
    } catch (error) {
        console.error("Error during price conversion:", error);
        document.getElementById('errorMessage').innerText = "Price conversion failed!";
        document.getElementById('errorMessage').style.display = 'block';
    }
});



// Handle image preview dynamically for each input
document.getElementById('imageInputs').addEventListener('change', function (event) {
    if (event.target && event.target.classList.contains('image-input')) {
        handleFileSelect(event);
    }
});

// Handle adding additional images dynamically
document.getElementById('addImageBtn').addEventListener('click', function () {
    const newFileInput = document.createElement('input');
    newFileInput.type = 'file';
    newFileInput.classList.add('form-control', 'mb-2', 'image-input');
    newFileInput.accept = 'image/*';

    // Append new input to the image input container
    document.getElementById('imageInputs').appendChild(newFileInput);
});

// Image Preview: Function to display selected images
function handleFileSelect(event) {
    const files = event.target.files;
    const previewContainer = document.getElementById('imagePreview');
    
    console.log('Files selected:', files);  // Log the entire FileList object
    console.log('Number of files selected:', files.length);  // Log the number of files selected

    // Loop through selected files and create thumbnails for each
    Array.from(files).forEach(function (file) {
        const reader = new FileReader();
        reader.onload = function (e) {
            const imgElement = document.createElement('img');
            imgElement.src = e.target.result;
            imgElement.classList.add('img-thumbnail', 'm-2');
            imgElement.style.maxWidth = '100px';
            imgElement.style.maxHeight = '100px';
            previewContainer.appendChild(imgElement);
        };
        reader.readAsDataURL(file);  // Read the file as a data URL (image preview)
    });
}

export { addToDatabase };
