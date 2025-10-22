import { initializeApp, getApps, getApp } from "firebase/app";
import { initializeFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCSOEV6VRor2hBtVKjLoURXNSwlcPSWUy",
  authDomain: "mega-lab-16e18.firebaseapp.com",
  projectId: "mega-lab-16e18",
  storageBucket: "mega-lab-16e18.appspot.com",
  messagingSenderId: "321726918611",
  appId: "1:321726918611:web:c652a276f6fa959ff80926",
  measurementId: "G-QV0XH8E215",
};

// Safe init
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// ✅ Force Long Polling
const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
  useFetchStreams: false, // optional
});

export { db };