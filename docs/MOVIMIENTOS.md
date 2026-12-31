# Movimientos: control local de efectivo y digital

Se agrega al menú con un icono de mano y monedas. No usa productos, roles, préstamos ni transferencias. No importa ventas anteriores ni crea abonos en Separados.

Vista móvil hasta 767 px: la tabla se presenta como filas compactas con descripción y fecha arriba, y Entrada, Salida y Saldo debajo. Texto de registros e importes de 13 px; metadatos de 12 px. Se ocultan las columnas Tipo, Cuenta, Omitir y Acciones, sin modificar los registros ni el orden de escritorio. La fecha y búsqueda siguen visibles. El desglose digital también se adapta al ancho disponible. Los importes largos pueden ocupar varias líneas. Se reutilizan las celdas, selección, edición rápida y el saldo acumulado de abajo hacia arriba. El formulario usa dos columnas para fecha/tipo y valor/medio, con nota y registro en una fila adaptable; campos y controles táctiles conservan 44 px y campos editables 16 px. Pruebas funcionales ejecutadas; validación visual en tamaños móviles y zoom pendiente.

Orden manual de filas: se retira el selector ascendente/descendente de Acciones. Mantener clic izquierdo sobre el asa de puntos y soltar antes o después de otra fila permite reordenar. Una línea indica el destino; acercar el cursor a los bordes de la pantalla desplaza la página. Alt + flecha arriba/abajo sobre el asa ofrece la alternativa de teclado. Las filas digitales agrupadas se mueven con su desglose. Arrastrar valores sigue reservado para seleccionar y sumar.

Ajuste posterior del formulario móvil: Valor, botón de descripción y botón + comparten fila. Medio y descripción se despliegan debajo cuando corresponda. Por solicitud del usuario, el tipo seleccionado usa 13 px y el campo Valor mide 36 px de alto; se conserva texto de 16 px en el importe y botones táctiles de 44 px. Esto sustituye la distribución y altura general del formulario móvil descritas arriba.

El orden se guarda como `movements.rowOrder` dentro de la bóveda cifrada y se conserva en exportación, importación y recuperación. Reordenar con filtros conserva el orden relativo de filas ocultas. Los registros nuevos sin posición guardada aparecen primero. El saldo acumulado se recalcula de abajo hacia arriba según el orden visible, sumando entradas y restando salidas desde cero, excluyendo las filas omitidas. Los totales finales, fechas e importes registrados no cambian al reordenar. Si falla el guardado se conserva el orden anterior. Pruebas automatizadas cubren arrastre, desplazamiento, teclado, persistencia, filtros, saldos recalculados y fallo de almacenamiento; pendiente validación visual en navegador y dispositivos reales.

Edición rápida de importes: doble clic en entradas o salidas habilita el campo; Enter guarda, Escape o perder el foco cancela. Disponible para ventas, gastos, saldos iniciales, otros ingresos, ajustes, total digital y sus registros desglosados. En ventas se modifica el total registrado (efectivo más digital), aunque la columna muestra el efectivo tras conciliar. El saldo acumulado y la compensación de conciliación son resultados calculados. Editar una base automática la convierte en saldo inicial de ese día, sin cambiar la configuración de otros días. Los importes de comprobantes Gmail editados manualmente pueden actualizarse otra vez al consultar el correo.

El formulario inicia con Venta total en una sesión nueva. Después de guardar correctamente un movimiento, los siguientes registros quedan por defecto en Gasto / salida. Cancelar o limpiar conserva ese valor; editar carga el tipo original del registro. Un error de validación o almacenamiento no cambia el tipo ni el registro. Al volver a iniciar sesión o recargar, el primer registro vuelve a proponer Venta total.

Sin fecha seleccionada, la tabla muestra juntos los registros de todas las fechas con cierre guardado; no incluye días todavía sin cerrar. Elegir una fecha muestra sus movimientos, con o sin cierre. Los digitales se agrupan por día y cada detalle puede expandirse independientemente. La suma y los filtros se aplican al conjunto mostrado. El botón Cierre de caja abre hoy cuando la fecha está vacía; con una fecha elegida abre ese día. El formulario conserva una fecha de registro informativa independiente del filtro. Guardar un movimiento sin filtrar fecha mantiene la vista de todos los cierres; el nuevo movimiento se verá al consultar su fecha o cerrar ese día. Esta vista sustituye la selección automática de hoy al entrar al módulo.

