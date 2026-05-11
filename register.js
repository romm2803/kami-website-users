import { getAuth, createUserWithEmailAndPassword, sendEmailVerification, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDocs, collection, query, where } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { app } from "./firebase-config.js";

const auth = getAuth(app);
const db = getFirestore(app);

async function isEmailRegistered(email) {
    const usersRef = collection(db, "Users");
    const q = query(usersRef, where("email", "==", email));
    const querySnapshot = await getDocs(q);
    return !querySnapshot.empty;
}

document.getElementById("register-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const userData = {
        fullName: document.getElementById("fullName").value.trim(),
        email: document.getElementById("email").value.trim(),
        userName: document.getElementById("userName").value.trim(),
        phoneNumber: document.getElementById("phoneNumber").value.trim(),
        address: [
            document.getElementById("address").value.trim(),
        ],
        password: document.getElementById("password").value,
        confPassword: document.getElementById("confirmPassword").value
    };

    if (!validation(userData.fullName, userData.email, userData.userName, userData.password, userData.confPassword, userData.phoneNumber, userData.address)) {
        return;
    }

    showTermsPopup(userData);
});

function showTermsPopup(userData) {
    const popup = document.createElement("div");
    popup.classList.add("popup-overlay");
    popup.innerHTML = `
        <div class="popup-content">
            <h2>Terms of Agreement</h2>
            <div class="popup-text">
                <p>
                    <strong>Welcome to Kami chuchu and collectibles!</strong><br><br>
                    By registering an account on our platform, you agree to comply with and be bound by the following Terms of Agreement.
                    <br><br>
                    <strong>Eligibility</strong><br>
                    You must be at least 18 years old or have parental/guardian consent to register and use our platform.
                    You agree to provide accurate and complete information during the registration process.
                    <br><br>
                    <strong>Account Security</strong><br>
                    You are responsible for maintaining the confidentiality of your account credentials.
                    <br><br>
                    <strong>Purchases and Transactions</strong><br>
                    By placing an order, you agree to our pricing, payment, and transaction policies.
                    Users are solely responsible for arranging the delivery or pickup of their orders.
                    The client does not handle order booking, and all logistics must be managed by the user.
                    We are not responsible for delays, damages, or issues caused by third-party shipping services.
                </p>
            </div>
            <button id="continue-btn" class="btn btn-success">Continue</button>
        </div>
    `;
    document.body.appendChild(popup);

    document.getElementById("continue-btn").addEventListener("click", async () => {
        document.body.removeChild(popup);

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, userData.email, userData.password);
            const user = userCredential.user;

            // Store user data in localStorage
            localStorage.setItem("pendingUser", JSON.stringify(userData));

            // Send verification email
            await sendEmailVerification(user);
            alert("Verification email sent! Please check your inbox.");

            // Sign out the user
            await signOut(auth);

            // Redirect to login page
            window.location.href = "login.html";
        } catch (error) {
            console.error("Error during registration:", error);
            alert(`Error: ${error.message}`);
        }
    });
}

const validation = (fullName, email, userName, password, confPassword, phoneNumber, address) => {
    const charsRegex = /[^A-Za-z\s]/;
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const allowedDomains = ['@gmail.com', '@yahoo.com'];
    const isValidEmail = allowedDomains.some(domain => email.endsWith(domain));

    if (charsRegex.test(fullName)) {
        alert("Names cannot have numbers!");
        return false;
    }
    if (fullName.length <= 3) {
        alert("Name is too short.");
        return false;
    }
    if (email.includes(" ")) {
        alert("Emails cannot have spaces.");
        return false;
    }
    if (!emailRegex.test(email)) {
        alert("Invalid Email format!");
        return false;
    }
    if (!isValidEmail) {
        alert("Invalid Email Domain! Use Gmail or Yahoo.");
        return false;
    }

    const fields = [
        { value: email, name: "Email Address" },
        { value: userName, name: "Username" },
        { value: password, name: "Password" },
        { value: fullName, name: "Full Name" },
        { value: phoneNumber, name: "Phone Number" }
    ];

    for (const field of fields) {
        if (!field.value || field.value.length === 0) {
            alert(`Please enter your ${field.name}.`);
            return false;
        }
    }

    if (userName.length <= 3) {
        alert("Username is too short (Minimum of 4 characters).");
        return false;
    } else if (/\s/.test(userName)) {
        alert("Username cannot contain spaces.");
        return false;
    } else if (/[^A-Za-z0-9_]/.test(userName)) {
        alert("Username can only contain letters, numbers, and underscores.");
        return false;
    }

    if (password !== confPassword) {
        alert("Passwords do not match!");
        return false;
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[a-z]).+$/;
    if (!passwordRegex.test(password)) {
        alert("Password must contain at least one uppercase letter, one lowercase letter, and one number!");
        return false;
    }
    if (password.length < 8) {
        alert("Password too short (minimum 8 characters).");
        return false;
    }

    const phoneRegex = /^(09|\+639)\d{9}$/;
    if (phoneNumber.length !== 11) {
        alert("Phone number must be 11 digits long.");
        return false;
    }
    if (!phoneRegex.test(phoneNumber)) {
        alert("Invalid phone number format.");
        return false;
    }

    // Validate address array
    if (!Array.isArray(address) || address.some(addr => typeof addr !== 'string' || addr.trim() === "")) {
        alert("Invalid address format.");
        return false;
    }

    console.log("Validation successful:", email);
    return true;
};
