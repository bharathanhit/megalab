 // FirestoreTest.jsx
import React, { useEffect } from "react";
import { db } from "./firebaseConfig";
import { collection, addDoc } from "firebase/firestore";

const FirestoreTest = () => {
  useEffect(() => {
    const test = async () => {
      try {
        const ref = await addDoc(collection(db, "testCollection"), { hello: "world" });
        console.log("✅ Firestore working, ID:", ref.id);
      } catch (err) {
        console.error("❌ Firestore failed:", err);
      }
    };
    test();
  }, []);
  return <div>Testing Firestore...</div>;
};
export default FirestoreTest;