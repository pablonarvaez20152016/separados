# Levantamiento de requisitos: listado de Separados

## 1. Identificación y propósito

- Proyecto: Separados de Koquetas Boutique.
- Módulo: Lista de separados y operaciones iniciadas desde ella.
- Fecha del levantamiento: 09/12/2026.
- Fuente: código local de la rama `developer`, commit `4457aa4`.
- Tipo: especificación del estado implementado (AS-IS), no una propuesta de nuevas funciones.
- Evidencia: inspección de `app.js`, `index.html`, `style.css`, `README.md` y documentación del proyecto. No incluye una nueva validación visual ni pruebas de usuario.

Este documento explica qué hace el módulo, sus reglas y su presentación. Puede
servir como referencia para construir otra aplicación, pero las decisiones propias
de este proyecto deben confirmarse antes de trasladarlas a otro negocio.

## 2. Objetivo del negocio

Permitir que el personal consulte los separados pendientes, identifique vencimientos,
registre abonos, revise prendas y contacte a las clientas. La lista debe facilitar
la operación cotidiana en PC y celular sin perder trazabilidad de los cambios.

### Alcance

- Indicadores, búsqueda, filtros, orden y visualización de separados activos.
- Abonar, ver detalle, notificar, extender, editar, invitar a redes y eliminar.
- Paso a Histórico por pago completo, eliminación o falta de retiro.
- Registro de actividad y confirmaciones de notificación relacionadas.

### Fuera de alcance o inexistente

- Caja, inventario, facturación y sincronización con otro sistema.
- Sincronización automática entre dispositivos.
- Envío automático, comprobación de entrega o lectura de WhatsApp.
- Roles y permisos respaldados por un servidor.
- Paginación, ordenación configurable y exportación del listado de separados.
- Automatismos que actúen mientras la página está cerrada.

## 3. Actores y condiciones de acceso

| Actor | Participación |
|---|---|
| Empleado/a | Abre la copia local, consulta y realiza operaciones. Su nombre identifica la actividad. |
| Clienta | Es destinataria de mensajes; no accede a un portal de autoservicio en esta app. |
| Navegador | Calcula, valida y guarda la información cifrada localmente. |
| WhatsApp | Se abre con un mensaje preparado; el envío se realiza fuera de la app. |

Precondición general: el empleado ha desbloqueado o creado una copia local.
El nombre del empleado no equivale a una cuenta de servidor ni establece permisos.

## 4. Información del dominio

| Entidad/campo | Significado y uso |
|---|---|
| Separado: `id` | Identificador estable generado al crear el registro. |
| `client`, `phone` | Nombre y teléfono de la clienta. |
| `garments` | Prendas: descripción, marca, color, cantidad y valor unitario. |
| `description`, `brand` | Resumen de referencias y marcas del separado. |
| `total` | Valor total de las prendas, en pesos enteros. |
| `createdDate`, `due` | Fecha civil de inicio y vencimiento, almacenadas como `YYYY-MM-DD`. |
| `payments` | Abonos con importe, nota, empleado, fecha y, cuando corresponde, días de extensión. |
| `extensions` | Excepciones con vencimiento anterior/nuevo, motivo, empleado y fecha. |
| `createdBy`, `updatedBy` | Empleado que crea o modifica el separado. |
| `deletedAt`, `deletedBy` | Marca de eliminación lógica y empleado responsable. |
| `nonPickup` | Anulación por falta de retiro: fecha, empleado, comentario y evidencias. |
| Notificación | Separado, cliente, teléfono, referencia, vencimiento, canal, empleado y fecha; redes añade `purpose: social`. |
| Actividad | Acción, detalle, empleado y timestamp. |

Importes, cantidades, identificadores y fechas se almacenan como datos, no como
cadenas monetarias formateadas. El texto visible «Abono» en móvil representa el
**acumulado abonado**, no exclusivamente el último pago.

## 5. Reglas de negocio verificadas

