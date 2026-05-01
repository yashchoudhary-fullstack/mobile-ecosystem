import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: "AIzaSyBigTcBmS1djievcX7LYRb9TVZONbThlOg",
  authDomain: "mobile-ecosystem-yash.firebaseapp.com",
  projectId: "mobile-ecosystem-yash",
  storageBucket: "mobile-ecosystem-yash.firebasestorage.app",
  messagingSenderId: "682759874306",
  appId: "1:682759874306:web:811ff63f7e3d032b5e041b"
};

const app = initializeApp(firebaseConfig);

export const auth = Platform.OS === 'web' 
  ? getAuth(app) 
  : initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage)
    });

export const db = getFirestore(app);
export const storage = getStorage(app);
