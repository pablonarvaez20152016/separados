# Estándar de interfaces y presentación de datos

**Versión 1.1 · Aplicaciones administrativas y comerciales · Independiente de la tecnología**

## 1. Alcance y reglas de aplicación
Este documento es una guía de implementación para aplicaciones web responsivas (inventarios, POS, CRM, gestión de contactos y similares). Aplicar a componentes nuevos y modificados. Las reglas de negocio, requisitos de accesibilidad y convenciones explícitas del proyecto prevalecen. No modificar pantallas ajenas ni migrar datos sin autorización. Ante conflictos, informar y justificar la decisión. Los tamaños son objetivos de diseño en píxeles CSS, no medidas físicas; no impedir el zoom del usuario.

## 2. Principios de UX
- Priorizar la tarea principal; mostrar información necesaria para decidir, no todos los campos disponibles.
- Mantener una acción primaria por contexto. Acciones secundarias en menús o paneles de detalle; destructivas separadas y confirmadas.
- Para listados administrativos, usar filas compactas con divisores suaves; reservar tarjetas para contenido que realmente requiera agrupación.
- En móvil, mantener búsqueda y filtros esenciales arriba; filtros avanzados en panel desplegable. Mostrar acciones masivas solo con selección activa.
- No mostrar etiquetas redundantes, campos vacíos sin utilidad ni botones deshabilitados que ocupen espacio permanentemente. Ocultar por defecto las acciones no aplicables según estado o permisos. Solo conservar opciones deshabilitadas cuando exista una razón UX explícita, explicando el motivo.
- No sacrificar legibilidad ni accesibilidad por densidad. No obligar a desplazarse por controles antes de ver resultados.

## 3. Tipografía, espacio y componentes
| Token / elemento | Móvil | Escritorio |
|---|---:|---:|
| Título de página | 18–20 px | 22–24 px |
| Título de sección | 16–18 px | 18–20 px |
| Texto general | 14–16 px | 14–16 px |
| Nombre en lista | 14 px, peso 500 | 14 px, peso 500 |
| Metadatos secundarios | 12–13 px | 12–13 px |
| Texto de botón | 13–14 px | 13–14 px |
| Campos editables | 16 px | 14–16 px |
| Icono común | 18–20 px | 16–20 px |
| Control principal | 44 px de alto | 36–40 px |
| Fila de listado | 52–56 px orientativos | 40–48 px orientativos |
| Margen lateral | 12–16 px | 16–24 px |

Usar escala de espaciado 4, 8, 12, 16, 24, 32 px. Separación interna habitual 8 px; entre secciones 16–24 px. Interlineado de 1.4–1.5 para texto general. Evitar peso 700 en todos los elementos. No usar texto de 12 px para información crítica o párrafos largos. Permitir que las filas crezcan con nombres largos, zoom o preferencias de accesibilidad. En móvil procurar áreas táctiles de 44 × 44 px aunque el icono sea menor; evitar solapamientos. Los campos editables de 16 px ayudan a evitar zoom automático en iOS. Usar rem para tipografía y tamaños adaptables cuando corresponda.

Centralizar tokens de tipografía, colores, espacios, radios, sombras y alturas en el tema existente (variables CSS o configuración Tailwind según versión). No duplicar valores arbitrarios por pantalla. En HTML y CSS utilizar propiedades personalizadas y clases reutilizables; en frameworks utilizar el sistema de tema existente. No introducir frameworks para cumplir el estándar. Ejemplo: `--font-list: 0.875rem; --font-meta: 0.75rem; --space-2: 0.5rem; --control-touch: 44px;`.

## 4. Tablas, listas y navegación
- Escritorio: encabezados claros, textos a la izquierda, importes y cantidades a la derecha con números tabulares (`tabular-nums`). Evitar saltos de línea en valores monetarios cuando sea posible. Mantener orden estable y mostrar criterio de ordenación.
- Móvil: priorizar nombre, identificador útil, importe o estado relevante y acción principal. Usar detalle para fechas secundarias, historial y comentarios. No convertir automáticamente cada columna en una etiqueta vertical.
- Selección múltiple: contador, seleccionar visibles (definir si significa página o todos los filtrados), limpiar selección y acciones por lote. Si cambia el filtro, preservar o limpiar selección según política explícita y mostrarlo sin ambigüedad.
- Menús flotantes: usar una capa flotante independiente de la fila, mediante DOM, Popover API o portal según la tecnología, con manejo de bordes; no alterar altura de fila. Cerrar con Escape, selección o clic fuera; restaurar foco. Solo uno abierto por contexto.
- Navegación fija: respetar safe areas, teclado y espacio inferior; evitar tapar registros. No duplicar encabezados. Evitar scroll horizontal global; si una tabla extensa lo requiere en escritorio, limitarlo al contenedor.
- Listados grandes: paginar o virtualizar cuando las mediciones lo justifiquen. Mantener filtros y búsqueda al volver de un detalle.

