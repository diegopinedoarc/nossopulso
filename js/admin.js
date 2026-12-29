import * as fb from "./firebase.js";
import { requireSession, logoutAndLeave } from "./session.js";
import { parseLink } from "./link-parser.js";
import { $, $$, esc, toast, hideLoading, hydrateIcons, coverHTML, ICON } from "./ui.js";

hydrateIcons();
const { user, profile } = await requireSession({ admin: true });
$("#user-chip").innerHTML = `Hola, <b>${esc((profile.name || "").split(" ")[0] || "admin")}</b>`;
$$("[data-logout]").forEach((b) => b.addEventListener("click", logoutAndLeave));

let guiones = [], materiales = [], users = [], albumes = [];
let parsed = null;          // resultado de parseLink del formulario
let editingId = null;       // id del material en edición
let tipoTocado = false;     // si el admin eligió el tipo a mano
const guionName = () => new Map(guiones.map((g) => [g.id, g.nombre]));

async function loadAll() {
  let albumesOk = true;
  [guiones, materiales, users, albumes] = await Promise.all([
    fb.listGuiones(), fb.listMateriales(), fb.listUsers(),
    fb.listAlbumes().catch(() => { albumesOk = false; return []; }),
  ]);
  if (!albumesOk) toast("No se pudieron leer los guiones. Publicá las reglas de Firestore nuevas (firestore.rules).", true);
}
function renderAll() { renderGuionSelects(); renderAlbumSelects(); renderInstList(); renderMateriales(); renderGuiones(); renderAlbumes(); renderUsers(); }

