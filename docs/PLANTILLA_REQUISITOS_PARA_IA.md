# Plantilla de requisitos para encargar otra aplicación a una IA

Esta plantilla es un documento de trabajo, no una función ni un agente de la app.
Ejemplo completo: [Listado de Separados](REQUISITOS_LISTADO_SEPARADOS.md).

## 1. Contexto y problema

- Nombre del proyecto y módulo:
- Problema observable y usuarios afectados:
- Objetivo medible (por ejemplo, completar una tarea en menos pasos):
- Fuente del levantamiento: entrevistas, código existente, prototipo u observación:
- Fecha, versión y responsable de validar:
- Estado: actual observado / propuesta / aprobado:

## 2. Alcance y exclusiones

- Funciones que sí se entregan:
- Funciones expresamente excluidas:
- Integraciones reales y límites:
- Decisiones que todavía necesitan respuesta:

## 3. Actores y permisos

| Actor | Qué puede hacer | Qué no puede hacer | Cómo se identifica |
|---|---|---|---|
| Completar | Completar | Completar | Completar |

## 4. Datos y estados

| Entidad/campo | Tipo | Obligatorio | Validación | Ejemplo ficticio |
|---|---|---|---|---|
| Completar | Completar | Completar | Completar | Completar |

Definir estados y transiciones: origen, acción, condición, destino y efectos
secundarios. Distinguir estado almacenado de etiqueta calculada en pantalla.

## 5. Reglas de negocio

| ID | Regla exacta | Fórmula/límite | Ejemplo y caso frontera |
|---|---|---|---|
| RN-01 | Completar | Completar | Completar |

Explicitar redondeo, moneda, zona horaria, fechas límite, duplicados, eliminación,
fallos, reintentos y operaciones concurrentes cuando correspondan.

## 6. Requisitos funcionales

Para cada función usar esta ficha:

- **ID y nombre:** RF-01 — ...
- **Actor y precondiciones:** ...
- **Disparador y entradas:** ...
- **Flujo principal numerado:** ...
- **Validaciones y errores:** ...
- **Resultado visible y datos modificados:** ...
- **Cancelación/fallo:** ...
- **Reglas vinculadas:** RN-...
- **Criterios de aceptación:** CA-...

## 7. Presentación por dispositivo

- Campos visibles en escritorio y móvil:
- Acciones primarias y secundarias:
- Búsqueda, filtros, definición exacta de cada filtro y orden inicial:
- Menús, diálogos, estados vacío/error/carga:
- Formatos monetarios, números, fechas y datos ausentes:
- Accesibilidad y comportamiento con nombres largos:
- Referencias visuales y estándar de diseño adjunto:

## 8. Restricciones técnicas y no funcionales

- Tecnología existente o decisión tecnológica autorizada:
- Persistencia, seguridad, respaldos y recuperación:
- Rendimiento y volumen de datos esperado:
- Restricciones de dependencias, servicios, datos y reglas que no pueden cambiar:
- Publicación: qué se autoriza y qué requiere aprobación:

## 9. Aceptación y trazabilidad

| ID | Dado | Cuando | Entonces | RF/RN relacionado |
|---|---|---|---|---|
| CA-01 | Estado inicial concreto | Acción concreta | Resultado comprobable | RF-01 / RN-01 |

Incluir caso normal, datos inválidos, frontera, cancelación y fallo de guardado.
Cada requisito debe tener una prueba; cada comportamiento implementado debe tener
un requisito o una decisión explícita. Separar pruebas propuestas de pruebas ejecutadas.

## 10. Instrucción sugerida para la IA

> Lee la especificación y el estándar adjuntos. Antes de programar, enumera
> contradicciones y preguntas que bloquean reglas importantes. No inventes permisos,
> integraciones ni automatismos. Propón el modelo de datos y componentes trazados
> a RF/RN. Implementa por módulos con datos ficticios. Conserva las reglas aprobadas
> y verifica los CA. Al entregar, informa archivos, pruebas realmente ejecutadas,
> límites y pendientes. No publiques ni modifiques datos reales sin autorización.

Una especificación mejora la precisión del encargo; no sustituye revisar el resultado
con usuarios ni comprobar las pruebas y las decisiones del negocio.
