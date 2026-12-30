# Adopcion progresiva del estandar UX/UI

Referencia: ESTANDAR_UX_UI.md. Aplicar a interfaces nuevas y componentes modificados.

## Orden de navegación e inicio

- Menú: Lista Separados, Crear separado, Histórico y después Movimientos, Pagos digitales, Contactos y Configuraciones.
- Inicio de sesión y recuperación abren siempre Lista Separados. Gmail puede solicitar autorización sin cambiar la vista; no bloquea la navegación.
- En Movimientos la fecha vacía reúne los días con cierre guardado; elegir una fecha consulta ese día. Los detalles digitales se mantienen separados por fecha.
- Movimientos inicia en hoy y permite ordenar las filas mediante el asa de arrastre de Acciones, con desplazamiento en los bordes y alternativa Alt + flechas. El orden se persiste cifrado sin alterar los cálculos. Se conserva la selección de importes para sumar; el selector de orden fue retirado. Verificación automatizada completada, revisión visual pendiente.
- Verificados orden del menú, ruta inicial, autorización sin vista de Gmail, ausencia de redirección forzada, cierres múltiples, filtros por fecha y detalles independientes. Pendiente recorrido visual real, dispositivos y zoom.

## Primera etapa implementada
- Documento ubicado en docs, conforme a AGENTS.md.
- Perfil regional unico: es-CO, COP, America/Bogota.
- Formateadores reutilizables para dinero entero, cantidades, fecha civil y timestamp.
- Actividad y Notificaciones: fecha completa y hora de 24 horas.
- Primer consumo de tokens en Contactos; controles moviles de 44 px y campos de 16 px.
- Pruebas de formato: node tests/formatters.cjs.

## Siguientes etapas por modulo
1. Contactos: nombres largos, recorrido de foco, detalle accesible y pruebas responsive completas.
2. Separados e Historico: menu compartido, formularios y formatos de fechas.
3. Actividad y Notificaciones: alineacion numerica, estados y reutilizacion de componentes.
4. Acceso y respaldos: sustitucion gradual de dialogos nativos y errores uniformes.

## Limites y validacion pendiente
No cambiar calculos de vencimiento, persistencia, datos historicos, permisos ni funciones de negocio.
Conservar COP entero como contrato actual; el formato no introduce aritmetica financiera.
Verificar cada modulo a 320, 360, 390, 430, 768 y 1280 px, zoom 200 %, teclado, contraste, nombres largos y estados vacio/error/carga.
La comprobacion de sintaxis y las pruebas de formato no sustituyen esas pruebas visuales.

## Listado principal de Separados: presentacion movil
- Indicadores agrupados en una banda de tres columnas, con saldo ocultable existente.
- Busqueda y anticipacion en una fila; filtros Todos, Vigentes, Por vencer y Vencidos exclusivos de movil.
- Vigentes: fuera del plazo de anticipacion; Por vencer: desde hoy hasta el plazo inclusivo; Vencidos: dias negativos. No cambia remaining() ni el calculo de vencimiento.
- Mismo renderizado y controladores existentes: identidad/saldo, referencia/vencimiento y total/abonado/acciones.
- Indicador accesible de invitacion registrada, sin afirmar entrega comprobada.
- Fechas civiles con formatCivilDate; importes con money; tokens y reservationActionAllowed reutilizados.
- CSS limitado a reservationsView y breakpoint movil; no se modifican Historico ni otros modulos.
- Navegador Edge con datos ficticios: 320, 360, 390, 430, 768 y 1280 px, sin scroll horizontal global. Filas comunes de 148 px a 360-430 px; a 320 px las acciones ocupan otra fila y la altura aumenta a 187 px. Nombres/referencias largos crecen naturalmente.
- Verificados en navegador: busqueda, filtro Vencidos, apertura de Abonar, detalle y menu; mostrar/ocultar saldo. Escritorio conserva tabla y no aplica filtros rapidos.
- Verificados limites de filtros (hoy, 7 y 8 dias), sintaxis, pruebas de formatos y diff --check.
- Pendiente: zoom 200 %, recorrido completo de teclado/lector de pantalla, dispositivos reales y comparacion automatizada de capturas de escritorio.
- Sin commit, push ni despliegue.

## Ajuste visual de Lista segun referencia del usuario
- Filas moviles simplificadas: nombre con vistos, referencia y estado a la izquierda; saldo y abono a la derecha; acciones al pie.
- Telefono, total y fechas adicionales siguen disponibles en detalle; escritorio no cambia.
- Se conservan filtros, indicadores, acciones y areas tactiles de 44 px.
- Sustituye la distribucion movil de tres secciones descrita arriba. Pendiente comprobar visualmente este ajuste en los seis anchos.
