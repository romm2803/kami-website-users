import { auth, db } from "./firebase-config.js";
import { doc, updateDoc, arrayUnion, onSnapshot, getDoc, Timestamp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

document.addEventListener("DOMContentLoaded", async function () {
    const messageButton = document.createElement("div");
    messageButton.id = "messageButton";
    messageButton.className = "message-button";
    messageButton.innerHTML = "💬";
    document.body.appendChild(messageButton);

    const messagePopup = document.createElement("div");
    messagePopup.id = "messagePopup";
    messagePopup.className = "message-popup";
    messagePopup.innerHTML = `
        <div class="popup-header">
            <span>Messages</span>
            <button id="closePopup">&times;</button>
        </div>
        <div class="popup-content">
            <div id="messagesContainer"></div>
            <div class="message-input">
                <input type="text" id="messageInput" placeholder="Enter Message...">
                <button id="sendMessage">➤</button>
            </div>
        </div>
    `;
    document.body.appendChild(messagePopup);

    const messagesContainer = document.getElementById("messagesContainer");
    const messageInput = document.getElementById("messageInput");
    const sendMessageBtn = document.getElementById("sendMessage");

    let userID = null;

    // 🔥 Helper function to get the current logged-in user
    function getSessionUser() {
        return new Promise((resolve) => {
            onAuthStateChanged(auth, (user) => {
                resolve(user ? user.uid : null);
            });
        });
    }

    userID = await getSessionUser();

    if (userID) {
        const userRef = doc(db, "Users", userID);

        // 🕒 Convert mixed timestamp formats to Date objects
        function convertTimestamp(timestamp) {
            if (timestamp instanceof Timestamp) {
                return new Date(timestamp.toMillis());
            } else if (typeof timestamp === "string") {
                return new Date(timestamp);
            } else if (timestamp?.seconds) {
                return new Date(timestamp.seconds * 1000);
            } else {
                return new Date();
            }
        }

        // 🔥 Display messages without timestamps
        function updateMessages(messages) {
            console.log("🔍 Fetched Messages:", messages);

            // Sort messages by timestamp
            messages.sort((a, b) => {
                const timeA = convertTimestamp(a.timestamp).getTime();
                const timeB = convertTimestamp(b.timestamp).getTime();
                return timeA - timeB;  
            });

            // Display messages without timestamps
            messagesContainer.innerHTML = messages
                .map(msg => `
                    <div class="${msg.sender === "user" ? "user-message" : "admin-message"}">
                        <strong>${msg.sender === "user" ? "You" : "Admin"}:</strong> ${msg.message}
                    </div>
                `)
                .join("");

            // Auto-scroll to the bottom
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }

        // 🛠️ Fetch messages from Firestore
        async function fetchMessages() {
            try {
                const userSnap = await getDoc(userRef);
                if (userSnap.exists()) {
                    let messages = userSnap.data().inbox || [];
                    updateMessages(messages);
                } else {
                    console.log("⚠️ No messages found.");
                    updateMessages([]);
                }
            } catch (error) {
                console.error("❌ Error fetching messages:", error);
            }
        }

        // Listen for real-time updates
        onSnapshot(userRef, (snapshot) => {
            if (snapshot.exists()) {
                let messages = snapshot.data().inbox || [];
                console.log("📡 Real-time Update:", messages);
                updateMessages(messages);
            }
        });

        fetchMessages(); // Initial load

        // ✉️ Send message functionality
        sendMessageBtn.addEventListener("click", async () => {
            if (!messageInput.value.trim() || !userID) return;

            const newMessage = {
                sender: "user",
                message: messageInput.value.trim(),
                timestamp: Timestamp.now(), // ✅ Use Firestore Timestamp for accuracy
            };

            try {
                await updateDoc(userRef, {
                    inbox: arrayUnion(newMessage), // Append new message
                });

                messageInput.value = "";
            } catch (error) {
                console.error("❌ Error sending message:", error);
            }
        });
    }

    // 📩 Popup open/close behavior
    messageButton.addEventListener("click", function () {
        messagePopup.style.bottom = "0";
        messageButton.style.display = "none";
    });

    document.getElementById("closePopup").addEventListener("click", function () {
        messagePopup.style.bottom = "-100%";
        messageButton.style.display = "flex";
    });
});
