// js/firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCSSD-wqnWvqN9gqfu-1t-mfgs4rcMEpMI",
  authDomain: "amar-diary-55307.firebaseapp.com",
  projectId: "amar-diary-55307",
  storageBucket: "amar-diary-55307.firebasestorage.app",
  messagingSenderId: "555268945614",
  appId: "1:555268945614:web:eb2de0509ee0539dd8029f",
  measurementId: "G-QKP91G20WE"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