## 5. Formato de datos: perfil Colombia
Los siguientes formatos son defaults configurables para aplicaciones colombianas, no reglas universales. Definir locale `es-CO`, moneda `COP` y zona horaria `America/Bogota` en una configuración central. No inferir moneda de un símbolo `$` en aplicaciones multimoneda. No guardar cadenas formateadas como valores de cálculo.

| Tipo | Presentación recomendada | Almacenamiento / intercambio |
|---|---|---|
| Dinero COP entero | $ 1.234.567 | decimal exacto o entero de pesos según contrato |
| Dinero COP fraccionario, si aplica | $ 1.234,50 | decimal exacto o unidades menores según contrato |
| Cantidad entera | 12.345 | entero |
| Decimal | 1.234,50 (precisión según dominio) | decimal / número según precisión requerida |
| Porcentaje | 15 % o 15,5 % | proporción 0.15 / 0.155, o contrato documentado |
| Fecha | 03/12/2026 | fecha civil YYYY-MM-DD |
| Fecha y hora | 03/12/2026, 18:05 | timestamp ISO 8601 con offset o UTC |
| Teléfono colombiano móvil | 318 221 8264 o +57 318 221 8264 | cadena normalizada E.164 cuando sea válida |
| Documento, SKU, código de barras | 0012345678 | cadena, conservar ceros iniciales |
| Dato ausente | — en tabla, explicación en detalle si necesaria | null según contrato |
| Cero monetario | $ 0 | 0, nunca confundir con null |

Para COP usar cero decimales solo en operaciones definidas en pesos enteros. No ocultar fracciones relevantes para cálculos o contabilidad. Diferenciar cantidades, precios unitarios, impuestos y totales. No utilizar separadores de miles en identificadores, años o teléfonos. Mantener negativos inequívocos (por ejemplo, -$ 12.000). En exportaciones usar formato definido por el receptor; CSV para Google Contacts no es una tabla monetaria. Evitar exportar fórmulas involuntarias en hojas de cálculo y respetar el contrato de cada campo.