| ID | Regla actual |
|---|---|
| RN-01 | Subtotal de una prenda = cantidad × valor unitario. Total = suma de subtotales. |
| RN-02 | Abonado = suma de importes de los abonos. Saldo = `max(0, total − abonado)`. |
| RN-03 | Es histórico si tiene eliminación, falta de retiro o saldo cero. Solo los demás aparecen en Lista. |
| RN-04 | Días restantes = diferencia en días civiles entre vencimiento y fecha actual según `remaining()`. Negativo significa vencido; cero, vence hoy. |
| RN-05 | Al crear, el vencimiento parte de un mes calendario desde el inicio; si no existe ese día, se usa el último día del mes. |
| RN-06 | El abono inicial no añade los 15 días de los pagos posteriores. |
| RN-07 | Cada abono registrado desde Abonar añade 15 días calendario al vencimiento vigente, aunque el pago complete el saldo. Se conserva `extensionDays: 15` en ese pago. |
| RN-08 | El abono debe ser un entero seguro, mayor que cero y menor o igual al saldo; el separado debe seguir activo. |
| RN-09 | Extender por excepción está permitido en cualquier separado activo, incluso antes de vencer. Propone vencimiento actual +15 días, pero permite otra fecha posterior con motivo obligatorio. |
| RN-10 | Con excepciones registradas, la fecha de inicio se bloquea al editar. Sin ellas, el cálculo conserva los días añadidos por pagos al recalcular desde un nuevo inicio. |
| RN-11 | En edición, el abono inicial queda bloqueado. No se permite reducir el total por debajo de lo ya abonado. |
| RN-12 | Eliminar mueve a Histórico conservando datos y abonos. Borrar definitivamente es una operación distinta. |
| RN-13 | No retirado exige vencimiento anterior a hoy y comentario; desde Lista solo se ofrece para separados activos. La evidencia adicional es opcional y no puede tener fecha futura. |
| RN-14 | Confirmar una notificación es una declaración manual del empleado; no prueba envío, entrega ni lectura. |
| RN-15 | Un fallo al guardar un abono restaura abonos y vencimiento anteriores. Extensiones y eliminaciones también conservan/restauran el estado previo al fallar el guardado. |

Los cálculos no deben reconstruirse a partir de textos como «$ 38.000» ni de etiquetas
visuales. Las comprobaciones locales no constituyen una frontera de seguridad de servidor.

## 6. Requisitos funcionales del listado

| ID | Requisito y comportamiento observable |
|---|---|
| RF-01 | Mostrar únicamente separados activos, ordenados por vencimiento ascendente. |
| RF-02 | Mostrar cantidad de activos, cantidad por vencer o vencidos y suma de saldos activos. Los indicadores no se reducen al aplicar búsqueda o filtro rápido. |
| RF-03 | Ocultar inicialmente el saldo general y permitir mostrarlo/ocultarlo con un botón de ojo. Los saldos individuales permanecen visibles. |
| RF-04 | Buscar por coincidencia parcial en nombre, teléfono, descripción o marca, sin distinguir mayúsculas/minúsculas y quitando espacios de los extremos de la consulta. No se promete normalización de tildes o formato telefónico. |
| RF-05 | Permitir anticipación de 3, 7, 15 o 30 días; valor inicial de 7 días. Modifica los estados de proximidad y el indicador correspondiente. No oculta registros por sí sola. |
| RF-06 | Ofrecer filtros rápidos solo en móvil: Todos, Vigentes, Por vencer y Vencidos. Se combinan con búsqueda. |
| RF-07 | Mostrar mensaje «No hay separados que coincidan.» si Lista queda vacía, tanto sin datos como sin coincidencias. |
| RF-08 | Abonar abre un diálogo con saldo e importe precargado igual al saldo; permite cambiarlo y añadir nota. Deshabilita el envío durante el guardado. |
| RF-09 | Tras guardar un abono, actualizar saldo, vencimiento, indicadores y lista. Si saldo llega a cero, retirar de Lista e incluir en Histórico. |
| RF-10 | Ver detalle abre datos del separado, prendas, métricas financieras, empleado e historial de abonos/extensiones; muestra información de falta de retiro cuando existe. |
| RF-11 | Notificar abre un mensaje editable para WhatsApp; adapta texto y título si está vencido. Impedir abrir un mensaje vacío. |
| RF-12 | Al abrir WhatsApp, permitir confirmar «Marcar como notificado». Cancelar o cerrar no guarda una nueva confirmación. |
| RF-13 | Redes abre la invitación corporativa y solicita confirmación manual. Una invitación confirmada asociada al separado habilita su indicador de redes en Lista. |
| RF-14 | Mostrar menú contextual con acciones disponibles, sin reservar lugares para las no aplicables. Validar disponibilidad también al despachar acciones. |
| RF-15 | Extender guarda la fecha anterior, nueva fecha, motivo y empleado; refresca la lista sin crear un abono. |
| RF-16 | Editar reutiliza el formulario existente y conserva el historial de pagos y excepciones. |
| RF-17 | Eliminar solicita confirmación propia con nombre e impacto. Al confirmar guarda total, abonado y saldo en Actividad y retira el registro de Lista. |
| RF-18 | No retirado abre comentario y evidencias; al confirmar guarda la anulación y abre Histórico filtrado por ese estado. |