Los pagos Bold reconocidos se integran en el mismo grupo de ventas digitales. Se conservan el proveedor y la clave de transacción para distinguirlos de Nequi y evitar duplicados entre originales y reenvíos. El medio se presenta como Digital; los detalles y la verificación manual indican la plataforma. No se crea otra cuenta financiera ni se infiere acreditación bancaria. Consultar `PAGOS_DIGITALES_GMAIL.md` para autorizar remitentes Bold y de reenvío.

- Cada venta agrega un importe que incluye efectivo y digital. Ejemplo: 200.000 + 150.000 = 350.000. Si el digital verificado es 80.000, el efectivo de ventas es 270.000, no 350.000.
- En Pagos digitales, consultar la fecha, verificar los ingresos en Nequi y pulsar **Usar verificados en Movimientos**. Guarda un resumen por día; una actualización lo reemplaza. No se actualiza automáticamente al cambiar verificaciones. Si no hay ingresos digitales, guardar también el resumen de cero para distinguirlo de una fecha pendiente de consultar.
- El resumen guarda importe, fecha, cuenta Gmail y última consulta. No guarda correos ni tokens. Solo se admite un resumen digital por día; cambiar de cuenta exige confirmar el reemplazo.
- Saldo inicial, otros ingresos, gastos y ajustes afectan el medio elegido. Las ventas se distribuyen restando el resumen digital al efectivo y asignándolo a digital. No agregar de nuevo como otro ingreso lo ya incluido en ventas.
- Saldo acumulado hasta la fecha = saldos iniciales + ventas + otros ingresos + ajustes de entrada - gastos - ajustes de salida. La distribución entre efectivo y digital depende de que estén conciliados todos los días.
- Efectivo de ventas no incluye gastos ni saldo inicial. El cierre compara el contado con el efectivo esperado del día. Al terminar, guarda la diferencia como ajuste de caja.
- Editar reemplaza un registro; eliminar requiere confirmación. No se guarda historial de versiones. Los importes negativos resultantes se muestran, sin ocultarlos ni limitarlos a cero.
- Las descripciones son opcionales. No se determina el origen del digital ni se calcula ganancia. Un préstamo o transferencia se puede describir como ingreso/salida por ahora; no existe seguimiento de deuda ni vínculo entre dos operaciones.
- Los datos se guardan en la bóveda cifrada y se incluyen en exportación, restauración y recuperación. Copias antiguas abren con Movimientos vacío. Se mantiene el límite existente de 5 MB para importar archivos: es adecuado para esta prueba, pero no es almacenamiento ilimitado. Respaldar regularmente.

Archivos: movements.js (reglas y controlador), app.js (persistencia e integración), index.html, style.css, servidor.cjs y tests/movements.cjs. Sin dependencias nuevas.

Validación: sintaxis de los tres archivos JS, pruebas de movimientos con datos ficticios (conciliación, acumulados, edición, cierre, reemplazo digital y fallo de guardado), y suites existentes de formato, Histórico y pagos digitales. Pendiente validación visual a los seis anchos, zoom, teclado, dispositivos físicos y OAuth real. No se publicó ni desplegó.

## Tabla de registros

La tabla presenta Fecha, Concepto, Tipo, Cuenta, Categoría, Entrada, Salida, Saldo acumulado, Usuario, Omitir y Acciones. Reutiliza el tema del proyecto. El desplazamiento horizontal queda dentro del contenedor de la tabla, también en móvil, para conservar la estructura solicitada.

El digital verificado guardado aparece como una única fila derivada por fecha, incluso cuando su importe es cero. Actualizar el resumen reemplaza esa fila. Las filas de ventas presentan solo su componente efectivo en Entrada y muestran el total original y la parte digital descontada debajo del concepto. El descuento se aplica a las ventas en orden de registro hasta distribuir el resumen digital completo. No se presupone qué venta individual se pagó digitalmente. Si el digital supera el total de ventas, aparece una salida de conciliación en efectivo por la diferencia; así se conserva el neto y la discrepancia queda visible.

Los filtros por concepto, tipo y cuenta afectan únicamente la tabla. El acumulado empieza en cero para los registros filtrados del día, se calcula en orden de registro y puede mostrarse en orden inverso. No representa el saldo disponible acumulado de todos los días. Omitir permite simular exclusiones en entradas, salidas y saldo de la tabla, sin modificar registros, tarjetas ni cierres; la selección es temporal y se limpia al bloquear o cargar otra bóveda. Las filas sintéticas también pueden omitirse para simular, sin borrar la conciliación guardada.