// ---------- Pestañas ----------
function showTab(name) {
  $$("[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  ["cargar", "material", "guiones", "albumes", "usuarios"].forEach((t) => ($(`#tab-${t}`).hidden = t !== name));
}
$$("[data-tab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

// ---------- Formulario: link ----------
const linkInput = $("#f-link");
let titleReq = 0;

async function fetchYoutubeTitle(p) {
  const my = ++titleReq;
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(p.watchUrl)}&format=json`);
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    if (my === titleReq && data.title && !$("#f-titulo").value.trim()) {
      $("#f-titulo").value = data.title;
      $("#preview-title").textContent = data.title;
    }
  } catch { /* si falla, el título se escribe a mano */ }
}

function onLinkChange() {
  const raw = linkInput.value.trim();
  $("#link-error").textContent = "";
  parsed = null;
  $("#preview").hidden = true;
  if (!raw) return;
  const r = parseLink(raw);
  if (!r.ok) { $("#link-error").textContent = r.error; return; }
  parsed = r;
  $("#preview").hidden = false;
  $("#preview-cover").outerHTML = coverHTML({ tipo: currentTipo() }, r.thumb).replace('<div class="cover">', '<div class="cover" id="preview-cover">');
  $("#preview-service").textContent = r.servicio === "youtube" ? "YouTube" : "Google Drive";
  $("#preview-title").textContent = $("#f-titulo").value.trim() || "(sin título todavía)";
  $("#preview-hint").textContent = r.servicio === "drive" ? "Recordá compartir el archivo con “Cualquier persona con el enlace”." : "Listo para guardar.";
  if (!tipoTocado && !editingId) setTipo(r.servicio === "drive" ? "audio" : "video");
  if (r.servicio === "youtube" && !$("#f-titulo").value.trim()) fetchYoutubeTitle(r);
}
linkInput.addEventListener("input", onLinkChange);
linkInput.addEventListener("paste", () => setTimeout(onLinkChange, 0));

const currentTipo = () => $('input[name="tipo"]:checked')?.value || "video";
const setTipo = (t) => { const el = $(`input[name="tipo"][value="${t}"]`); if (el) el.checked = true; };
$$('input[name="tipo"]').forEach((r) => r.addEventListener("change", () => { tipoTocado = true; }));
$("#f-titulo").addEventListener("input", () => { if (parsed) $("#preview-title").textContent = $("#f-titulo").value.trim() || "(sin título todavía)"; });

// ---------- Formulario: ritmo / guion / instrumento ----------
function renderGuionSelects() {
  const sel = $("#f-guion");
  const keep = sel.value;
  sel.innerHTML =
    `<option value="">Elegí un ritmo…</option>` +
    guiones.map((g) => `<option value="${esc(g.id)}">${esc(g.nombre)}</option>`).join("") +
    `<option value="__new">➕ Crear ritmo nuevo…</option>`;
  if ([...sel.options].some((o) => o.value === keep)) sel.value = keep;
  $("#new-guion-field").hidden = sel.value !== "__new";

  const lg = $("#l-guion"), keepL = lg.value || "all";
  lg.innerHTML = `<option value="all">Todos los ritmos</option>` + guiones.map((g) => `<option value="${esc(g.id)}">${esc(g.nombre)}</option>`).join("");
  lg.value = [...lg.options].some((o) => o.value === keepL) ? keepL : "all";
}
$("#f-guion").addEventListener("change", () => {
  const isNew = $("#f-guion").value === "__new";
  $("#new-guion-field").hidden = !isNew;
  if (isNew) $("#f-new-guion").focus();
});

// Guion (álbum) de práctica, opcional
const albumName = () => new Map(albumes.map((a) => [a.id, a.nombre]));
const inAlbum = (id) => materiales.filter((m) => m.albumId === id)
  .sort((a, b) => (a.albumOrden ?? 9999) - (b.albumOrden ?? 9999) || (b.orden ?? 0) - (a.orden ?? 0));
const nextAlbumOrden = (id) => Math.max(0, ...materiales.filter((m) => m.albumId === id).map((m) => m.albumOrden || 0)) + 1;
function renderAlbumSelects() {
  const sel = $("#f-album"), keep = sel.value;
  sel.innerHTML =
    `<option value="">Sin guion</option>` +
    albumes.map((a) => `<option value="${esc(a.id)}">${esc(a.nombre)}</option>`).join("") +
    `<option value="__new">➕ Crear guion nuevo…</option>`;
  if ([...sel.options].some((o) => o.value === keep)) sel.value = keep;
  $("#new-album-field").hidden = sel.value !== "__new";
}
$("#f-album").addEventListener("change", () => {
  const isNew = $("#f-album").value === "__new";
  $("#new-album-field").hidden = !isNew;
  if (isNew) $("#f-new-album").focus();
});

function renderInstList() {
  const insts = [...new Set(materiales.map((m) => (m.instrumento || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  $("#inst-list").innerHTML = insts.map((i) => `<option value="${esc(i)}">`).join("");
}

// ---------- Formulario: guardar ----------
function resetForm({ keepMeta = true } = {}) {
  const meta = { tipo: currentTipo(), guion: $("#f-guion").value, album: $("#f-album").value, inst: $("#f-inst").value };
  $("#mat-form").reset();
  linkInput.value = ""; parsed = null; editingId = null; tipoTocado = false;
  $("#preview").hidden = true; $("#link-error").textContent = ""; $("#form-error").textContent = "";
  $("#form-title").textContent = "Nuevo material";
  $("#btn-save").textContent = "Guardar material";
  $("#btn-cancel-edit").hidden = true;
  $("#new-guion-field").hidden = true;
  $("#new-album-field").hidden = true;
  if (keepMeta) {
    setTipo(meta.tipo);
    if (meta.guion && meta.guion !== "__new") $("#f-guion").value = meta.guion;
    if (meta.album && meta.album !== "__new") $("#f-album").value = meta.album;
    $("#f-inst").value = meta.inst;
    if (meta.tipo) tipoTocado = true;
  }
}

$("#mat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#form-error");
  err.textContent = "";
  onLinkChange();
  if (!parsed) { err.textContent = $("#link-error").textContent || "Pegá un link válido."; return; }
  const titulo = $("#f-titulo").value.trim();
  if (!titulo) { err.textContent = "Ponele un título."; $("#f-titulo").focus(); return; }
  let guionId = $("#f-guion").value;
  if (!guionId) { err.textContent = "Elegí un ritmo (o creá uno nuevo)."; return; }

  if (!editingId) {
    const dup = materiales.find((m) => m.servicio === parsed.servicio && m.externalId === parsed.externalId);
    if (dup && !confirm(`Ese link ya está cargado como “${dup.titulo}”. ¿Cargarlo de nuevo igual?`)) return;
  }

  const btn = $("#btn-save");
  btn.disabled = true;
  try {
    if (guionId === "__new") {
      const nombre = $("#f-new-guion").value.trim();
      if (!nombre) { err.textContent = "Escribí el nombre del ritmo nuevo."; btn.disabled = false; return; }
      const existing = guiones.find((g) => g.nombre.toLowerCase() === nombre.toLowerCase());
      guionId = existing ? existing.id : await fb.saveGuion(null, { nombre });
    }
    let albumId = $("#f-album").value;
    if (albumId === "__new") {
      const nombre = $("#f-new-album").value.trim();
      if (!nombre) { err.textContent = "Escribí el nombre del guion nuevo."; btn.disabled = false; return; }
      const existing = albumes.find((a) => a.nombre.toLowerCase() === nombre.toLowerCase());
      albumId = existing ? existing.id : await fb.saveAlbum(null, { nombre });
    }
    const data = {
      tipo: currentTipo(), titulo, url: linkInput.value.trim(),
      servicio: parsed.servicio, externalId: parsed.externalId,
      guionId, instrumento: $("#f-inst").value.trim(), creadoPor: user.uid,
      albumId,
    };
    // Al entrar a un guion, el material queda al final del orden de práctica
    const prev = editingId ? materiales.find((x) => x.id === editingId) : null;
    if (albumId !== (prev?.albumId || "")) data.albumOrden = albumId ? nextAlbumOrden(albumId) : 0;
    await fb.saveMaterial(editingId, data);
    const wasEditing = !!editingId;
    toast(wasEditing ? "Cambios guardados." : "Material guardado.");
    await loadAll();
    resetForm();
    renderAll();
    if (wasEditing) showTab("material");
    else linkInput.focus();
  } catch (e2) {
    console.error(e2);
    err.textContent = e2?.code === "permission-denied" ? "Firestore rechazó el guardado. Revisá las reglas y que tu usuario sea admin." : "No se pudo guardar. Intentá de nuevo.";
  } finally { btn.disabled = false; }
});
$("#btn-cancel-edit").addEventListener("click", () => resetForm({ keepMeta: false }));

// ---------- Lista de material ----------
function filteredMateriales() {
  const t = $("#l-tipo").value, g = $("#l-guion").value, q = $("#l-q").value.trim().toLowerCase();
  return materiales.filter((m) => (t === "all" || m.tipo === t) && (g === "all" || m.guionId === g) && (!q || `${m.titulo} ${m.instrumento || ""}`.toLowerCase().includes(q)));
}
function renderMateriales() {
  const names = guionName(), albums = albumName();
  $("#count-material").textContent = materiales.length;
  const list = filteredMateriales();
  $("#mat-list").innerHTML = list.length
    ? list.map((m, i) => `
      <div class="item" data-id="${esc(m.id)}">
        ${coverHTML(m, m.servicio === "youtube" ? `https://i.ytimg.com/vi/${m.externalId}/mqdefault.jpg` : null)}
        <div class="item-main">
          <b>${esc(m.titulo)}</b>
          <span>${m.tipo === "audio" ? "Audio" : "Video"} · ${m.servicio === "youtube" ? "YouTube" : "Drive"} · ${esc(names.get(m.guionId) || "Sin ritmo")}${m.instrumento ? ` · ${esc(m.instrumento)}` : ""}${albums.get(m.albumId) ? ` · Guion: ${esc(albums.get(m.albumId))}` : ""}</span>
        </div>
        <div class="item-actions">
          <button class="btn-icon" data-act="up" ${i === 0 ? "disabled" : ""} aria-label="Subir" type="button">${ICON.up}</button>
          <button class="btn-icon" data-act="down" ${i === list.length - 1 ? "disabled" : ""} aria-label="Bajar" type="button">${ICON.down}</button>
          <button class="btn-icon" data-act="edit" aria-label="Editar" type="button">${ICON.edit}</button>
          <button class="btn-icon" data-act="del" aria-label="Eliminar" type="button" style="color:var(--coral)">${ICON.trash}</button>
        </div>
      </div>`).join("")
    : `<div class="empty">Todavía no hay material${materiales.length ? " con esos filtros" : ""}.</div>`;
}
["#l-tipo", "#l-guion"].forEach((s) => $(s).addEventListener("change", renderMateriales));
$("#l-q").addEventListener("input", renderMateriales);

$("#mat-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const id = btn.closest(".item").dataset.id;
  const m = materiales.find((x) => x.id === id);
  const act = btn.dataset.act;
  try {
    if (act === "del") {
      if (!confirm(`¿Eliminar “${m.titulo}”? Esto no se puede deshacer.`)) return;
      await fb.deleteMaterial(id);
      toast("Eliminado.");
    } else if (act === "edit") {
      startEdit(m);
      return;
    } else {
      const list = filteredMateriales();
      const i = list.findIndex((x) => x.id === id);
      const other = list[act === "up" ? i - 1 : i + 1];
      if (!other) return;
      // intercambiar `orden` (la lista va de mayor a menor)
      await Promise.all([fb.patchMaterial(m.id, { orden: other.orden }), fb.patchMaterial(other.id, { orden: m.orden })]);
    }
    await loadAll(); renderAll();
  } catch (err) { console.error(err); toast("No se pudo completar la acción.", true); }
});

function startEdit(m) {
  showTab("cargar");
  editingId = m.id; tipoTocado = true;
  linkInput.value = m.url || "";
  $("#f-titulo").value = m.titulo;
  setTipo(m.tipo);
  $("#f-guion").value = m.guionId || "";
  $("#f-album").value = m.albumId || "";
  $("#new-album-field").hidden = true;
  $("#f-inst").value = m.instrumento || "";
  $("#form-title").textContent = "Editar material";
  $("#btn-save").textContent = "Guardar cambios";
  $("#btn-cancel-edit").hidden = false;
  onLinkChange();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------- Ritmos (categorías) ----------
function renderGuiones() {
  const counts = new Map();
  materiales.forEach((m) => counts.set(m.guionId, (counts.get(m.guionId) || 0) + 1));
  $("#guion-list").innerHTML = guiones.length
    ? guiones.map((g, i) => `
      <div class="item" data-id="${esc(g.id)}">
        <div class="item-main"><b>${esc(g.nombre)}</b><span>${counts.get(g.id) || 0} material${(counts.get(g.id) || 0) === 1 ? "" : "es"}</span></div>
        <div class="item-actions">
          <button class="btn-icon" data-act="up" ${i === 0 ? "disabled" : ""} aria-label="Subir" type="button">${ICON.up}</button>
          <button class="btn-icon" data-act="down" ${i === guiones.length - 1 ? "disabled" : ""} aria-label="Bajar" type="button">${ICON.down}</button>
          <button class="btn-icon" data-act="rename" aria-label="Renombrar" type="button">${ICON.edit}</button>
          <button class="btn-icon" data-act="del" aria-label="Eliminar" type="button" style="color:var(--coral)">${ICON.trash}</button>
        </div>
      </div>`).join("")
    : `<div class="empty">Todavía no hay ritmos. Creá el primero arriba.</div>`;
}
$("#guion-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nombre = $("#g-nombre").value.trim();
  if (!nombre) return;
  if (guiones.some((g) => g.nombre.toLowerCase() === nombre.toLowerCase())) { toast("Ya existe un ritmo con ese nombre.", true); return; }
  try { await fb.saveGuion(null, { nombre }); $("#g-nombre").value = ""; await loadAll(); renderAll(); toast("Ritmo creado."); }
  catch (err) { console.error(err); toast("No se pudo crear el ritmo.", true); }
});
$("#guion-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const id = btn.closest(".item").dataset.id;
  const g = guiones.find((x) => x.id === id);
  const i = guiones.indexOf(g);
  try {
    if (btn.dataset.act === "rename") {
      const nombre = prompt("Nuevo nombre del ritmo:", g.nombre)?.trim();
      if (!nombre || nombre === g.nombre) return;
      await fb.saveGuion(id, { nombre });
    } else if (btn.dataset.act === "del") {
      const n = await fb.countMaterialesDeGuion(id);
      if (n > 0) { toast(`No se puede eliminar: tiene ${n} material${n === 1 ? "" : "es"}. Movelos a otro ritmo primero.`, true); return; }
      if (!confirm(`¿Eliminar el ritmo “${g.nombre}”?`)) return;
      await fb.deleteGuion(id);
    } else {
      const other = guiones[btn.dataset.act === "up" ? i - 1 : i + 1];
      if (!other) return;
      await Promise.all([fb.patchGuion(g.id, { orden: other.orden }), fb.patchGuion(other.id, { orden: g.orden })]);
    }
    await loadAll(); renderAll();
  } catch (err) { console.error(err); toast("No se pudo completar la acción.", true); }
});

// ---------- Guiones (álbumes de práctica) ----------
function renderAlbumes() {
  $("#album-list").innerHTML = albumes.length
    ? albumes.map((a, i) => {
        const mats = inAlbum(a.id);
        return `
      <div class="album" data-id="${esc(a.id)}">
        <div class="item">
          <div class="item-main"><b>${esc(a.nombre)}</b><span>${mats.length} material${mats.length === 1 ? "" : "es"}</span></div>
          <div class="item-actions">
            <button class="btn-icon" data-act="a-up" ${i === 0 ? "disabled" : ""} aria-label="Subir guion" type="button">${ICON.up}</button>
            <button class="btn-icon" data-act="a-down" ${i === albumes.length - 1 ? "disabled" : ""} aria-label="Bajar guion" type="button">${ICON.down}</button>
            <button class="btn-icon" data-act="a-rename" aria-label="Renombrar" type="button">${ICON.edit}</button>
            <button class="btn-icon" data-act="a-del" aria-label="Eliminar guion" type="button" style="color:var(--coral)">${ICON.trash}</button>
          </div>
        </div>
        <div class="album-items">
          ${mats.length
            ? mats.map((m, j) => `
            <div class="item sub" data-mid="${esc(m.id)}">
              <div class="item-main"><b>${esc(m.titulo)}</b><span>${m.tipo === "audio" ? "Audio" : "Video"}${m.instrumento ? ` · ${esc(m.instrumento)}` : ""}</span></div>
              <div class="item-actions">
                <button class="btn-icon" data-act="m-up" ${j === 0 ? "disabled" : ""} aria-label="Practicar antes" type="button">${ICON.up}</button>
                <button class="btn-icon" data-act="m-down" ${j === mats.length - 1 ? "disabled" : ""} aria-label="Practicar después" type="button">${ICON.down}</button>
              </div>
            </div>`).join("")
            : `<p class="hint">Todavía no tiene material. Asignalo desde “Cargar material” o editando uno existente.</p>`}
        </div>
      </div>`;
      }).join("")
    : `<div class="empty">Todavía no hay guiones. Creá el primero arriba.</div>`;
}
$("#album-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nombre = $("#a-nombre").value.trim();
  if (!nombre) return;
  if (albumes.some((a) => a.nombre.toLowerCase() === nombre.toLowerCase())) { toast("Ya existe un guion con ese nombre.", true); return; }
  try { await fb.saveAlbum(null, { nombre }); $("#a-nombre").value = ""; await loadAll(); renderAll(); toast("Guion creado."); }
  catch (err) { console.error(err); toast("No se pudo crear el guion. ¿Publicaste las reglas de Firestore?", true); }
});
$("#album-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  const aid = btn.closest(".album").dataset.id;
  const a = albumes.find((x) => x.id === aid);
  try {
    if (act === "m-up" || act === "m-down") {
      // Reordena el guion completo (renumera 1..n) para que no queden valores repetidos
      const list = inAlbum(aid);
      const i = list.findIndex((x) => x.id === btn.closest(".sub").dataset.mid);
      const j = i + (act === "m-up" ? -1 : 1);
      if (i < 0 || j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      await Promise.all(list.map((m, k) => (m.albumOrden === k + 1 ? null : fb.patchMaterial(m.id, { albumOrden: k + 1 }))).filter(Boolean));
    } else if (act === "a-rename") {
      const nombre = prompt("Nuevo nombre del guion:", a.nombre)?.trim();
      if (!nombre || nombre === a.nombre) return;
      await fb.saveAlbum(aid, { nombre });
    } else if (act === "a-del") {
      const mats = inAlbum(aid);
      const aviso = mats.length ? ` Sus ${mats.length} material${mats.length === 1 ? "" : "es"} no se borran: quedan sin guion.` : "";
      if (!confirm(`¿Eliminar el guion “${a.nombre}”?${aviso}`)) return;
      await Promise.all(mats.map((m) => fb.patchMaterial(m.id, { albumId: "", albumOrden: 0 })));
      await fb.deleteAlbum(aid);
    } else {
      const i = albumes.indexOf(a);
      const other = albumes[act === "a-up" ? i - 1 : i + 1];
      if (!other) return;
      await Promise.all([fb.patchAlbum(a.id, { orden: other.orden }), fb.patchAlbum(other.id, { orden: a.orden })]);
    }
    await loadAll(); renderAll();
  } catch (err) { console.error(err); toast("No se pudo completar la acción.", true); }
});

// ---------- Usuarios ----------
function renderUsers() {
  const sorted = [...users].sort((a, b) => Number(a.approved) - Number(b.approved) || (a.name || "").localeCompare(b.name || "", "es"));
  const pending = users.filter((u) => !u.approved).length;
  $("#count-pending").hidden = pending === 0;
  $("#count-pending").textContent = pending;
  $("#user-list").innerHTML = sorted
    .map((u) => {
      const me = u.id === user.uid;
      return `
      <div class="item" data-id="${esc(u.id)}">
        <div class="item-main">
          <b>${esc(u.name || u.email)}${me ? " (vos)" : ""}</b>
          <span>${esc(u.email || "")}</span>
        </div>
        <span class="tag ${u.approved ? "tag-accent" : "tag-coral"}">${u.approved ? "Aprobado" : "Pendiente"}</span>
        ${u.rol === "admin" ? '<span class="tag tag-accent">Admin</span>' : ""}
        <div class="item-actions">
          <button class="btn btn-sm ${u.approved ? "btn-ghost" : "btn-primary"}" data-act="approve" ${me ? "disabled" : ""} type="button">${u.approved ? "Quitar acceso" : "Aprobar"}</button>
          <button class="btn btn-sm btn-ghost" data-act="admin" ${me ? "disabled" : ""} type="button">${u.rol === "admin" ? "Quitar admin" : "Hacer admin"}</button>
          <button class="btn-icon" data-act="del" ${me ? "disabled" : ""} aria-label="Eliminar perfil" type="button" style="color:var(--coral)">${ICON.trash}</button>
        </div>
      </div>`;
    })
    .join("") || `<div class="empty">No hay usuarios todavía.</div>`;
}
$("#user-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn || btn.disabled) return;
  const id = btn.closest(".item").dataset.id;
  const u = users.find((x) => x.id === id);
  try {
    if (btn.dataset.act === "approve") await fb.updateUser(id, { approved: !u.approved });
    else if (btn.dataset.act === "admin") {
      if (u.rol !== "admin" && !confirm(`¿Dar permisos de administrador a ${u.name || u.email}? Podrá cargar y borrar material y aprobar usuarios.`)) return;
      await fb.updateUser(id, { rol: u.rol === "admin" ? "miembro" : "admin", ...(u.rol !== "admin" ? { approved: true } : {}) });
    } else if (btn.dataset.act === "del") {
      if (!confirm(`¿Eliminar el perfil de ${u.name || u.email}? Si vuelve a entrar, quedará como pendiente.`)) return;
      await fb.deleteUserDoc(id);
    }
    await loadAll(); renderAll();
  } catch (err) { console.error(err); toast("No se pudo completar la acción.", true); }
});

// ---------- Inicio ----------
try { await loadAll(); } catch (err) { console.error(err); toast("No se pudieron cargar los datos. Revisá las reglas de Firestore.", true); }
renderAll();
resetForm({ keepMeta: false });
if (!guiones.length) toast("Empezá creando un ritmo: elegí “Crear ritmo nuevo…” en el formulario.");
hideLoading();
