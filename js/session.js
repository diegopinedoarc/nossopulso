// Guardia de sesión: deja pasar solo a usuarios aprobados (y admins si se pide).
import * as fb from "./firebase.js";

export function requireSession({ admin = false } = {}) {
  return new Promise((resolve) => {
    let resolved = false;
    fb.onUser(async (user) => {
      if (!user) return location.replace("login.html");
      try {
        const profile = await fb.getProfile(user.uid);
        if (!profile || !profile.approved) return location.replace("login.html");
        if (admin && profile.rol !== "admin") return location.replace("biblioteca.html");
        if (!resolved) { resolved = true; resolve({ user, profile }); }
      } catch (err) {
        console.error(err);
        location.replace("login.html");
      }
    });
  });
}

export async function logoutAndLeave() {
  await fb.logout();
  location.replace("login.html");
}