Los nuevos registros conservan el nombre del operador, sin roles. Los antiguos sin ese dato muestran «—». La cuenta Gmail del resumen no se presenta como si fuera el usuario que lo registró. La fecha continúa filtrándose con el control Consultar día. Las acciones Editar y Eliminar siguen disponibles para registros manuales; Ver digitales abre la fecha correspondiente en Pagos digitales.

Verificación adicional: pruebas de distribución de digital, exceso digital, cero, igualdad del neto, filtros y omisiones sin cambios persistentes. Pendiente comprobación visual de esta tabla en navegador, anchos, zoom y teclado.

## Cierre en modal y digital pendiente de desglose

El botón Cierre de caja queda al pie de Movimientos y abre un modal para la fecha consultada. Incluye ventas del día, digital registrado, diferencia pendiente, efectivo de ventas, gastos y efectivo acumulado esperado. El conteo físico es opcional; si se omite, se guarda el efectivo esperado (si resulta negativo se exige revisar o ingresar el contado). El total digital corresponde a pagos del día incluidos en ventas, no al saldo bancario con dinero de días anteriores. Los saldos iniciales, otros ingresos y gastos conservan su tratamiento separado.

La vista previa no guarda cambios. Cancelar o Escape descarta la propuesta. Terminar cierre guarda el total digital y el conteo dentro de la bóveda existente. El cierre sigue siendo editable.

Ejemplo: con 300.000 digitales registrados y un total real de 500.000, se crea una fila Digital de cierre pendiente de desglose por 200.000. Se descuentan de las ventas los 500.000 completos para calcular efectivo. No se aumenta el total de dinero por hacer la conciliación. El registro se deriva del cierre persistido y no se duplica al reabrir o guardar de nuevo.

Para desglosar, se puede agregar el tipo Pago digital desglosado con importe y descripción, o actualizar el resumen de Gmail con los ingresos faltantes. La diferencia pendiente se reduce automáticamente y desaparece cuando está cubierta. No ingresar manualmente un pago que ya esté incluido en el resumen de Gmail: ambas fuentes se suman, pues no se guardan identificadores de correo en los desgloses manuales. Si los digitales identificados superan posteriormente el total del cierre, prevalecen los identificados y se recalcula el efectivo; al reabrir se propone ese nuevo total. No se permite terminar un cierre con total digital inferior a sus pagos identificados.

Pruebas: escenario 300.000/500.000/200.000, gastos, conservación del neto, desglose parcial/completo, aumento posterior de Gmail, persistencia normalizada del cierre, vista previa y cancelación sin mutación, finalización del modal y suites previas. Pendiente revisión visual en navegador, teclado y dispositivos reales. Sin despliegue.

## Traspaso automático de pagos individuales (sustituye el botón manual)

Después de cada consulta completa de Gmail, los ingresos reconocidos y no excluidos pasan automáticamente a Movimientos como filas individuales. Los ambiguos no pasan. Ya no se requiere Usar verificados en Movimientos. Cada fila indica si solo fue detectada por correo o si una persona la verificó en Nequi: el traspaso no implica verificación bancaria.

Se guarda dentro de la bóveda un conjunto mínimo por fecha: ID, importe, pagador, referencia y marca de verificación, junto con la cuenta y fecha de consulta del conjunto. No se guardan cuerpos de correo ni tokens. Las consultas fallidas no reemplazan el conjunto guardado. Un error de almacenamiento muestra una indicación de reintento en Pagos digitales.

Al terminar el cierre, esos registros y el pendiente de desglose permanecen en la bóveda y sus respaldos. En días cerrados se conservan los pagos ya guardados aunque una consulta posterior no los devuelva; los nuevos se combinan por ID o referencia sin duplicarlos. Excluir explícitamente un pago sí lo retira del conjunto conciliado. En días sin cierre, la consulta completa actualiza el conjunto del día. Un cambio de cuenta Gmail no reemplaza automáticamente un conjunto perteneciente a otra cuenta.

El pendiente del cierre disminuye al llegar los registros faltantes. No debe ingresarse manualmente un pago desglosado que también esté en Gmail. El resumen agregado anterior sigue siendo compatible con copias antiguas; las nuevas consultas utilizan filas individuales.

