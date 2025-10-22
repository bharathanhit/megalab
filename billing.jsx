 // BillingSystem.jsx
import React, { useState, useRef, useEffect } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import JsBarcode from "jsbarcode";


import { db } from "./firebaseConfig";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { getApps } from "firebase/app";


import { db } from "./firebaseConfig";
import { collection, addDoc, updateDoc, doc, deleteDoc, getDocs } from "firebase/firestore";
const BillingSystem = () => {
  const billRef = useRef();

  const [billData, setBillData] = useState({
    patientName: "",
    age: "",
    sex: "Male",
    refBy: "",
    mobile: "",
    sidNo: "",
    sidDate: "",
    billDate: "",
    billNo: "",
    billUser: "",
    payMode: "Cash",
    discount: 0,
    totalAmount: 0,
    amountReceived: 0,
  });

  const [tests, setTests] = useState([{ description: "", amount: "" }]);
  const [refundIssued, setRefundIssued] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (["discount", "amountReceived", "age"].includes(name)) {
      setBillData((prev) => ({ ...prev, [name]: value === "" ? "" : value }));
    } else {
      setBillData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleEnterKey = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const form = e.target.form;
      const index = Array.prototype.indexOf.call(form, e.target);
      form.elements[index + 1]?.focus();
    }
  };

  const handleTestChange = (index, e) => {
    const updatedTests = [...tests];
    updatedTests[index][e.target.name] = e.target.value;
    setTests(updatedTests);
  };

  const addTestRow = () => setTests((prev) => [...prev, { description: "", amount: "" }]);
  const removeTestRow = (index) =>
    setTests((prev) => {
      const arr = [...prev];
      arr.splice(index, 1);
      return arr.length ? arr : [{ description: "", amount: "" }];
    });

  const calculateTotals = () => {
    const total = tests.reduce((sum, t) => {
      const amt = t.amount === "" ? 0 : parseFloat(t.amount);
      return sum + (Number.isFinite(amt) ? amt : 0);
    }, 0);
    const disc = billData.discount === "" ? 0 : parseFloat(billData.discount);
    const finalAmount = total - (Number.isFinite(disc) ? disc : 0);
    return { total, finalAmount };
  };

  const totals = calculateTotals();

  const numericAmountReceived = Number(billData.amountReceived === "" ? 0 : parseFloat(billData.amountReceived));
  const refundAmount = numericAmountReceived > totals.finalAmount ? Number((numericAmountReceived - totals.finalAmount).toFixed(2)) : 0;

  useEffect(() => {
    if (refundAmount === 0 && refundIssued) {
      setRefundIssued(false);
    }
  }, [refundAmount, refundIssued]);

  useEffect(() => {
    if (billData.sidNo && billRef.current) {
      const canvas = billRef.current.querySelector("#barcode");
      if (canvas) {
        try {
          JsBarcode(canvas, billData.sidNo.toString(), {
            format: "CODE128",
            lineColor: "#000",
            width: 1.5,
            height: 40,
            displayValue: false,
          });
        } catch (err) {
          console.error("Barcode error:", err);
        }
      }
    }
  }, [billData.sidNo]);

  const generatePDF = async () => {
    const input = billRef.current;
    if (!input) return;
    const canvas = await html2canvas(input, {
      scale: 2,
      useCORS: true,
      scrollX: 0,
      scrollY: 0,
      windowWidth: input.scrollWidth,
      windowHeight: input.scrollHeight,
    });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({
      orientation: "p",
      unit: "px",
      format: [canvas.width, canvas.height],
    });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = (canvas.height * pageWidth) / canvas.width;
    pdf.addImage(imgData, "PNG", 0, 0, pageWidth, pageHeight);
    const filename = `Bill_${String(billData.billNo || "Receipt")}.pdf`;
    pdf.save(filename);
  };

  // ---------- Improved saveBill with diagnostics ----------
  const saveBill = async () => {
    // Basic front-end validation
    if (!billData.patientName || !billData.mobile || !billData.billNo) {
      alert("Please enter Patient Name, Mobile and Bill No before saving.");
      return;
    }

    // Check firebase initialization
    try {
      const apps = getApps();
      if (!apps || apps.length === 0) {
        alert("Firebase not initialized. Check src/firebaseConfig.js and ensure initializeApp() is called.");
        console.error("No Firebase app found (getApps returned empty). Check firebaseConfig.");
        return;
      }
    } catch (err) {
      console.warn("getApps check failed:", err);
      // continue, maybe getApps is unavailable in older SDKs
    }

    if (!db) {
      alert("Firestore 'db' is not available. Confirm export from src/firebaseConfig.js (export const db = getFirestore(app)).");
      console.error("db is undefined. Check src/firebaseConfig.js export.");
      return;
    }

    if (!navigator.onLine) {
      alert("You appear to be offline. Check network connection.");
      return;
    }

    const payload = {
      patientName: billData.patientName,
      age: billData.age,
      sex: billData.sex,
      refBy: billData.refBy,
      mobile: billData.mobile,
      sidNo: billData.sidNo,
      sidDate: billData.sidDate,
      billDate: billData.billDate || new Date().toISOString().split("T")[0],
      billNo: billData.billNo,
      billUser: billData.billUser,
      payMode: billData.payMode,
      discount: Number(billData.discount) || 0,
      tests: tests.map((t) => ({ description: t.description || "", amount: Number(t.amount) || 0 })),
      totals: {
        subtotal: Number(totals.total) || 0,
        totalAmount: Number(totals.finalAmount) || 0,
        amountReceived: numericAmountReceived,
        refundAmount: refundAmount,
      },
      refundIssued: !!refundIssued,
      status:
        numericAmountReceived === totals.finalAmount
          ? "Closed"
          : numericAmountReceived < totals.finalAmount
          ? "Due"
          : "Refunded",
      createdAt: serverTimestamp(),
    };

    console.log("Attempting to save bill payload:", payload);

    try {
      setIsSaving(true);
      const colRef = collection(db, "bills");
      const docRef = await addDoc(colRef, payload);
      console.log("Firestore addDoc result:", docRef);
      alert(`✅ Bill saved successfully. ID: ${docRef.id}`);
    } catch (err) {
      console.error("Failed to save bill (detailed):", err);
      // Provide user-friendly and developer-diagnostic info
      const msg =
        err?.code || err?.message
          ? `Failed to save bill. (${err.code || ""}) ${err.message || ""}`
          : `Failed to save bill. See console for details: ${JSON.stringify(err)}`;
      alert(`❌ ${msg}`);
    } finally {
      setIsSaving(false);
    }
  };

  // render
  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center p-6 font-sans text-black">
      <h1 className="text-2xl font-bold mb-4 text-center">Billing</h1>

      <form className="bg-white shadow-md rounded-2xl p-6 w-full max-w-4xl">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { label: "Patient Name", name: "patientName", type: "text" },
            { label: "Age", name: "age", type: "number" },
            { label: "Sex", name: "sex", type: "select", options: ["Male", "Female"] },
            { label: "Ref By", name: "refBy", type: "text" },
            { label: "Mobile", name: "mobile", type: "text" },
            { label: "SID No", name: "sidNo", type: "text" },
            { label: "SID Date", name: "sidDate", type: "date" },
            { label: "Bill No", name: "billNo", type: "text" },
            { label: "Bill Date", name: "billDate", type: "date" },
            { label: "Bill User", name: "billUser", type: "text" },
            { label: "Discount", name: "discount", type: "number" },
            { label: "Amount Received", name: "amountReceived", type: "number" },
            {
              label: "Pay Mode",
              name: "payMode",
              type: "select",
              options: ["Cash", "Card", "UPI", "Bank Transfer"],
            },
          ].map((field, i) => (
            <label key={i} className="flex flex-col text-sm">
              {field.label}:
              {field.type === "select" ? (
                <select name={field.name} value={billData[field.name]} onChange={handleChange} onKeyDown={handleEnterKey} className="w-full border p-2 rounded text-black">
                  {field.options.map((opt, idx) => (
                    <option key={idx}>{opt}</option>
                  ))}
                </select>
              ) : (
                <input type={field.type} name={field.name} value={billData[field.name]} onChange={handleChange} onKeyDown={handleEnterKey} className="w-full border p-2 rounded text-black" />
              )}
            </label>
          ))}
        </div>

        <h3 className="mt-6 font-semibold text-lg">Test Details</h3>
        <table className="w-full mt-2 border text-sm">
          <thead>
            <tr className="border bg-gray-200">
              <th className="border p-2 w-12">Sl. No</th>
              <th className="border p-2">Description</th>
              <th className="border p-2 w-32">Amount</th>
              <th className="border p-2 w-16">Action</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((test, index) => (
              <tr key={index} className="border">
                <td className="border p-2 text-center">{index + 1}</td>
                <td className="border p-2">
                  <input type="text" name="description" value={test.description} onChange={(e) => handleTestChange(index, e)} onKeyDown={handleEnterKey} className="w-full p-1 border rounded" />
                </td>
                <td className="border p-2">
                  <input type="number" name="amount" value={test.amount} onChange={(e) => handleTestChange(index, e)} onKeyDown={handleEnterKey} className="w-full p-1 border rounded" />
                </td>
                <td className="border text-center">
                  <button type="button" onClick={() => removeTestRow(index)} className="text-red-500 font-bold">
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" onClick={addTestRow} className="mt-2 bg-green-500 text-white px-3 py-1 rounded">
          + Add Test
        </button>

        <div className="flex justify-end gap-3 mt-6">
          <button type="button" onClick={saveBill} disabled={isSaving} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-60">
            {isSaving ? "Saving..." : "💾 Save Bill"}
          </button>
          <button type="button" onClick={generatePDF} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
            📄 Generate PDF
          </button>
        </div>
      </form>

      <div ref={billRef} className="bg-white text-black p-6 mt-6 w-full max-w-4xl border rounded-2xl shadow text-sm">
        <h2 className="text-center font-bold text-lg">MEGA SCANS & LABS</h2>
        <p className="text-center text-xs mb-2">18, Bharathidasan Salai, Travellers Bungalow Road, Madurai</p>

        <div className="flex justify-center mb-2">
          <canvas id="barcode"></canvas>
        </div>

        <hr className="mb-2" />

        <div className="grid grid-cols-2 gap-1 text-sm">
          <p>
            <b>Patient:</b> {billData.patientName} ({billData.age}Y / {billData.sex})
          </p>
          <p>
            <b>SID No:</b> {billData.sidNo}
          </p>
          <p>
            <b>Ref. By:</b> {billData.refBy}
          </p>
          <p>
            <b>SID Date:</b> {billData.sidDate}
          </p>
          <p>
            <b>Mobile:</b> {billData.mobile}
          </p>
          <p>
            <b>Bill No:</b> {billData.billNo}
          </p>
          <p>
            <b>Bill Date:</b> {billData.billDate}
          </p>
          <p>
            <b>Bill User:</b> {billData.billUser}
          </p>
        </div>

        <table className="w-full mt-3 border text-xs">
          <thead>
            <tr className="border">
              <th className="border p-1">Sl. No</th>
              <th className="border p-1">Description</th>
              <th className="border p-1">Amount</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t, i) => (
              <tr key={i}>
                <td className="border p-1 text-center">{i + 1}</td>
                <td className="border p-1">{t.description}</td>
                <td className="border p-1 text-right">₹{t.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 text-right">
          <p>
            <b>Bill Amount:</b> ₹{(Number(totals.total) || 0).toFixed(2)}
          </p>
          <p>
            <b>Discount:</b> ₹{Number(billData.discount === "" ? 0 : billData.discount)}
          </p>
          <p>
            <b>Total Amount:</b> ₹{(Number(totals.finalAmount) || 0).toFixed(2)}
          </p>
          <p>
            <b>Amount Received:</b> ₹{(Number(numericAmountReceived) || 0).toFixed(2)}
          </p>
          <p>
            <b>Pay Mode:</b> {billData.payMode}
          </p>

          <p>
            <b>Status:</b>{" "}
            {numericAmountReceived === totals.finalAmount ? "Closed" : numericAmountReceived < totals.finalAmount ? "Due" : "Refunded"}
          </p>

          {refundAmount > 0 && (
            <div className="mt-1 text-right">
              <p>
                <b>Refund Available:</b> ₹{refundAmount.toFixed(2)}
              </p>
              <label className="inline-flex items-center mt-1">
                <input type="checkbox" checked={refundIssued} onChange={() => setRefundIssued((s) => !s)} className="mr-2" />
                <span className="text-sm">Mark refund issued</span>
              </label>
              {refundIssued && <p className="mt-1"><b>Refunded Amount:</b> ₹{refundAmount.toFixed(2)}</p>}
            </div>
          )}
        </div>

        <p className="text-xs mt-3">Your final test report will be ready by {billData.billDate || ""}.</p>
        <p className="text-right text-sm mt-4 font-semibold">Authorised Signatory</p>
      </div>
    </div>
  );
};

export default BillingSystem;