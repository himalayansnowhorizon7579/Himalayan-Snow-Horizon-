import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, setDoc, onSnapshot, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const PUBLIC_FIREBASE_CONFIG = {
    apiKey: "AIzaSyAhQfX42_nx7fkBQHVtEvHHfdZBxC-fqLY",
    authDomain: "himalayansnowhorizon.firebaseapp.com",
    projectId: "himalayansnowhorizon",
    storageBucket: "himalayansnowhorizon.firebasestorage.app",
    messagingSenderId: "698087818423",
    appId: "1:698087818423:web:64c34e02e00dace4317932",
    measurementId: "G-DJX7R8VX8Z"
};

let authenticatedUser = null;
let reviewsColRef = null;
let checklistDocRef = null;

export async function initFirestoreSync({ onReviewsUpdate, onChecklistUpdate }) {
    try {
        const rawCfg = (typeof __firebase_config !== "undefined" && __firebase_config) ? __firebase_config : PUBLIC_FIREBASE_CONFIG;
        const firebaseConfig = typeof rawCfg === "string" ? JSON.parse(rawCfg) : rawCfg;
        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getFirestore(app);
        const appId = typeof __app_id !== "undefined" ? __app_id : "himalayan-snow-horizon";

        if (typeof __initial_auth_token !== "undefined" && __initial_auth_token) {
            const cred = await signInWithCustomToken(auth, __initial_auth_token);
            authenticatedUser = cred.user;
        } else {
            const cred = await signInAnonymously(auth);
            authenticatedUser = cred.user;
        }

        reviewsColRef = collection(db, "artifacts", appId, "public", "data", "reviews");
        onSnapshot(reviewsColRef, (snap) => {
            const items = [];
            snap.forEach((d) => { const data = d.data(); if (data && data.name && data.comment) items.push({ id: d.id, ...data }); });
            if (typeof onReviewsUpdate === "function") onReviewsUpdate(items);
        }, (err) => console.error("Firestore reviews error:", err));

        if (authenticatedUser) {
            checklistDocRef = doc(db, "artifacts", appId, "users", authenticatedUser.uid, "gearChecklist", "state");
            onSnapshot(checklistDocRef, (snap) => {
                const ids = (snap.exists() && Array.isArray(snap.data()?.checkedIds)) ? snap.data().checkedIds : [];
                if (typeof onChecklistUpdate === "function") onChecklistUpdate(ids);
            }, (err) => console.error("Firestore checklist error:", err));
        }
    } catch (err) {
        console.error("Firebase init notice:", err);
    }
}

export async function submitReviewToFirestore({ name, from, rating, comment }) {
    if (!authenticatedUser || !reviewsColRef) return false;
    await addDoc(reviewsColRef, { name, from, rating, comment, createdAtMs: Date.now(), createdAt: serverTimestamp(), uid: authenticatedUser.uid });
    return true;
}

export async function saveGearChecklistToFirestore(ids) {
    if (!authenticatedUser || !checklistDocRef) return false;
    await setDoc(checklistDocRef, { checkedIds: ids, updatedAtMs: Date.now() }, { merge: true });
    return true;
}