Verificación adicional: importación automática de pagos sin verificar, duplicados por referencia, exclusión, fallo de guardado, conservación de filas de días cerrados, actualización de verificación, persistencia de detalles y reducción del pendiente sin alterar el neto. Pendiente OAuth real y comprobación visual. Sin despliegue.

## Base diaria predeterminada

Cada fecha muestra una fila automática Base diaria de caja por 200.000 COP en efectivo, antes de los movimientos del día. La fila usa una clave por fecha; consultar, recargar o cerrar repetidamente no crea duplicados. Es una regla de apertura, no una venta ni un ingreso nuevo aportado cada día, por lo que no requiere una tarea con la aplicación cerrada.

El cierre usa base + movimientos de esa fecha - digital - gastos, sin arrastrar las ventas de días anteriores. El modal muestra la base por separado. En el acumulado de varios días se incluye una sola base inicial, no 200.000 adicionales por cada fecha. Si ya existe un Saldo inicial en efectivo para el día, ese valor sustituye la base automática de esa fecha; los saldos iniciales explícitos también prevalecen en el acumulado para evitar duplicarlos. Para un día sin movimientos, el efectivo esperado del cierre es 200.000.

Verificados dos días consecutivos, consulta repetida sin modificar el almacenamiento, saldo inicial explícito sin duplicación, acumulado sin multiplicar bases y cierre con gastos/digital. La fila automática se calcula al consultar y no modifica registros anteriores. Esta sección sustituye el cálculo anterior del cierre basado en todo el acumulado. Pendiente validación visual; sin despliegue.

## Tabla compacta y acciones con iconos

La tabla utiliza anchos proporcionales, celdas con 4 px de separación y un mínimo de 960 px en escritorio. Se reducen los mínimos anteriores de fecha, concepto, tipo, cuenta, categoría y acciones. Los campos de filtro permanecen dentro de su columna. Las descripciones y nombres largos pueden ocupar varias líneas; los importes se conservan completos con cifras tabulares. El orden se presenta con flechas y mantiene etiqueta accesible. En móvil se conservan acciones táctiles de 44 px y desplazamiento dentro de la tabla.

Editar, eliminar, ver cierre y ver digitales se presentan como iconos SVG locales con título, nombre accesible y foco visible. La base automática tiene un icono informativo sin acción. No se instalaron dependencias ni se cambiaron cálculos.

Objetivo de ancho: con pantalla de 1280 px, menú de 208 px, separación de 12 px y los márgenes actuales, la tabla compacta puede ocupar el espacio restante. La medida física de 20 pulgadas no determina el ancho CSS: influyen resolución, escalado y zoom. Pendiente medición y captura visual, porque el host de acceso al navegador no estuvo disponible en esta sesión. Pruebas de sintaxis y suites existentes ejecutadas. Sin despliegue.

## Configuración de base diaria

En Configuraciones > Base diaria se puede activar/desactivar la base automática y elegir el importe en COP entero positivo. La opción conserva inicialmente el comportamiento de 200.000 activados. La preferencia y sus fechas de vigencia se guardan en Movimientos dentro de la bóveda, con los respaldos existentes.

Guardar reemplaza la regla de hoy y aplica desde hoy hacia adelante; las fechas anteriores mantienen sus reglas. Cada cierre nuevo guarda el importe de base utilizado. Los cierres anteriores sin ese dato adoptan la base de 200.000 vigente en la implementación anterior, o cero si tenían saldo inicial explícito en efectivo. Los cierres terminados conservan su base incluso al modificar la configuración o reabrirlos. No se altera el contrato de abonos ni la integración de Gmail.

Pruebas: base desactivada, importe personalizado, vigencia por fecha, fila e importe coherentes, persistencia normalizada, cierre conservado y formulario de configuración. Sintaxis y suites existentes correctas. Pendiente revisión visual; sin despliegue.

## Suma de importes seleccionados

En la tabla se pueden seleccionar celdas monetarias de Entrada, Salida y Saldo acumulado. Un clic (o Enter/Espacio con el botón enfocado) alterna la selección; Shift + clic incluye el rango entre dos celdas de la misma columna. Se pueden combinar celdas de varias columnas. La banda al pie muestra cantidad seleccionada y suma de los valores tal como aparecen; las salidas positivas se suman como importes positivos, no como un neto contable. Los saldos negativos conservan su signo y los ceros son seleccionables; los guiones no.

