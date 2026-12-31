# Pagos digitales: Gmail, Nequi y Bold

## Tabla y consulta de todos los días

Pagos digitales usa una tabla compacta, con los filtros de fecha y búsqueda en los encabezados, al igual que Movimientos. Columnas: fecha de operación (o recepción para mensajes ambiguos), plataforma, pagador/concepto, referencia, valor, estado y acciones con iconos y nombres accesibles. Se conserva el desplazamiento horizontal dentro de la tabla en pantallas pequeñas.

La fecha inicia en el día actual de Colombia. Al borrar la fecha se consultan todos los días sin restricciones de fecha en Gmail. Elegir una fecha conserva la consulta diaria por fecha de operación y el margen de recepción tardía. La actualización automática de 30 segundos continúa exclusivamente al consultar hoy; consultar todos los días requiere actualización manual. El pie suma los pagos detectados visibles, incluidos los pendientes ambiguos con importe positivo en pesos enteros. Los excluidos, importes ausentes y referencias con valores contradictorios no se suman. Movimientos recibe los importes contabilizados y conserva su estado pendiente, sin marcarlos como verificados; la búsqueda filtra este pie, mientras los indicadores superiores conservan el total de la fecha consultada o de todos los días. El ojo controla también el total del pie.

Los registros guardados de la misma cuenta configurada se muestran aun sin una consulta Gmail completada; se informa cuando solo se muestran datos guardados. No se mezclan cuentas. Los comprobantes consultados sustituyen su copia guardada al coincidir ID o referencia, evitando doble conteo. Los totales antiguos sin desglose aparecen como un resumen sin acciones de correo o verificación. Los traspasos a Movimientos se separan por fecha, incluso en una consulta de todos los días, y no fabrican un movimiento sin fecha.

Validación automatizada: consulta sin límites temporales, agrupación de dos días, deduplicación, total general y filtrado, tabla de siete columnas, datos guardados y separación por cuenta. Pendiente comprobación visual responsiva y OAuth real. Sin publicación ni despliegue de este ajuste.

## Pantalla de inicio y conexión

Los ojos del saldo de Separados, total del Histórico y Detectado por correo recuerdan de forma independiente si el usuario los dejó visibles u ocultos. La preferencia se conserva en este navegador al navegar, cambiar fechas y recargar, y se aplica al desbloquear la información. Al bloquear se limpia la presentación de importes, sin borrar la elección. Solo se guardan tres booleanos en `separados.visibility.v1`; no se guardan importes, tokens, correos ni contraseñas en esa preferencia. No forma parte de la copia financiera cifrada. Esto sustituye la ocultación automática del indicador al cambiar de módulo o fecha descrita anteriormente.

La aplicación abre siempre en Lista Separados, también después de recuperar acceso. Si existe configuración Gmail, intenta obtener la autorización sin cambiar la pantalla inicial. Si Google bloquea o cancela la ventana, el listado permanece disponible; la conexión se puede completar al abrir Pagos digitales. Al entrar a ese módulo se reutiliza un token vigente o se vuelve a solicitar conexión. No se fuerza la navegación a Gmail para usar los demás módulos. La consulta y la actualización periódica siguen limitadas al módulo de pagos visible. Esto sustituye el bloqueo de navegación descrito en la sección anterior de conexión requerida.

## Configurar Bold en la misma cuenta Gmail

La cuenta Gmail autorizada y el Client ID no cambian. En **Remitentes exactos confirmados** conservar `notificaciones@nequi.com.co` y añadir `no-responder@bold.co`. Si el mensaje recibido muestra como remitente una cuenta que lo reenvía, añadir también esa dirección exacta; no basta con encontrar «De: Bold» dentro del cuerpo. No se incluyen direcciones personales de la tienda en el código ni se añaden remitentes sin confirmación.