### Definición exacta de filtros y contadores

Sea `d` el número de días restantes y `a` la anticipación seleccionada:

| Elemento | Condición |
|---|---|
| Todos | Todos los activos que coincidan con la búsqueda. |
| Vigentes (filtro móvil) | `d > a`: activos fuera de la ventana de proximidad. |
| Por vencer | `0 ≤ d ≤ a`, incluye los que vencen hoy. |
| Vencidos | `d < 0`. |
| Indicador «Por vencer o vencidos» | Activos con `d ≤ a`, incluidos los vencidos. |

«Vigentes» es aquí el nombre del filtro exclusivo, no un sinónimo de todos los no
vencidos. Al pasar a escritorio, el filtro rápido deja de aplicarse. Su selección
en memoria se conserva al regresar a móvil mientras no se recargue la página.

### Disponibilidad de acciones

| Acción | Activo no vencido | Activo vencido | Histórico |
|---|---|---|---|
| Abonar | Sí | Sí | No |
| Ver detalle | Sí | Sí | Sí |
| Notificar | Sí | Sí | No |
| Extender | Sí | Sí | No |
| Editar | Sí | Sí | No |
| Redes | Con teléfono válido | Con teléfono válido | Con teléfono válido |
| No retirado | No | Sí | No en el menú |
| Eliminar hacia Histórico | Sí | Sí | No |
| Eliminar definitivamente | No | No | Botón visible para registros marcados como eliminados |

Hay una diferencia técnica a conservar como hallazgo, no como regla deseada:
`reservationActionAllowed(record, 'purge')` admite cualquier histórico, aunque la
interfaz muestra el botón de borrado definitivo únicamente cuando existe `deletedAt`.
No inventar roles/permisos para explicar esta diferencia.

## 7. Requisitos de presentación

### Escritorio: desde 768 px

Tabla con columnas: clienta/teléfono, acciones, referencia/marca, inicio,
vencimiento/estado, total, abonado y saldo. Botones Abonar, ojo y tres puntos en
una línea. Los indicadores se mantienen encima. Las tablas extensas pueden tener
desplazamiento dentro de su contenedor.

### Móvil: hasta 767 px

- Indicadores en una banda de tres columnas con separadores suaves.
- Búsqueda y anticipación con iconos en una fila; filtros rápidos debajo.
- Cada separado tiene nombre y referencia a la izquierda, saldo a la derecha.
- Junto al nombre, vistos de redes cuando hay invitación confirmada.
- Estado de vencimiento a la izquierda; acumulado abonado con etiqueta «Abono» a la derecha.
- Acciones alineadas al final: Abonar, ojo y tres puntos verticales.
- Teléfono, total y fecha inicial no se muestran en la fila; siguen disponibles en detalle.
- La fecha de vencimiento no ocupa una columna móvil: el estado de un vigente
  puede mostrar «Vence el DD/MM/YYYY»; en próximos/vencidos muestra días u hoy.
