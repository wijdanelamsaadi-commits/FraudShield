import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyA78AMjQMIIHSg7YTX7182zCPjDboz6S58",
  authDomain: "fraudshield-5db69.firebaseapp.com",
  projectId: "fraudshield-5db69",
  storageBucket: "fraudshield-5db69.firebasestorage.app",
  messagingSenderId: "521631315640",
  appId: "1:521631315640:web:f3071cf6356206317d264d",
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage),
});

export const db = getFirestore(app);