import { db } from "../firebase";
import { collection, addDoc, updateDoc, doc, getDocs, query, orderBy, serverTimestamp } from "firebase/firestore";

// Create a new service fee record
export const createServiceFee = async (feeData) => {
  try {
    const feesRef = collection(db, "serviceFees");
    const docRef = await addDoc(feesRef, {
      ...feeData,
      createdAt: serverTimestamp(),
      status: feeData.status || "pending",
    });
    return docRef.id;
  } catch (error) {
    console.error("Error creating service fee:", error);
    throw error;
  }
};

// Update service fee status
export const updateServiceFeeStatus = async (feeId, status) => {
  try {
    const feeRef = doc(db, "serviceFees", feeId);
    await updateDoc(feeRef, {
      status: status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error updating service fee status:", error);
    throw error;
  }
};

// Get all service fees
export const getAllServiceFees = async () => {
  try {
    const feesRef = collection(db, "serviceFees");
    const q = query(feesRef, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
  } catch (error) {
    console.error("Error fetching service fees:", error);
    throw error;
  }
};

// Calculate host earnings summary
export const calculateHostEarnings = async (hostId) => {
  try {
    const fees = await getAllServiceFees();
    const hostFees = fees.filter(fee => fee.hostId === hostId);

    const totalCollected = hostFees.reduce((sum, fee) => sum + (fee.amount || 0), 0);
    const totalPaid = hostFees
      .filter(fee => fee.status === "settled")
      .reduce((sum, fee) => sum + (fee.amount || 0), 0);
    const pendingSettlement = totalCollected - totalPaid;

    return {
      hostId,
      totalCollected,
      totalPaid,
      pendingSettlement,
      feeCount: hostFees.length,
    };
  } catch (error) {
    console.error("Error calculating host earnings:", error);
    throw error;
  }
};

// Settle pending fees
export const settleServiceFee = async (feeId) => {
  return updateServiceFeeStatus(feeId, "settled");
};