- Nombres y referencias pueden crecer; no fijar una altura que recorte información.
- Conservar navegación inferior y espacio para que no tape los últimos registros.

Esquema de la fila actual:

```text
Nombre clienta ✓✓                       $ 38.000
Referencia de prendas                     Saldo
Vencido hace 32 días              Abono: $ 20.000
                              [Abonar] [ojo] [⋮]
```

Los vistos significan «invitación a redes registrada como enviada» y deben tener
descripción accesible. No indican confirmación de WhatsApp ni todos los tipos de avisos.

### Menú flotante y estados

- Capa DOM independiente de las filas, con hasta cuatro opciones por fila.
- Ancho adaptable al número de acciones; fondo blanco translúcido y desenfoque.
- Cierre al seleccionar, pulsar fuera o Escape; solo un menú de separados abierto.
- Ajuste de posición para bordes y cambios de viewport.
- Fucsia para acciones normales; rojo para No retirado y Eliminar.
- Estado móvil: verde vigente, ámbar próximo/incluido hoy, rojo vencido; siempre con texto.
- En escritorio, `status()` asigna hoy a la clase `late`, mientras móvil lo agrupa
  en próximos. Es una diferencia actual, no una exigencia para una futura app.

### Estándar y limitaciones verificables

Usar `docs/ESTANDAR_UX_UI.md`: campos móviles de 16 px, metas de 12–13 px,
nombre de 14 px, saldo de 16 px y áreas táctiles de 44 px; tokens existentes.
Dinero COP entero mediante `money()`, fecha civil mediante `formatCivilDate()` y
timestamp mediante `formatTimestamp()`. No copiar formatos manuales nuevos.

El código heredado aún muestra fechas ISO en partes del escritorio y mensajes.
El perfil visual es Bogotá, pero `remaining()` utiliza el día local del navegador.
Para replicar exactamente la app, registrar estas diferencias; para corregirlas,
solicitar una decisión explícita y sus pruebas, sin cambiar plazos accidentalmente.

## 8. Paneles complementarios

- Vencidos: activos con días negativos, ordenados por vencimiento.
- Próximos vencimientos: hasta cinco activos no vencidos, ordenados por fecha;
  no restringe esos cinco a la anticipación elegida.
- Referencias más separadas: primeras cinco por frecuencia; cada referencia se
  cuenta una vez por separado, no por cantidad de prendas. Excluye eliminados y
  no retirados, pero puede incluir pagados. Desempata por nombre.
- Estos paneles no responden a la búsqueda ni al filtro rápido del listado.

## 9. Criterios de aceptación reproducibles

Los siguientes son casos para verificar una réplica; su inclusión no afirma que
se hayan ejecutado durante este levantamiento. Usar datos ficticios y fecha controlada.

| ID | Dado / Cuando / Entonces |
|---|---|
| CA-01 | Dado un activo, un pagado, un eliminado y un no retirado, al abrir Lista solo aparece el activo. |
| CA-02 | Dado total 178.000 y abonos 40.000, mostrar saldo 138.000 y abonado 40.000. |
| CA-03 | Dado abono posterior de 20.000 y vencimiento 10/12/2026, guardar reduce saldo en 20.000 y deja vencimiento 25/12/2026. |
| CA-04 | Si el guardado anterior falla, abonos y vencimiento vuelven al estado previo y aparece error. |
| CA-05 | Dado saldo 38.000, rechazar abonos 0, negativos, fraccionarios o superiores a 38.000. |
| CA-06 | Al completar el saldo, el registro desaparece de Lista y aparece en Histórico. |
| CA-07 | Con anticipación 7, Por vencer incluye d=0 y d=7, pero no d=8 ni d=-1. Vigentes incluye d=8; Vencidos incluye d=-1. |
| CA-08 | Al buscar parte de una marca o nombre sin distinguir mayúsculas, mostrar coincidencias ordenadas por vencimiento. Los indicadores generales no cambian por esa búsqueda. |
| CA-09 | Al cambiar a escritorio, no aplicar el filtro rápido móvil. |
| CA-10 | Al abrir Lista, ocultar saldo general; el ojo lo muestra y vuelve a ocultarlo sin modificar datos ni saldos individuales. |
| CA-11 | Extender un activo no vencido es válido si hay motivo y fecha posterior; no requiere abono. |
| CA-12 | Abrir WhatsApp y cancelar la confirmación no crea notificación. Confirmar redes crea la marca y los vistos. |
| CA-13 | Modificar el mensaje cambia el texto de la URL de WhatsApp; dejarlo vacío impide continuar. |
| CA-14 | Cancelar eliminación no altera datos. Confirmarla mueve a Histórico y registra importes en Actividad. |
| CA-15 | No retirado no aparece para un activo que vence hoy; sí para uno vencido. Requiere comentario al guardar. |
| CA-16 | Abrir el menú no aumenta la fila; abrir otro cierra el anterior; Escape lo cierra. |
| CA-17 | A 320/360/390/430 px, nombres y montos largos no se superponen; a 768/1280 px se presenta la tabla de escritorio. |