Limpiar selección elimina las marcas. Cambiar fecha, búsqueda, tipo o cuenta limpia la selección; invertir el orden la conserva. Al recalcular la tabla se eliminan celdas que ya no existen y se actualizan los valores de las seleccionadas. La selección es solo de consulta, vive en memoria y se limpia al bloquear o abrir otra bóveda. No modifica movimientos, omisiones, cierres ni respaldos. La suma usa enteros exactos BigInt para evitar redondeos al sumar muchas celdas.

Validación: selección múltiple, alternancia, rango por columna, limpieza y cambio de filtro, comprobando que el estado financiero no cambia. Sintaxis y suites existentes correctas. Pendiente comprobación visual y recorrido de teclado en navegador. Sin despliegue.

## Selección por arrastre con ratón

La selección monetaria admite mantener el botón izquierdo y arrastrar desde un importe a otro: se incluyen las celdas numéricas del rectángulo entre ambos extremos, siguiendo el orden visible. La suma cambia mientras se arrastra; volver hacia el origen reduce el rango. Se ignoran los guiones. Al soltar se conserva el rango. Un nuevo arrastre reemplaza la selección; Ctrl/Cmd permite agregar otro rango. El clic de ratón selecciona una celda sin quitarla de nuevo al soltar. Se mantienen Shift + clic, la selección por teclado y el toque individual en pantallas táctiles; no se intercepta el gesto táctil para desplazar la tabla.

Se evita la selección accidental del texto de los importes. Soltar fuera de una celda y perder el foco de la ventana terminan el arrastre; una cancelación del puntero restaura la selección anterior. Cambiar filtros, fecha o volver a renderizar termina el gesto. No se modifican registros financieros.

Pruebas de eventos: rectángulo de varias filas/columnas, reducción del rango, Ctrl, finalización, clic posterior sin doble alternancia, cancelación, exclusión del botón derecho y del arrastre táctil; también suites existentes. Pendiente validación del gesto real en navegador. Sin despliegue.

## Base desactivada por defecto

Si no hay una regla de base guardada para la fecha, no se agrega base automática. Configuraciones > Base diaria abre desmarcada y oculta el importe hasta activarla. El importe sugerido al activarla sigue siendo 200.000 COP. Se conservan reglas guardadas explícitamente, saldos iniciales manuales y bases fijadas en cierres terminados. Esta regla sustituye el valor predeterminado activado descrito anteriormente.

Sintaxis y pruebas de Movimientos correctas: ausencia de base por defecto, configuración desmarcada y campo oculto, activación explícita, reglas existentes y cierres preservados.

La selección de importes se limpia al pulsar el botón izquierdo fuera de una celda monetaria seleccionable, ocultando la suma. Pulsar otra celda conserva el inicio del arrastre o la selección múltiple; el botón derecho no limpia. Soltar un arrastre fuera no borra el rango, pues la limpieza se aplica al iniciar una nueva pulsación. Sintaxis y pruebas de Movimientos correctas.

La fecha informativa del formulario tiene un botón de lápiz propio, Editar fecha. Al pulsarlo se oculta el texto y se muestra el selector editable con borde de input; no es necesario editar una fila existente. Guardar o cancelar el formulario devuelve la presentación informativa. La edición de un movimiento existente también habilita el selector. Verificados con las pruebas de Movimientos la visibilidad, readOnly, required y el retorno al modo informativo; sintaxis correcta. Pendiente revisión visual.

## Corrección: desactivar prevalece sobre bases guardadas

Si la última preferencia guardada desactiva la base, no se muestra ninguna fila de base automática ni se suma en efectivo, acumulados o cierres, incluso al consultar un cierre anterior que conservara baseAmount. Los importes contados y movimientos manuales no se eliminan. Si se vuelve a activar, las reglas de fecha e importes guardados siguen disponibles. Los cierres sin baseAmount ya no reciben 200.000 como valor supuesto al normalizarse. Esto sustituye la prioridad anterior de la base guardada sobre la opción desactivada.

Regresión verificada: cierre con base de 200.000 y opción desactivada, desactivación posterior consultando fechas anteriores, acumulados, conservación del contado, copias normalizadas y cierre antiguo sin base. Sintaxis y todas las suites existentes correctas. Pendiente comprobación visual; sin despliegue.

## Ventas digitales agrupadas en Movimientos

Los pagos de Gmail, los pagos digitales desglosados manualmente y el pendiente digital del cierre aparecen agrupados por día en una fila Ventas digitales (cantidad). El botón del concepto, la fila fuera de los controles y el icono de acciones permiten expandir/contraer el detalle. El control anuncia aria-expanded y puede usarse con teclado. El detalle mantiene conceptos, origen/estado, importes, usuario, omisión individual y acciones existentes.

