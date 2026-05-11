import { auth, db } from './firebase-config.js';  
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";  
import { doc, getDoc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";  

// Sidebar navigation
const profileLink = document.getElementById('profile-link');
const addressesLink = document.getElementById('addresses-link');
const content = document.getElementById('content');

//  Add the logout button to the page
const logoutButton = document.createElement('button');
logoutButton.id = 'logout-btn';
logoutButton.textContent = 'Logout';
document.body.appendChild(logoutButton);

//  Logout button style
const style = document.createElement('style');
style.textContent = `
    #logout-btn {
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 12px 25px;
        font-size: 16px;
        color: white;
        background: red;
        border: none;
        border-radius: 5px;
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
        cursor: pointer;
        z-index: 1000;
        transition: background 0.3s ease;
    }
    #logout-btn:hover {
        background: darkred;
    }
`;
document.head.appendChild(style);

let currentUser = null;

onAuthStateChanged(auth, async (user) => {
    if (user) {
        console.log('User logged in:', user.uid);
        currentUser = user;

        displayWelcomeMessage();
        profileLink.addEventListener('click', () => loadUserProfile(currentUser));
        addressesLink.addEventListener('click', () => loadUserAddresses(currentUser));

        //  Show logout button when user is logged in
        logoutButton.style.display = 'block';

        //  Logout button event listener
        logoutButton.addEventListener('click', async () => {
            if (confirm("Are you sure you want to logout?")) {
                try {
                    await signOut(auth);
                    alert("Logged out successfully!");
                    window.location.href = "login.html";  // Redirect to login page
                } catch (error) {
                    console.error("Error logging out:", error);
                    alert("Failed to logout. Please try again.");
                }
            }
        });

    } else {
        console.log('No user logged in');
        currentUser = null;
        content.innerHTML = `<p>Please log in to view your account.</p>`;

        //  Hide the logout button when no user is logged in
        logoutButton.style.display = 'none';
    }
});

//  Display welcome message
function displayWelcomeMessage() {
    content.innerHTML = `
        <h2>Welcome to Your Account</h2>
        <p>Select an option from the sidebar to view your profile, addresses, or check out your recent purchases.</p>
    `;
}

//  Load and display the user's profile with Edit buttons
async function loadUserProfile(user) {
    content.innerHTML = `<h2>Loading profile...</h2>`;

    if (!user) {
        content.innerHTML = `<p>No user logged in.</p>`;
        return;
    }

    const userRef = doc(db, 'Users', user.uid);

    try {
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
            const userData = userSnap.data();

            //  Create profile section with buttons at the end of each field
            content.innerHTML = `
                <h2>Profile Information</h2>
                <div class="profile-section">
                    <div class="profile-item">
                        <label>Full Name:</label>
                        <div class="field-container">
                            <span>${userData.fullName || ''}</span>
                            <button class="edit-btn" data-field="fullName">
                                <i class="fas fa-pencil-alt"></i> Edit
                            </button>
                        </div>
                    </div>
                    <div class="profile-item">
                        <label>Username:</label>
                        <div class="field-container">
                            <span>${userData.userName || ''}</span>
                            <button class="edit-btn" data-field="userName">
                                <i class="fas fa-pencil-alt"></i> Edit
                            </button>
                        </div>
                    </div>
                    <div class="profile-item">
                        <label>Email:</label>
                        <div class="field-container">
                            <span>${userData.email || ''}</span>
                            <button class="edit-btn" data-field="email">
                                <i class="fas fa-pencil-alt"></i> Edit
                            </button>
                        </div>
                    </div>
                    <div class="profile-item">
                        <label>Phone Number:</label>
                        <div class="field-container">
                            <span>${userData.phoneNumber || ''}</span>
                            <button class="edit-btn" data-field="phoneNumber">
                                <i class="fas fa-pencil-alt"></i> Edit
                            </button>
                        </div>
                    </div>
                </div>
            `;

            //  Event delegation for dynamically added edit buttons
            const profileSection = document.querySelector('.profile-section');

            profileSection.addEventListener('click', (e) => {
                if (e.target.classList.contains('edit-btn') || e.target.closest('.edit-btn')) {
                    const field = e.target.closest('.edit-btn').getAttribute('data-field');
                    showEditProfilePopup(userRef, userData, field);
                }
            });

        } else {
            content.innerHTML = `<p>No user data found.</p>`;
        }
    } catch (error) {
        console.error('Error fetching profile:', error);
        content.innerHTML = `<p>Error loading profile. Please try again later.</p>`;
    }
}