### Implementación centralizada (ejemplo JavaScript estándar)
```js
const locale = 'es-CO';
const timeZone = 'America/Bogota';
const moneyInteger = new Intl.NumberFormat(locale, {
  style: 'currency', currency: 'COP',
  minimumFractionDigits: 0, maximumFractionDigits: 0,
  useGrouping: true,
});
const numberInteger = new Intl.NumberFormat(locale, {
  maximumFractionDigits: 0, useGrouping: true,
});
const decimal = new Intl.NumberFormat(locale, {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
  useGrouping: true,
});
const percent = new Intl.NumberFormat(locale, {
  style: 'percent', maximumFractionDigits: 1,
});
const dateTime = new Intl.DateTimeFormat(locale, {
  timeZone, day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function formatCOP(value) {
  if (value === null || !Number.isFinite(value)) return '—';
  return moneyInteger.format(value);
}
function formatCivilDate(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '—';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`; // entrada civil previamente validada
}
```
Estos helpers ilustran presentación, no aritmética financiera ni validación completa. Intl puede variar espacios y agrupación de cuatro cifras según motor/locale; si el negocio exige agrupación idéntica incluso en 1000 y un espacio exacto tras $, definir y probar un helper explícito (o formatToParts) en el proyecto. Para tipos decimales exactos o importes fuera del rango seguro de Number, conservar precisión y usar una estrategia de formateo exacta compatible; no convertir indiscriminadamente a Number. Validar entradas civiles y no convertir `YYYY-MM-DD` a medianoche UTC para mostrarla en Colombia, pues podría retroceder un día. Mostrar timestamps con la zona configurada; validar fechas inválidas. Los inputs pueden tener valor de edición distinto de la presentación final; parsear y validar según locale sin eliminar decimales silenciosamente. Ordenar por valor original, no por texto formateado.

## 6. Estados y feedback
- Diferenciar pendiente, confirmado, vencido, error y deshabilitado con texto o etiqueta accesible además de color/icono. No inferir entrega de un mensaje a partir de un clic en enviar.
- Estados de carga: indicador localizado; evitar doble envío, mantener altura estable cuando sea posible.
- Vacío: explicar por qué y ofrecer acción pertinente; distinguir sin datos de sin coincidencias.
- Error: mensaje específico, recuperación o reintento; preservar formularios cuando sea seguro.
- Acciones destructivas: confirmar con nombre/impacto, validar permisos y estado en la capa de negocio y también en servidor cuando exista; no presentar como exitosas hasta recibir confirmación.
- En campañas comerciales distinguir consentimiento, exportación, envío y entrega; respetar exclusiones y bajas. No añadir acciones masivas que no existan ni simular integraciones.

## 7. Accesibilidad y responsive
- Probar 320, 360, 390, 430, 768 y 1280 px, además de los dispositivos reales relevantes. Probar zoom 200 %, teclado, orientación y nombres largos. No bloquear zoom.
- Contraste objetivo WCAG AA: 4.5:1 para texto normal y 3:1 para texto grande y componentes visuales aplicables. Comprobar colores reales, no solo tokens.
- Etiquetas visibles o accesibles para iconos; foco visible, orden lógico, navegación por teclado y estados anunciados cuando corresponda. No depender exclusivamente del hover o del color.
- Formularios: etiquetas asociadas, tipo de teclado apropiado (`inputMode`), errores cerca del campo, valores conservados y validación en la capa de negocio y también en backend cuando exista.

## 8. Arquitectura y reutilización
Crear o reutilizar componentes comunes: `PageHeader`, `SearchBar`, `FilterPanel`, `CompactList`, `StatusIndicator`, `ActionMenu`, `BulkActionBar`, `EmptyState`, `MoneyText` y `DateText`. Los nombres son orientativos, no obligación de duplicar componentes existentes. Centralizar utilidades de formato y disponibilidad de acciones. No instalar dependencias sin necesidad. Evitar cambios globales en aplicaciones existentes si el alcance es una sola pantalla. Aplicar permisos en la capa de negocio y en backend cuando exista, no solo en UX. En aplicaciones locales, no presentar estas comprobaciones como una frontera de seguridad equivalente a un servidor.

## 9. Lista de aceptación antes de cerrar una tarea
- [ ] Acción principal clara; datos útiles visibles desde la primera pantalla.
- [ ] Tipografía, espacios y componentes conformes con tokens y legibilidad real.
- [ ] Sin desbordes, superposición, recortes ni navegación que tape contenido.
- [ ] Moneda, cantidades, porcentajes, fechas, teléfonos, ceros y nulos correctamente presentados.
- [ ] Filtros, selección y acciones conservan sus reglas; estados y permisos verificados.
- [ ] Pruebas de tamaños de pantalla, teclado, zoom, datos largos, carga, error y vacío.
- [ ] Pruebas de formato con 0, 999, 1000, 1234567, negativos, decimales, null, fechas civiles y cambio de día en zona horaria.
- [ ] Ejecutar verificaciones de sintaxis, pruebas, typecheck, lint y build únicamente cuando correspondan a la tecnología y scripts reales. No afirmar que pasaron si no se ejecutaron.
- [ ] Entregar resumen de archivos, decisiones, pruebas, limitaciones y pendientes. No modificar lógica de negocio ni datos sin autorización.

## 10. Uso con asistentes de código
Guardar este documento en `docs/ESTANDAR_UX_UI.md`. Referenciarlo desde las instrucciones del repositorio (`AGENTS.md` para Codex, si aplica), sin sobrescribir reglas existentes. Solicitar que se lea antes de implementar y que se verifique la lista de aceptación. En un proyecto nuevo, establecer tokens y helpers desde el comienzo; en uno existente, auditar primero y migrar por alcance, sin reescritura indiscriminada.

## 11. Perfil técnico y adopción progresiva
Antes de implementar, identificar tecnología, persistencia, integraciones, scripts de prueba y mecanismo de publicación reales. No inferirlos de otros proyectos. Registrar excepciones y reglas particulares en AGENTS.md o documentación específica del repositorio.

- HTML/CSS/JS: reutilizar variables CSS, clases, funciones y componentes DOM existentes. No imponer React, TypeScript, Tailwind, módulos ES o dependencias si el proyecto no los necesita.
- Frameworks: utilizar sus mecanismos propios sin duplicar el sistema visual existente.
- Aplicaciones locales: conservar contratos de almacenamiento, cifrado, recuperación y respaldos. No incorporar servicios remotos ni sincronización sin autorización. No registrar datos privados en Git ni en pruebas.
- Integraciones: distinguir exportación de archivos, sincronización directa, apertura de aplicaciones externas, confirmación manual y entrega comprobada. No simular funciones inexistentes.
- Proyectos existentes: auditar, establecer tokens y formateadores, migrar por módulo autorizado y comprobar regresiones. Mantener un plan de adopción separado cuando sea útil.
- Revisar cambios locales y preservar modificaciones del usuario. No realizar commits, publicación o despliegue sin la autorización correspondiente; verificar el resultado antes de anunciarlo.
- Probar el formato visible exacto exigido por el proyecto, incluyendo agrupación de cuatro cifras, espacios, año completo y hora de 24 horas. Centralizar la presentación sin cambiar cálculos, vencimientos o contratos de datos.
- Mantener nombres largos legibles, permitir crecimiento de filas y verificar que las barras fijas no oculten contenido.