Se reconoce el comprobante «Compra por $... en ...» con encabezado «Transacción aprobada», Total positivo en COP entero, fecha `YYYY/MM/DD HH:mm:ss`, comercio coincidente e ID de transacción Bold. El total debe coincidir con asunto y encabezado; si aparecen subtotal y propina, se comprueba su relación con el total. Propina cero es válida y no se usa el extractor genérico de importes para sumar importes repetidos. El destinatario y quien reenvía no se convierten en pagadores. No se deduce banco ni importe neto después de comisiones.

Se admiten originales y un bloque de reenvío en texto o HTML. Para reenvíos con remitente cambiado se exigen tanto la dirección de Bold como la del remitente real en la lista confirmada, además del remitente y asunto originales coherentes en el bloque reenviado. Reenvíos múltiples, datos contradictorios o remitentes no autorizados quedan ambiguos y requieren revisión incluso si el importe se incluye en el total detectado. Adjuntos `message/rfc822` no se leen. Un reenvío autorizado sigue siendo información detectada por correo, no prueba bancaria de acreditación.

La consulta incluye Nequi, Bold y remitentes confirmados, con un margen de **30 días posteriores al día consultado** para localizar avisos tardíos. El intervalo exacto se aplica a la fecha de operación en Colombia, no a la fecha de recepción. Un correo recibido el 27 sobre una operación del 24 aparece al consultar el 24. Reenvíos con más de 30 días de retraso pueden quedar fuera. Este margen sustituye al de un día descrito en el flujo original.

Se evita duplicar originales y reenvíos mediante `bold:<ID de transacción>`, separado del espacio de referencias Nequi. El paso automático a Movimientos conserva proveedor y clave de operación para no mezclar plataformas. No se guardan cuerpos, imágenes, tarjetas ni tokens. La verificación se presenta como manual y su acción indica Bold o Nequi según el comprobante; el resumen combina ambas plataformas. Movimientos conserva su medio Digital agregado, sin crear una cuenta bancaria Bold ni simular liquidaciones.

Pruebas: `tests/digital-payments-bold.cjs` con datos ficticios del formato compartido, originales, reenvíos autorizados y no autorizados, HTML, fechas, total/propina, conflictos, deduplicación, recepción tardía y persistencia de proveedor; también conexión simulada con transferencia automática y verificación manual en Bold en `tests/digital-payments-connect.cjs`. No se encontraron los mensajes de prueba en el Gmail conectado a esta conversación: queda pendiente validar los MIME reales y OAuth en la cuenta de la aplicación. Sin publicación ni despliegue.

Consulta directamente Gmail mediante Google Identity Services (GIS) y el permiso exclusivo https://www.googleapis.com/auth/gmail.readonly. No requiere contraseña ni secreto de cliente ni servidor adicional. No instala dependencias.

## Configuración de Google Cloud

1. Abre https://console.cloud.google.com/ con la cuenta autorizada por la tienda. Selecciona o crea el proyecto **Koquetas Pagos Digitales**; no habilites facturación.
2. En API y servicios > Biblioteca, habilita Gmail API. En Google Auth Platform > Branding / Audience / Data Access, indica el nombre de aplicación, correo de soporte/desarrollador y audiencia externa (cuenta Gmail de consumidor). En modo de prueba agrega la dirección Gmail de la tienda como usuario de prueba. Selecciona exclusivamente Gmail API **gmail.readonly**.
3. En Clients crea un identificador OAuth **Web application**. Orígenes JavaScript autorizados: https://pablonarvaez20152016.github.io y http://localhost:8000 (orígenes, no rutas). No se necesita URI de redirección en este modelo de token por popup.
4. Copia únicamente el **Client ID** público terminado en .apps.googleusercontent.com (no el secreto). En Separados, abre Pagos digitales > Configuración Gmail. Introduce la cuenta Gmail autorizada por la tienda, el Client ID, y conserva el remitente confirmado de Nequi. Guarda. El navegador conserva esta configuración dentro de la bóveda cifrada, no en el repositorio.
5. Abre con HTTPS o localhost. En desarrollo usa node servidor.cjs y http://localhost:8000. Pulsa Conectar Gmail, selecciona la cuenta autorizada y revisa el permiso de solo lectura. La aplicación comprobará la dirección devuelta por users/me/profile antes de consultar correos. Si la cuenta no coincide, no se leerán mensajes.