El grupo refleja los registros que pasan los filtros actuales. Omitir el grupo omite todos sus integrantes; si solo algunos están omitidos, el selector queda indeterminado y el importe agrupado refleja únicamente los incluidos. El detalle no vuelve a sumarse en entradas, salidas, saldo ni selección de importes. Los registros y cierres persistidos permanecen individuales; agrupar no los modifica. Los filtros o el cambio de día cierran el detalle. El saldo por fila sigue el nuevo orden de presentación agrupado y el neto se conserva.

Verificado: agrupación de digital identificado y pendiente del cierre, apertura y cierre con registros individuales, totales estables sin duplicación, omisión parcial y ausencia de cambios en el estado financiero. Sintaxis y suites existentes correctas. Pendiente comprobación visual y teclado real. Sin despliegue.

## Edición del total digital y salidas en el cierre

Doble clic sobre Entrada en la fila agrupada Ventas digitales abre el editor de total. También hay un lápiz accesible con teclado y móvil. El nuevo importe se guarda como total manual por fecha dentro de Movimientos, sin cambiar los importes extraídos de correos ni crear un cierre. Debe ser al menos la suma de pagos digitales identificados. Su diferencia genera el pendiente de desglose existente. Al terminar el cierre, ese total pasa al cierre y se elimina la propuesta manual para evitar prioridades inconsistentes. Cancelar y fallar el guardado preservan el estado anterior.

Gastos del día ahora suma todas las salidas manuales: Gasto / salida y Ajuste de salida, tanto en efectivo como digital. Los saldos ya descontaban ambos tipos; la corrección es en el indicador y no vuelve a restar esas salidas. Se retira Efectivo de ventas del resumen del modal.

Caso sintético de regresión: ventas 1.145.000, digital identificado 360.000, total digital 537.000, gasto 10.000 y ajuste de salida 22.000; gastos 32.000, pendiente digital 177.000 y efectivo esperado 576.000. Verificados doble clic, cancelación, persistencia, límite inferior, actualización del cierre, retirada del campo y fallo de almacenamiento. Sintaxis y suites existentes correctas. Pendiente prueba visual real; sin despliegue.

## Edición rápida en la celda (sustituye el modal de total digital)

El doble clic sobre el importe agrupado, o el lápiz de acciones, activa un input en esa misma celda con el total digital completo seleccionado. Enter valida y guarda; Escape o salir del campo descarta la edición. No se crea un cierre. Un importe inválido o un fallo de almacenamiento mantiene el campo y muestra el error junto a él, sin cambiar los valores guardados. Durante el guardado se impiden envíos repetidos. Los cálculos, el mínimo de pagos identificados y el pendiente de desglose conservan sus reglas. Se elimina el modal de edición digital; el modal de cierre permanece.

Verificados doble clic sin modal, Enter, Escape, pérdida de foco, validación, persistencia, transición al cierre y reversión ante fallo; se conserva el lápiz de edición de fecha. Pendiente comprobación visual real. Sin despliegue.

## Nombre de sesión junto a Salir

Se retira Usuario de la tabla principal de Movimientos y del detalle de digitales. El nombre de quien inició sesión se muestra junto a Salir, se actualiza al ingresar o recuperar acceso y se borra al bloquear. Los nombres largos conservan el texto completo en el atributo title. Se preserva el usuario almacenado de cada movimiento; solo cambia su presentación.

Se ajustan las tablas a diez columnas (detalle: cinco), sus anchos y colspans. Verificados inicio/limpieza de nombre y cantidad de columnas; sintaxis, suites y diff --check correctos. Pendiente revisión visual. Sin despliegue.

## Ajuste de efectivo al terminar el cierre

El sobrante se suma como entrada y el faltante se resta como salida. El ajuste se guarda por fecha y se muestra en Movimientos como Ajuste de cierre. No cambia las ventas, gastos ni digitales. El neto del día sin filtros ni omisiones equivale al contado más el saldo digital del día.

Al repetir el cierre se sustituye el ajuste anterior. El valor cero es un conteo explícito. Dejar el campo vacío usa el efectivo esperado y elimina el ajuste. Los cambios posteriores de movimientos se reflejan en el saldo sin modificar el ajuste guardado. Los cierres antiguos conservan sus resultados hasta volver a terminarlos.
