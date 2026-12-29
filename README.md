# Nosso Pulso · Sala de estudio

Web de audios y videos para miembros, con login (Google o email), filtros por guion e instrumento, reproductor fijo y un panel para cargar material pegando links de YouTube o Drive.

Es HTML + JS puro (sin build). Solo necesita un proyecto de Firebase.

## Estructura

```
index.html          → redirige al login
login.html          → Google / email, pantalla de "cuenta en revisión"
biblioteca.html     → Audios y Videos (menú lateral, filtros, reproductor)
admin.html          → cargar material, editar, ordenar, guiones, usuarios
css/nosso.css       → paleta y estilos
js/firebase-config.js  ← AQUÍ pegás los datos de tu proyecto
js/firebase.js      → única capa que habla con Firebase
js/link-parser.js   → entiende links de YouTube y Drive
js/…                → login, biblioteca, admin, player, session, ui
firestore.rules     → reglas de seguridad (hay que publicarlas)
assets/logo.png
```

## Puesta en marcha (una sola vez)

1. **Crear el proyecto**: [console.firebase.google.com](https://console.firebase.google.com) → *Agregar proyecto* → "nosso-pulso" (podés desactivar Analytics).
2. **Registrar la app web**: en *Configuración del proyecto → Tus apps → `</>` (Web)*. Copiá el objeto `firebaseConfig` y pegalo en `js/firebase-config.js`.
3. **Authentication** → *Comenzar* → *Sign-in method*: activá **Google** y **Correo electrónico/contraseña**.
4. **Firestore Database** → *Crear base de datos* (modo producción, la región más cercana, por ejemplo `southamerica-east1`).
5. **Reglas**: en *Firestore → Reglas* pegá el contenido de `firestore.rules` y *Publicar*.
6. **Dominios autorizados**: *Authentication → Configuración → Dominios autorizados* → agregá el dominio donde publiques (ej. `el-dominio.vercel.app`). `localhost` ya viene.
7. **Publicar la web** (Vercel, Firebase Hosting o cualquier hosting estático): subí la carpeta tal cual. Para probar local: `npx serve .` y abrí `http://localhost:3000`.

## Crear el primer administrador

Nadie puede darse admin a sí mismo (las reglas lo impiden), así que el primero se hace a mano:

1. Entrá a la web y creá tu cuenta (Google o email). Vas a ver "Tu cuenta está en revisión".
2. En Firebase → *Firestore → colección `users` → tu documento*, editá:
   - `approved` → `true` (boolean)
   - `rol` → `admin` (string)
3. Recargá la web: ya entrás a la biblioteca y ves **Administrar** en el menú.

Desde ahí, los demás usuarios se aprueban en *Administrar → Usuarios*.

## Cargar material

*Administrar → Cargar material*:

1. Pegá el link (YouTube o Drive). Se detecta el servicio, se muestra la vista previa y, en YouTube, se completa el título.
2. Elegí **Audio** o **Video**, el **guion** (o creá uno nuevo) y, si querés, el **instrumento**.
3. Guardar. Aparece al instante para todos los miembros.

Links aceptados: `youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…`, `drive.google.com/file/d/…/view`, `drive.google.com/open?id=…`.

**Importante**
- **Drive**: el archivo debe estar compartido como *"Cualquier persona con el enlace"*, si no a los miembros les va a pedir permiso.
- **YouTube**: podés subir los videos como *No listados*. Tienen que permitir la reproducción en otros sitios.
- **Privacidad**: los links ya no están en el código de la web, y solo los reciben usuarios aprobados. Pero quien tenga el link de un video no listado o de un archivo de Drive "con enlace" puede abrirlo fuera de la web. Para material realmente privado habría que subir los archivos a Firebase Storage.

## Cómo suenan los audios

- **YouTube**: reproductor propio (play/pausa, barra de progreso, volumen, anterior/siguiente y avance automático). El video queda visible en un panel chico, como piden las condiciones de YouTube.
- **Drive**: se muestra el reproductor de Google dentro del panel (Drive no permite controlarlo desde afuera). Anterior/siguiente funcionan igual.

## Personalizar

- Colores: variables al comienzo de `css/nosso.css`.
- Logo: reemplazá `assets/logo.png`.
- Nuevas fuentes de links (Vimeo, SoundCloud…): se agregan en `js/link-parser.js` y `js/player.js`.

## Guiones (álbumes de práctica)

- **Ritmo** = la categoría de siempre (colección `guiones`, campo `guionId`): "Toque rumbero", "Obligados timbal", "6×8 vivo"…
- **Guion** = un grupo opcional de videos y audios para practicar juntos, en orden (colección `albumes`, campos `albumId` y `albumOrden` en cada material). Ejemplo: "Guion Bahia" = intro de timbal + ensayo con el corte.
- En el panel de admin: asignalo al cargar o editar un material (campo **Guion**) y ordená la práctica en la pestaña **Guiones** con las flechas.
- En la biblioteca, **Videos → Por guion** muestra una portada por guion; **Todos los videos** es la grilla con filtros de siempre.
- ⚠️ La colección `albumes` necesita la regla nueva de `firestore.rules`: hay que **publicarla en Firebase** (consola → Firestore → Reglas) o la web no puede leer los guiones.

## Favoritos

Cada miembro marca con la estrella audios y videos (tarjetas, filas de audio y página del video) y los ve juntos en la sección *Favoritos* del menú. Se guardan en `users/{uid}/favoritos/{materialId}`.
**Hay que publicar las reglas nuevas** (`firestore.rules`, bloque "Favoritos"): mientras no estén, las estrellas quedan ocultas y el resto de la biblioteca funciona igual.
# nossopulso