Referencias: https://developers.google.com/identity/oauth2/web/guides/use-token-model ; https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid ; https://developers.google.com/workspace/gmail/api/auth/scopes ; https://developers.google.com/workspace/gmail/api/reference/rest/v1/users/messages/list .

## Flujo y límites

- Formato validado de correo: remitente notificaciones@nequi.com.co, asunto «Detalle de tu venta por Bre-B». Se exige encabezado Venta exitosa por $..., Monto coincidente positivo en pesos enteros, Estado Aprobada, Fecha válida DD/MM/YYYY HH:mm:ss en Colombia, y método QR Negocios Bre-B. Pagador, Banco, Referencia y Número de transacción se extraen únicamente si aparecen. No se infiere el banco a partir del nombre Nequi.
- Se excluyen salidas explícitas (p. ej. «¡Enviaste plata por Bre-B!»), onboarding/QR, devoluciones y estados rechazados. Otros formatos o remitentes, valores contradictorios, mensajes reenviados y datos insuficientes quedan pendientes y solo se suman si hay un importe positivo identificado. Ningún correo demuestra por sí solo la acreditación: el indicador de verificación se marca únicamente por una persona tras revisar Nequi.
- Se usan mensajes individuales, no hilos. La consulta usa segundos Unix y un margen de un día adicional para avisos tardíos; la fecha de transacción se filtra mediante el intervalo exacto [00:00 del día seleccionado, 00:00 del siguiente día) en America/Bogota. Si falta la fecha de operación, el correo aparece únicamente como ambiguo conforme a la recepción. Avisos con más de un día de retraso podrían no detectarse; el correo/Nequi sigue siendo la fuente para conciliar.
- Consulta inicial paginada, las actualizaciones vuelven a listar los IDs y solo descargan mensajes nuevos durante la sesión. Se evita duplicar un ID o la referencia Nequi confiable; referencias con valores en conflicto quedan pendientes sin sumarse.
- La búsqueda filtra la lista por pagador, valor, referencia y número de transacción, no altera el resumen total del día. Excluir retira un movimiento de los totales; se puede restaurar. Verificar exige confirmación manual. No se registra abono ni modifica saldo ni datos de Separados.
- Las decisiones (identificadores, referencia y estado asociados a la cuenta) y configuración se guardan dentro de la bóveda cifrada existente; no se persisten contenido completo de correo, tokens ni los movimientos extraídos. El correo HTML se interpreta localmente como texto, sin cargar imágenes o seguir enlaces. El acceso al correo original abre Gmail directamente.
- El token solo reside en memoria y se limpia al desconectarse, bloquear, restaurar o expirar. Al expirar se requiere una nueva autorización iniciada por el usuario. El temporizador actualiza cada 30 segundos únicamente al consultar el día actual de Colombia y mientras la pantalla está abierta, visible, desbloqueada y conectada. No hay tareas en segundo plano con la aplicación cerrada.
- Gmail readonly es alcance restringido: Google puede exigir verificación y requisitos de seguridad antes de publicar una app para usuarios externos; uso o almacenamiento/transmisión de datos restringidos por servidores puede exigir una evaluación. Aquí no se envían datos del correo a servidores adicionales ni se crean copias de esos datos. En modo Testing se permiten hasta 100 usuarios de prueba, y la autorización puede expirar a los siete días. Google documenta una modalidad Personal para un único creador, si está disponible; no seleccionar sin confirmar el alcance de uso y la cuenta creadora (la modalidad es inmutable). Consulta https://support.google.com/cloud/answer/15544987 y https://support.google.com/cloud/answer/13464323. No se habilita facturación, ni se publica el consentimiento/OAuth sin autorización. No se realizan consultas a Nequi ni al banco: la conciliación manual sigue siendo necesaria.
- Pruebas sintéticas: node tests/digital-payments.cjs. No usar correos, nombres, cantidades ni referencias de clientes reales en código o pruebas. No hacer push ni desplegar hasta que el propietario autorice.


