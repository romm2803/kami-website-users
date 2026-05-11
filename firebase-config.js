import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, collection } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js"; // ✅ Import collection

const firebaseConfig = {
    apiKey: "AIzaSyCqbQV3olBCpcJi4GMuTNdsDi4BxwsGRC8",
    authDomain: "kami-system.firebaseapp.com",
    projectId: "kami-system",
    storageBucket: "kami-system.appspot.com",
    messagingSenderId: "876550192385",
    appId: "1:876550192385:web:312d574a073e98ae0a2f00",
    measurementId: "G-2XY947PY3V"
};

// ✅ Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);  // ✅ Ensure Firestore is initialized


export { auth, db, app };