//  Show Edit Profile popup
function showEditProfilePopup(userRef, userData, field) {
    const currentValue = userData[field] || '';

    const popup = document.createElement('div');
    popup.classList.add('popup');
    popup.innerHTML = `
        <div class="popup-content">
            <h3>Edit ${field.charAt(0).toUpperCase() + field.slice(1)}</h3>
            <input type="text" id="edit-profile-input" value="${currentValue}" />
            <div class="popup-buttons">
                <button id="cancel-edit-btn">Cancel</button>
                <button id="save-edit-btn">Save</button>
            </div>
        </div>
    `;

    document.body.appendChild(popup);

    //  Close popup on cancel
    document.getElementById('cancel-edit-btn').addEventListener('click', () => {
        document.body.removeChild(popup);
    });

    //  Save the edited field
    document.getElementById('save-edit-btn').addEventListener('click', async () => {
        const newValue = document.getElementById('edit-profile-input').value.trim();

        if (newValue) {
            try {
                await updateDoc(userRef, { [field]: newValue });
                alert(`${field.charAt(0).toUpperCase() + field.slice(1)} updated successfully!`);
                document.body.removeChild(popup);

                //  Reload profile
                loadUserProfile(currentUser);

            } catch (error) {
                console.error(`Error updating ${field}:`, error);
                alert(`Failed to update ${field}.`);
            }
        } else {
            alert('Please enter a valid value.');
        }
    });
}

//  Load and display the user's addresses with the same design as the profile section
async function loadUserAddresses(user) {
    content.innerHTML = `<h2>Loading addresses...</h2>`;

    if (!user) {
        content.innerHTML = `<p>No user logged in.</p>`;
        return;
    }

    const userRef = doc(db, 'Users', user.uid);

    try {
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
            const userData = userSnap.data();
            const addresses = userData.address || [];

            content.innerHTML = `
                <h2>Addresses</h2>
                <div class="address-section">
                    ${addresses.length > 0
                        ? addresses.map((addr, index) => `
                            <div class="profile-item">
                                <label>Address ${index + 1}</label>
                                <div class="field-container">
                                    <span>${addr}</span>
                                    <button class="edit-btn" data-index="${index}">
                                        <i class="fas fa-pencil-alt"></i> Edit
                                    </button>
                                </div>
                            </div>
                        `).join('')
                        : '<p>No addresses found.</p>'
                    }
                </div>
                <button id="add-address-btn" class="add-btn">+ Add Address</button>
            `;

            //  Event delegation for dynamically added edit buttons
            const addressSection = document.querySelector('.address-section');

            addressSection.addEventListener('click', (e) => {
                if (e.target.classList.contains('edit-btn') || e.target.closest('.edit-btn')) {
                    const index = e.target.closest('.edit-btn').getAttribute('data-index');
                    showEditAddressPopup(userRef, addresses, index);
                }
            });

            //  Add event listener for "Add Address" button
            document.getElementById('add-address-btn').addEventListener('click', () => {
                showAddAddressPopup(userRef);
            });

        } else {
            content.innerHTML = `<p>No user data found.</p>`;
        }
    } catch (error) {
        console.error('Error fetching addresses:', error);
        content.innerHTML = `<p>Error loading addresses. Please try again later.</p>`;
    }
}

//  Show Add Address popup
function showAddAddressPopup(userRef) {
    const popup = document.createElement('div');
    popup.classList.add('popup');
    popup.innerHTML = `
        <div class="popup-content">
            <h3>Add Address</h3>
            <input type="text" id="new-address-input" placeholder="Enter new address" />
            <div class="popup-buttons">
                <button id="cancel-add-btn">Cancel</button>
                <button id="save-add-btn">Save</button>
            </div>
        </div>
    `;

    document.body.appendChild(popup);

    //  Close popup on cancel
    document.getElementById('cancel-add-btn').addEventListener('click', () => {
        document.body.removeChild(popup);
    });

    //  Save the new address
    document.getElementById('save-add-btn').addEventListener('click', async () => {
        const newAddress = document.getElementById('new-address-input').value.trim();

        if (newAddress) {
            try {
                await updateDoc(userRef, {
                    address: arrayUnion(newAddress)
                });

                alert('Address added successfully!');
                document.body.removeChild(popup);

                //  Reload addresses
                loadUserAddresses(currentUser);

            } catch (error) {
                console.error('Error adding address:', error);
                alert('Failed to add address.');
            }
        } else {
            alert('Please enter a valid address.');
        }
    });
}


//  Show Edit Address popup
function showEditAddressPopup(userRef, addresses, index) {
    const currentAddress = addresses[index];

    const popup = document.createElement('div');
    popup.classList.add('popup');
    popup.innerHTML = `
        <div class="popup-content">
            <h3>Edit Address</h3>
            <input type="text" id="edit-address-input" value="${currentAddress}" />
            <div class="popup-buttons">
                <button id="cancel-edit-btn">Cancel</button>
                <button id="save-edit-btn">Save</button>
            </div>
        </div>
    `;

    document.body.appendChild(popup);

    document.getElementById('cancel-edit-btn').addEventListener('click', () => {
        document.body.removeChild(popup);
    });

    document.getElementById('save-edit-btn').addEventListener('click', async () => {
        const editedAddress = document.getElementById('edit-address-input').value.trim();

        if (editedAddress) {
            addresses[index] = editedAddress;
            await updateDoc(userRef, { address: addresses });
            alert('Address updated successfully!');
            document.body.removeChild(popup);
            loadUserAddresses(currentUser);
        }
    });
}
