// =========================================================
// CONFIGURACIÓN DE FIREBASE — pegá acá los datos de tu proyecto
// Firebase Console → Configuración del proyecto → Tus apps → App web → "Configuración del SDK"
// (Estos valores son públicos por diseño; lo que protege los datos son las reglas de Firestore.)
// =========================================================
export const firebaseConfig = {
  apiKey: "AIzaSyD1VqlvOvnAw14A4HqG2IZntvWPFowvswM",
  authDomain: "nossopulso-98914.firebaseapp.com",
  projectId: "nossopulso-98914",
  storageBucket: "nossopulso-98914.firebasestorage.app",
  messagingSenderId: "654066355474",
  appId: "1:654066355474:web:ec8f3f6f0bdc4ef3bcf7cb",
};

export const isConfigured = !String(firebaseConfig.apiKey).startsWith("PEGAR");