## 10. Arquitectura y requisitos no funcionales

- HTML, JavaScript y CSS sin dependencias nuevas ni framework obligatorio.
- Datos locales cifrados AES-256-GCM; derivación PBKDF2-SHA-256 de 600.000 iteraciones.
- Conservar copia de seguridad y recuperación; no introducir almacenamiento remoto por inferencia.
- Separar presentación y formato de cálculos y validaciones de negocio.
- Entradas del usuario escapadas antes de insertarlas como HTML.
- Preservar datos ante errores y evitar confirmar como exitosas operaciones no guardadas.
- Usar etiquetas accesibles, foco visible, teclado y estados no dependientes solo de color.
- Estos últimos puntos son obligaciones de aceptación del estándar, no una certificación
  de que toda la app ya cumpla contraste, lectores de pantalla o zoom 200 %.

## 11. Trazabilidad hacia el código

| Requisitos | Fuentes principales |
|---|---|
| RN-01 a RN-03 | `garmentValue`, `garmentTotal`, `balance`, `isHistorical` |
| RN-04 a RN-10 | `remaining`, `addMonth`, `dueFromStart`, `paymentExtensionDays`, handlers de abono/extensión |
| RN-11 | `openEditor`, envío de `editForm` |
| RF-01 a RF-07 | `render`, `matchesListQuickFilter`, `renderBalance`, controles `search` y `days` |
| RF-08 a RF-10 | `handleReservationAction`, envío de `paymentForm`, `openReservationDetail` |
| RF-11 a RF-13 | `openReminder`, `updateReminderLink`, `confirmNotification`, `saveReminder`, `saveSocialNotification` |
| RF-14 | `reservationActionAllowed`, `reservationMenuOptions`, `positionReservationMenu` |
| RF-15 a RF-18 | `extensionForm`, `editForm`, `removeReservation`, `deleteReservationForm`, `nonPickupForm` |
| Presentación | `reservationRows`, `index.html`, selectores `#reservationsView #list` en `style.css` |
| Paneles | `renderInsights` |

## 12. Uso de este levantamiento con una IA

Entregar esta especificación junto con el estándar visual, ejemplos de pantalla y
datos ficticios. Solicitar primero que la IA identifique contradicciones; después,
que proponga componentes, modelo de datos y casos de prueba trazados a estos IDs.
No pedir únicamente «una app de separados»: dejaría sin definir reglas críticas.

Antes de usarla en otro proyecto, decidir expresamente si se mantienen los 15 días
por abono, la definición exclusiva de Vigentes, el saldo cero como Retirado y el
almacenamiento local. No convertir hallazgos heredados en requisitos nuevos por accidente.

## 13. Metodología y bibliografía de apoyo

Consultar [Metodología y bibliografía](METODOLOGIA_Y_BIBLIOGRAFIA.md) para entender
la relación de este formato con DDD, EventStorming, Example Mapping, BDD y entregas
pequeñas verificadas, además de prácticas documentadas por Meta, Basecamp y Netflix.
Es una fundamentación posterior del enfoque documental; el levantamiento original
se basó en inspección del código, no en aplicar formalmente todas esas metodologías.
