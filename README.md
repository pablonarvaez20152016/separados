# Separados

Aplicación independiente para controlar separados y abonos. El proyecto original no se modifica ni se conecta automáticamente: los registros deben ingresarse o importarse desde una copia de esta aplicación. Los abonos aquí registrados **no actualizan caja, inventario ni el sistema existente**.

## Vista móvil de Movimientos

El componente React de `cash-mobile.tsx` usa los movimientos calculados por `movements.js`. El formulario, los filtros y las operaciones de caja se comparten con escritorio. En el móvil usa **+** para registrar, toca la fila para ver el detalle y abre **Ver pagos** en Ventas digitales para desplegar el grupo. **Σ Sumar** activa la selección de importes.

Los archivos compilados `cash-mobile.js` y `cash-mobile.css` se sirven localmente y se incluyen en GitHub Pages. Para modificar el componente o sus estilos en `cash-source.css`, ejecuta `npm ci` y después `npm run build` con Node.js 24. Incluye ambos archivos generados al publicar cambios. No hace falta instalar dependencias para abrir la versión ya compilada.

Ejecuta `npm run test:mobile` con Microsoft Edge instalado para probar en un perfil temporal con datos ficticios. La prueba incluye anchos de 320, 360, 390, 412 y 767 px y la transición a escritorio. Usa `BROWSER_CHANNEL` para indicar otro canal de Chromium disponible en Playwright.

## Publicar en GitHub Pages

1. Crea un repositorio llamado `separados` y sube el contenido de esta carpeta a su raíz. No incluyas copias de seguridad ni contraseñas en el repositorio.
2. En GitHub, abre **Settings → Pages**, selecciona **Deploy from a branch**, rama `main` y carpeta `/ (root)`; guarda.
3. Abre la dirección HTTPS que muestra Pages y crea una contraseña de al menos 12 caracteres. Comparte la URL solo si lo deseas: GitHub Pages puede ser público, pero los datos se cifran localmente.

Para probar en local, instala Node.js y abre PowerShell en la carpeta del proyecto. Ejecuta:

```powershell
node .\servidor.cjs
```

Abre [Separados en local](http://localhost:8000). Mantén PowerShell abierto mientras pruebas. Pulsa Ctrl+C para detener el servidor.

## Seguridad y respaldo

Los registros se cifran en el navegador con AES-256-GCM y una clave derivada de la contraseña mediante PBKDF2-SHA-256 (600.000 iteraciones). La contraseña no se almacena. Cada navegador mantiene su copia de los datos. Puedes trasladarlos a otro dispositivo mediante el archivo cifrado. Exporta regularmente una copia cifrada y guárdala en un lugar seguro; para restaurar se necesita la contraseña usada al exportarla. Borrar datos del navegador también elimina los registros locales. El cifrado no protege frente a malware, extensiones maliciosas o una versión del sitio alterada; protege tu cuenta de GitHub con 2FA y controla quién puede publicar el sitio.

## Uso

Registra cliente, teléfono, descripción, valor y abono inicial. Elige la fecha de inicio del separado; el vencimiento inicial se calcula a un mes calendario desde esa fecha (si el siguiente mes no tiene ese día, se usa su último día). Cada abono registrado despu?s de crear el separado suma 15 d?as calendario al vencimiento vigente. Para un caso excepcional, usa **Extender por excepción**: se proponen 15 días desde el vencimiento actual, puedes elegir una fecha posterior y debes registrar un motivo. El historial aparece en **Ver abonos**. Los separados existentes conservan su vencimiento hasta que edites su fecha de inicio. Si ya tienen una excepción de plazo, la fecha de inicio queda bloqueada para conservar su historial y vencimiento. Agrega abonos desde la tarjeta; cuando el saldo llega a cero aparece como pagado. Las alertas de vencimiento se calculan al abrir o usar la página; no hay notificaciones automáticas con la página cerrada. Usa **Enviar recordatorio** o **Notificar vencimiento** para abrir WhatsApp con un mensaje preparado. Después de enviarlo, confirma el envío en la app para registrarlo en el historial.

## Relación con el sistema actual

En el proyecto existente, `SeparatedPage.tsx` agrupa prendas, registra abonos y presenta el saldo. El servidor maneja abonos, movimientos de caja, inventario y liberación al vencer; algunas consultas ejecutan la liberación. Esta aplicación conserva un control independiente para no provocar esos efectos. Si se requiere sincronización real, hace falta un servidor accesible por HTTPS con autenticación y autorización del propietario, y acordar cómo integrar de forma segura las operaciones existentes.

Para invitar a una clienta a seguir las redes de Koquetas Boutique, pulsa **Invitar a redes** en su tarjeta. La aplicación prepara un mensaje con los enlaces de TikTok e Instagram y abre WhatsApp para revisarlo y enviarlo manualmente. La app no envía mensajes automáticamente ni comprueba su entrega.

## Importar contactos de Google

En contacts.google.com selecciona los contactos y usa Exportar → CSV de Google. En la aplicación usa **Importar contactos CSV**. Solo se importan nombre y primer teléfono, se omiten contactos sin esos datos y se evitan duplicados por nombre y teléfono. Puedes seleccionar un contacto al crear un separado o preparar una invitación desde la lista. Los contactos se cifran y se incluyen en la copia de seguridad; el archivo CSV exportado de Google no está cifrado por esta aplicación. No hay sincronización automática con Google.

En la lista de contactos, después de enviar el mensaje por WhatsApp, usa **Marcar como enviado** para confirmar el envío; la marca se guarda cifrada y se incluye en la copia de seguridad. Puedes desmarcarla si fue un error. Abrir el borrador no confirma que el mensaje se haya enviado.

## Código de recuperación y copia al salir

Al crear la cuenta se activa el código de recuperación. Usa **Abrir borrador de correo** si quieres enviártelo desde tu aplicación de correo. Si ya tienes una cuenta, puedes crear o reemplazar el código en **Recuperación de acceso**. El código permite cambiar la contraseña si la olvidas. Solo funciona para los datos o copias que se hayan guardado después de activarlo. Un código nuevo invalida el anterior para copias posteriores; conserva el anterior si necesitas abrir copias antiguas. El código y la copia deben guardarse por separado.

Para salir, pulsa **Salir**. El nombre sugerido comienza con la fecha local de Colombia, por ejemplo, `2026-11-28-separados-copia-cifrada.json`. Según el navegador, puedes elegir dónde guardar el archivo o se iniciará una descarga. Para continuar en otro dispositivo, abre la app, usa **Sincronizar con archivo** y escribe la contraseña con la que guardaste la copia. Si ya hay datos en ese navegador, la app te pedirá confirmar su reemplazo. Cancelar el selector mantiene la aplicación abierta. Cerrar la pestaña o el navegador no garantiza una copia. Para recuperar, usa **Recuperar con código** en la pantalla de acceso y, si es necesario, selecciona una copia cifrada. La recuperación desde una copia reemplaza los datos locales tras confirmación.

## Pipeline educativo

Consulta [la guia de GitHub Actions](docs/PIPELINE_EDUCATIVO.md) para entender las verificaciones automaticas. Este pipeline de CI no fusiona ni despliega cambios.

Un pipeline fallido tampoco bloquea el merge por sí solo: para impedirlo hay que
proteger `main`, exigir pull requests y el check **Verificar sintaxis y formatos**,
y restringir las excepciones. La guía explica esta diferencia y la relación con
el despliegue independiente de GitHub Pages.
