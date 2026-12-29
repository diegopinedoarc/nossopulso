// =========================================================
// CONFIGURACIÓN DE FIREBASE — pegá acá los datos de tu proyecto
// Firebase Console → Configuración del proyecto → Tus apps → App web → "Configuración del SDK"
// (Estos valores son públicos por diseño; lo que protege los datos son las reglas de Firestore.)
// =========================================================
export const firebaseConfig = {
  apiKey: "PEGAR_apiKey",
  authDomain: "PEGAR_authDomain",
  projectId: "PEGAR_projectId",
  storageBucket: "PEGAR_storageBucket",
  messagingSenderId: "PEGAR_messagingSenderId",
  appId: "PEGAR_appId",
};

export const isConfigured = !String(firebaseConfig.apiKey).startsWith("PEGAR");