## Pruebas ejecutadas (datos sintéticos)

- Sintaxis: node --check app.js y servidor.cjs; suites existentes de formato e Histórico y tests/digital-payments.cjs; git diff --check, sin errores.
- Edge en perfil aislado, usando el sitio existente http://localhost:8000/: creación de bóveda ficticia, configuración cifrada, alcance exacto, rechazo de perfil incorrecto antes de listar, respuesta Gmail de prueba, sumas, verificar/excluir, reapertura de bóveda cifrada, filtro de búsqueda, expiración y limpieza al bloquear. No se usó el correo real ni se cambiaron datos reales.
- Anchuras 320, 360, 390, 430, 768 y 1280 px con nombres largos; sin desplazamiento horizontal del documento o del módulo. Sin excepciones JavaScript.
- Pendiente de autorización: conexión OAuth y consulta con el cliente Google Cloud real. Pendientes también dispositivos físicos, recorrido completo de teclado, zoom al 200 % y lector de pantalla.

## Conexión requerida al ingresar

Si hay Client ID y cuenta Gmail válidos guardados, al iniciar sesión (también al recuperar acceso) se abre Pagos digitales y se solicita autorización mediante Google Identity Services. La navegación hacia los demás módulos permanece en Pagos digitales hasta que exista un token vigente y el perfil de Google coincida con la cuenta configurada. Sin configuración no se bloquean los demás módulos: al abrir Pagos digitales se despliega la configuración y, al guardarla, se inicia la conexión.

La autorización de Google requiere consentimiento y puede requerir un clic adicional en Conectar Gmail cuando el navegador bloquea ventanas emergentes. No hay reintentos automáticos repetidos tras cancelar o rechazar. Se conserva el alcance exclusivo gmail.readonly, la validación de perfil, la expiración y la limpieza al bloquear. Los tokens siguen solo en memoria. La obligación es un flujo de la aplicación local, no un permiso de servidor.

Validación sintética: tests/digital-payments-connect.cjs (conexión configurada, guardado de configuración, carga diferida de GIS, ausencia de ventanas duplicadas, cancelación al bloquear, cuenta incorrecta y conexión exitosa) y prueba de navegación en tests/movements.cjs. Pendiente autorización con Google real y comprobación del bloqueo de ventanas en navegador.

## Evitar selección repetida de cuenta

La solicitud usa prompt vacío y mantiene login_hint con la cuenta configurada, en vez de forzar select_account en cada conexión. Si Google conserva sesión y autorización puede omitir la elección repetida. No se garantiza ausencia de ventana: el modelo de token utiliza popup, las autorizaciones expiran y Google puede solicitar ingreso o consentimiento. Tras recargar se obtiene una autorización nueva porque el token anterior solo estaba en memoria. Se mantiene la comprobación de perfil antes de leer correos.

Referencia: https://developers.google.com/identity/oauth2/web/reference/js-reference#TokenClientConfig y https://developers.google.com/identity/oauth2/web/guides/use-token-model . Sintaxis y pruebas de conexión, pagos y movimientos correctas; pendiente validación con sesión Google real. Sin despliegue.

## Visibilidad del total detectado

El indicador Detectado por correo muestra **** por defecto y un botón de ojo para revelar u ocultar el importe. El estado se mantiene solo en memoria y vuelve a ocultarse al salir del módulo, cambiar de fecha o desconectar/bloquear. No modifica cifras, verificación, registros individuales ni traspaso a Movimientos. Se conserva la indicación de dato no consultado (—) al revelar antes de cargar. El control incluye nombre accesible, aria-pressed, aria-controls y foco visible.

Verificados importe oculto inicial, revelado, ocultación y estado accesible mediante la prueba de conexión. Sintaxis y suites existentes correctas. Pendiente revisión visual. Sin despliegue.
