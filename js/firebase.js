// =========================================================
// Única capa que habla con Firebase. El resto de la web usa estas funciones.
// =========================================================
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, updateProfile,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection,
  serverTimestamp, query, where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { firebaseConfig, isConfigured } from "./firebase-config.js";

export { isConfigured };

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ---------- Sesión ----------
export const onUser = (cb) => onAuthStateChanged(auth, cb);
export const logout = () => signOut(auth);
export const loginGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const loginEmail = (email, pass) => signInWithEmailAndPassword(auth, email, pass);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export async function registerEmail(name, email, pass) {
  const cred = await createUserWithEmailAndPassword(auth, email, pass);
  try { await updateProfile(cred.user, { displayName: name }); } catch { /* no es crítico */ }
  return cred;
}

// ---------- Perfil (users/{uid}) ----------
export async function getProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

// Crea el perfil la primera vez. Siempre queda pendiente de aprobación.
export async function ensureProfile(user, nameHint) {
  let profile = await getProfile(user.uid);
  if (profile) return profile;
  const name = (nameHint || user.displayName || (user.email || "").split("@")[0] || "Miembro").trim();
  await setDoc(doc(db, "users", user.uid), {
    name, email: user.email || "", approved: false, rol: "miembro", createdAt: serverTimestamp(),
  });
  return getProfile(user.uid);
}

// ---------- Lecturas ----------
const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
export const listGuiones = async () => rows(await getDocs(collection(db, "guiones"))).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
export const listAlbumes = async () => rows(await getDocs(collection(db, "albumes"))).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
export const listMateriales = async () => rows(await getDocs(collection(db, "materiales"))).sort((a, b) => (b.orden ?? 0) - (a.orden ?? 0));
export const listUsers = async () => rows(await getDocs(collection(db, "users")));

// ---------- Escrituras (solo admin, lo exigen las reglas) ----------
export async function saveMaterial(id, data) {
  if (id) { await updateDoc(doc(db, "materiales", id), data); return id; }
  const ref = await addDoc(collection(db, "materiales"), { ...data, orden: Date.now(), creadoEn: serverTimestamp() });
  return ref.id;
}
export const patchMaterial = (id, patch) => updateDoc(doc(db, "materiales", id), patch);
export const deleteMaterial = (id) => deleteDoc(doc(db, "materiales", id));

export async function saveGuion(id, data) {
  if (id) { await updateDoc(doc(db, "guiones", id), data); return id; }
  const ref = await addDoc(collection(db, "guiones"), { orden: Date.now(), ...data });
  return ref.id;
}
export const patchGuion = (id, patch) => updateDoc(doc(db, "guiones", id), patch);
export const deleteGuion = (id) => deleteDoc(doc(db, "guiones", id));
export const countMaterialesDeGuion = async (guionId) =>
  (await getDocs(query(collection(db, "materiales"), where("guionId", "==", guionId)))).size;

// Guiones de práctica (álbumes): agrupan videos y audios. En la base se llaman "albumes" para no
// confundirse con la colección "guiones", que en pantalla se muestra como "Ritmo".
export async function saveAlbum(id, data) {
  if (id) { await updateDoc(doc(db, "albumes", id), data); return id; }
  const ref = await addDoc(collection(db, "albumes"), { orden: Date.now(), ...data });
  return ref.id;
}
export const patchAlbum = (id, patch) => updateDoc(doc(db, "albumes", id), patch);
export const deleteAlbum = (id) => deleteDoc(doc(db, "albumes", id));

export const updateUser = (uid, patch) => updateDoc(doc(db, "users", uid), patch);
export const deleteUserDoc = (uid) => deleteDoc(doc(db, "users", uid));

// ---------- Favoritos de cada miembro (users/{uid}/favoritos/{materialId}) ----------
export const listFavoritos = async (uid) => new Set((await getDocs(collection(db, "users", uid, "favoritos"))).docs.map((d) => d.id));
export const setFavorito = (uid, materialId, on) => {
  const ref = doc(db, "users", uid, "favoritos", materialId);
  return on ? setDoc(ref, { creadoEn: serverTimestamp() }) : deleteDoc(ref);
};
