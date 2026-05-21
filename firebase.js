// ═══════════════════════════════════════════════════════════════════
//  🔥 CONFIGURATION FIREBASE — VERSION ÉPURÉE (sans FCM, sans audio/vidéo)
// ═══════════════════════════════════════════════════════════════════
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, set, get, update, remove, push, onValue, off, onChildAdded, onChildRemoved, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const firebaseConfig = {
  apiKey:            "AIzaSyB-reCySZSqj7rKnORT_FFzjo_7OH1w8Qg",
  authDomain:        "suivi-gestion-gsm.firebaseapp.com",
  databaseURL:       "https://suivi-gestion-gsm-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:         "suivi-gestion-gsm",
  storageBucket:     "suivi-gestion-gsm.firebasestorage.app",
  messagingSenderId: "91432318415",
  appId:             "1:91432318415:web:8be8ad7cea6ca7e4bbceba"
};

const app = initializeApp(firebaseConfig);
const db  = getDatabase(app);

window.FB = { db, ref, set, get, update, remove, push, onValue, off, onChildAdded, onChildRemoved, serverTimestamp };

window.FB_READY = true;
// Dispatch immédiat + relance après 300ms et 1s pour couvrir les cas de timing lent
function _dispatchFBReady() {
  document.dispatchEvent(new Event('firebase-ready'));
}
_dispatchFBReady();
setTimeout(_dispatchFBReady, 300);
setTimeout(_dispatchFBReady, 1000);
