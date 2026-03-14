import { auth, db } from '../firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  doc,
  setDoc,
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';

// ===========================
// 👤 AUTH - تسجيل مستخدم جديد
// ===========================
export const registerUser = async ({ fullName, email, phone, password }) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    fullName,
    email,
    phone,
    createdAt: serverTimestamp(),
  });

  return user;
};

// ===========================
// 🔐 AUTH - تسجيل الدخول
// ===========================
export const loginUser = async ({ email, password }) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
};

// ===========================
// 🚪 AUTH - تسجيل الخروج
// ===========================
export const logoutUser = async () => {
  await signOut(auth);
};

// ===========================
// 💳 TRANSACTIONS - إضافة transaction
// ===========================
export const addTransaction = async ({ amount, merchant, time, unknownDevice, foreignIP, riskLevel }) => {
  const user = auth.currentUser;
  if (!user) throw new Error('User not logged in');

  await addDoc(collection(db, 'transactions'), {
    userId: user.uid,
    amount: parseFloat(amount),
    merchant,
    time,
    unknownDevice,
    foreignIP,
    riskLevel,
    status: riskLevel === 'Critical' || riskLevel === 'High' ? 'suspicious' : 'normal',
    createdAt: serverTimestamp(),
  });
};

// ===========================
// 🚨 FRAUD ALERTS - إضافة alert
// ===========================
export const addFraudAlert = async ({ amount, merchant, riskLevel, reason }) => {
  const user = auth.currentUser;
  if (!user) throw new Error('User not logged in');

  await addDoc(collection(db, 'fraudAlerts'), {
    userId: user.uid,
    amount: parseFloat(amount),
    merchant,
    riskLevel,
    reason,
    isRead: false,
    createdAt: serverTimestamp(),
  });
};

// ===========================
// 📝 CHEQUES - إضافة chèque
// ===========================
export const addCheque = async ({ imageUrl, amount, bankName, status }) => {
  const user = auth.currentUser;
  if (!user) throw new Error('User not logged in');

  await addDoc(collection(db, 'cheques'), {
    userId: user.uid,
    imageUrl: imageUrl || '',
    amount: parseFloat(amount) || 0,
    bankName,
    status,
    createdAt: serverTimestamp(),
  });
};