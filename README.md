# Invitación Digital de Boda — Edwin & Andrea

Aplicación web estática de invitación de boda con confirmación de asistencia (RSVP) personalizada y conectada directamente a **Google Sheets** mediante **Google Apps Script**.

Cada invitado recibe un enlace único (`?id=CODIGO`) que muestra su nombre en el sobre interactivo, la cantidad exacta de lugares reservados en su honor y un formulario RSVP adaptado a su pase.

---

## Estructura del Proyecto

| Archivo | Descripción |
| --- | --- |
| `index.html` | Estructura principal de la invitación (sobre interactivo, portada, calendario, contador, itinerario, ubicaciones, vestimenta, lluvia de sobres y formulario RSVP). |
| `css/styles.css` | Estilos personalizados, animaciones del sobre, sello de cera, indicadores de carga, alertas y barra de pruebas local. |
| `js/config.js` | Configuración de la URL de Apps Script, interruptor `USE_MOCK_DATA` y datos de prueba locales. |
| `js/rsvp-api.js` | Cliente API para leer y guardar confirmaciones (soporta modo local con `localStorage` y modo en vivo con Google Apps Script). |
| `js/app.js` | Lógica de interfaz: apertura del sobre, cuenta regresiva, carga del invitado y envío del formulario RSVP. |
| `apps-script/Code.gs` | Código backend para Google Sheets (`doGet` y `doPost` con bloqueo de escritura y validaciones). |
| `images/principal.jpeg` | Fotografía principal de los novios. |

---

## 1. Probar en Local (Modo Mock Opcional)

En `js/config.js` puedes activar `USE_MOCK_DATA: true` y cargar invitados de ejemplo dentro de `MOCK_GUESTS` si deseas hacer pruebas sin conectar Google Sheets (los cambios se guardan en `localStorage`).

Para probar directamente con tu hoja en vivo (`USE_MOCK_DATA: false`), abre `index.html` en tu navegador agregando el código de un invitado a la URL:

- `?id=TU_CODIGO`

Mientras `USE_MOCK_DATA` esté en `true`, aparecerá una barra flotante en la esquina inferior izquierda para alternar entre los invitados definidos en `MOCK_GUESTS` y un botón **Reset mock**. Esta barra desaparece automáticamente en modo en vivo.

---

## 2. Instalar el Backend en Google Sheets

Asegúrate de que tu hoja de Google Sheets contenga las siguientes columnas en la fila de encabezados (entre las filas 1 y 10):

`ID` | `Nombre` | `Acompaniantes` | `Numero Acompaniantes` | `Asistira` | `Acompaniantes confirmados.`

### Pasos de instalación

1. Abre tu hoja de cálculo en **Google Sheets**.
2. En el menú superior, haz clic en **Extensiones → Apps Script**.
3. Borra el código inicial del editor (`Code.gs`) y pega el contenido completo de `apps-script/Code.gs`.
4. *(Opcional)* Si tu archivo tiene varias pestañas y quieres forzar una en específico, escribe su nombre exacto en `CONFIG.SHEET_NAME` al inicio de `Code.gs`. Si lo dejas vacío (`''`), el script buscará automáticamente la primera pestaña con las columnas `ID` y `Nombre`.
5. Guarda el proyecto (icono de disquete o `Ctrl + S`).
6. Haz clic en **Implementar → Nueva implementación**.
7. En **Seleccionar tipo**, elige **Aplicación web**.
8. Configura las opciones así:
   - **Descripción:** `API RSVP Boda` (o el texto que prefieras)
   - **Ejecutar como:** `Yo` *(tu cuenta de Google)*
   - **Quién tiene acceso:** `Cualquier persona`
9. Haz clic en **Implementar**.
10. Si Google solicita permisos, autoriza el acceso a tu hoja de cálculo (*Revisar permisos → Elegir cuenta → Configuración avanzada → Ir al proyecto → Permitir*).
11. Copia la **URL de la aplicación web** generada (termina en `/exec`).

---

## 3. Conectar el Frontend (`js/config.js`)

Abre `js/config.js` y actualiza únicamente estas dos líneas:

```javascript
APPS_SCRIPT_URL: "https://script.google.com/macros/s/TU_ID_DE_IMPLEMENTACION/exec",
USE_MOCK_DATA: false,
```

Guarda el archivo y publica tu carpeta en cualquier hosting estático (GitHub Pages, Netlify, Vercel, Cloudflare Pages, etc.).

---

## 4. Importante al Actualizar `Code.gs`

Si en el futuro modificas cualquier línea de `Code.gs` en Apps Script, guardar el archivo **no actualiza** la aplicación web en producción automáticamente. Para aplicar tus cambios manteniendo la misma URL:

1. Haz clic en **Implementar → Administrar implementaciones**.
2. Selecciona tu implementación activa y haz clic en el icono de lápiz (**Editar**).
3. En **Versión**, selecciona **Nueva versión**.
4. Haz clic en **Implementar**.

---

## 5. Fórmulas en Google Sheets para Generar Enlaces

Suponiendo que la columna `A` contiene el `ID` (desde la fila `2`) y la columna `B` contiene el `Nombre`, puedes agregar columnas auxiliares en tu hoja de cálculo para generar los enlaces personalizados automáticamente.

### Enlace directo de la invitación

```excel
="https://tu-sitio.com/?id=" & A2
```

### Enlace opcional para compartir por WhatsApp

En Google Sheets en inglés:

```excel
="https://wa.me/?text=" & ENCODEURL("¡Hola " & B2 & "! Te compartimos la invitación a nuestra boda. Puedes ver todos los detalles y confirmar tu asistencia aquí: https://tu-sitio.com/?id=" & A2)
```

*(Si tu Google Sheets usa separadores regionales en español, reemplaza `,` por `;` si alguna fórmula requiere argumentos múltiples; `ENCODEURL` solo lleva un argumento y funciona igual en ambos idiomas).*
