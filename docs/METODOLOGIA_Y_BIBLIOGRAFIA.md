# Metodología para aplicaciones con reglas de negocio específicas

Fecha de revisión de fuentes: 09/12/2026.
Complementa [los requisitos de Separados](REQUISITOS_LISTADO_SEPARADOS.md) y
[la plantilla para nuevas aplicaciones](PLANTILLA_REQUISITOS_PARA_IA.md).

## 1. Recomendación para este tipo de proyecto

No hay evidencia en las fuentes revisadas de una metodología universalmente superior
para todas las aplicaciones de nicho. Mi recomendación para un equipo pequeño con IA
es combinar **modelado del dominio + especificación con ejemplos + entregas pequeñas
verificadas**. Es una adaptación propuesta para este proyecto, no un método oficial
único ni una afirmación de superioridad estadística.

El principal riesgo en un negocio poco común suele ser entender incorrectamente
sus reglas. Una pantalla puede ser correcta visualmente y equivocarse al interpretar
qué significa pagar, vencer, retirar o anular. La solución empieza por acordar esas
definiciones con quien opera el negocio, antes de elegir componentes o una base de datos.

## 2. Qué aporta cada enfoque

| Enfoque | Problema que aborda | Aplicación proporcional en una app pequeña |
|---|---|---|
| Domain-Driven Design (DDD) | Lenguaje ambiguo y límites del negocio | Glosario y separación de responsabilidades; no exige microservicios. |
| EventStorming | Proceso desconocido, excepciones y desacuerdos | Dibujar acontecimientos, decisiones y responsables con el dueño del negocio. |
| BDD / especificación con ejemplos | Reglas vagas o difíciles de probar | Acordar ejemplos y convertir los importantes en criterios ejecutables. |
| Example Mapping | Conversaciones de requisitos dispersas | Separar historia, reglas, ejemplos y preguntas sin resolver. |
| Shape Up, adaptado | Alcance que crece sin terminar | Delimitar problema, presupuesto de esfuerzo, riesgos y exclusiones antes de construir. |
| Integración continua (CI) | Regresiones al integrar cambios | Ejecutar pruebas por commit/PR y revisar evidencia antes de publicar. |

DDD aporta modelos y vocabulario coherentes [B1]. EventStorming es un formato de taller
para explorar dominios complejos [B2]. Modelar eventos en un taller **no obliga a
implementar Event Sourcing, colas, servicios distribuidos ni persistencia por eventos**.

En Example Mapping se organizan reglas, ejemplos y dudas [B3]; los escenarios de BDD
pueden convertirse después en especificaciones ejecutables [B4]. No es obligatorio
instalar Cucumber: puede usarse lenguaje Dado/Cuando/Entonces y pruebas en la tecnología
existente. El valor está en acordar el comportamiento, no en la sintaxis de una herramienta.

De Shape Up tomaría delimitar esfuerzo y resolver riesgos antes de comprometerse [B5].
En este proyecto propondría incrementos pequeños ajustados al trabajo, **sin afirmar
que ciclos de uno o dos días equivalen a adoptar el método completo**, cuyos ciclos
documentados son de seis semanas. Esa duración no se traslada automáticamente aquí.

Scrum y Kanban pueden organizar planificación y flujo, pero esa elección no sustituye
descubrir reglas, diseñar pruebas ni validar con usuarios. No se prescribe cambiar el
proceso actual ni incorporar ceremonias por esta guía.

## 3. Flujo práctico propuesto

### Paso 1: observar una operación real

Pedir al usuario del negocio que resuelva casos reales, usando datos anonimizados o
ficticios: uno normal, uno con excepción y uno que hoy le cause problemas. Registrar
qué decide, qué consulta y qué resultado espera. No limitarse a preguntar qué botones quiere.

Salida: problema, actor, tarea principal y resultado esperado.

### Paso 2: acordar vocabulario y eventos

Para Separados, distinguir: separado creado, abono registrado, plazo extendido,
eliminación lógica, borrado definitivo, anulación por no retiro e invitación confirmada.
Para cada evento anotar quién puede provocarlo, qué estado necesita y qué modifica.

Salida: glosario y tabla de transiciones. Registrar dudas en lugar de completarlas con IA.

### Paso 3: explicar reglas mediante ejemplos

Ejemplo tomado del comportamiento actual, no una regla universal de comercios:

| Elemento | Contenido |
|---|---|
| Regla | Un abono posterior a la creación añade 15 días al vencimiento vigente. |
| Caso normal | Vence 10/12/2026, abona 20.000: nuevo vencimiento 25/12/2026. |
| Frontera | Si paga todo, también se aplica la extensión y pasa a Histórico por saldo cero. |
| Exclusión | El abono inicial no añade esos 15 días. |
| Error | Si falla el guardado, se restauran abonos y vencimiento. |
| Pregunta para otra app | ¿Se quiere esta política o una diferente? El dueño debe decidirlo. |

Salida: RN, RF y CA relacionados, tal como los documentos de requisitos ya creados.

### Paso 4: delimitar una entrega completa

Ejemplo: «Registrar un abono y verificar saldo, vencimiento, actividad y fallo de
guardado». Evitar dividirlo únicamente en «hacer pantalla», «hacer servidor» y
«hacer base de datos» sin una operación utilizable al final.

Salida: alcance, exclusiones, pantallas afectadas y condiciones para darlo por terminado.

### Paso 5: encargar a la IA con límites explícitos

Entregar requisitos, glosario, ejemplos, estándar visual, arquitectura y datos de
prueba. Solicitar preguntas sobre contradicciones, plan pequeño, implementación,
pruebas y explicación de cambios. No usar al mismo razonamiento generado por la IA
como única autoridad de las reglas y de sus pruebas: el resultado esperado debe
venir del negocio y ser revisable independientemente del código.

Salida: cambio trazable a requisitos y pruebas que expliquen qué riesgo detectan.

### Paso 6: revisar, probar y publicar

Ejecutar CI, revisar el diff, comprobar el flujo con datos ficticios y validar el
resultado con el usuario. Publicar mediante autorización y conservar forma de volver
al código anterior. Revertir código no restaura automáticamente datos ya modificados.

El CI actual del proyecto solo comprueba sintaxis, formatos y espacios. No valida
todavía todas las reglas financieras ni bloquea por sí mismo el despliegue de Pages.

### Paso 7: comprobar utilidad después de entregar

Medir tareas completadas, errores detectados, correcciones manuales y tiempo de
operación. En una app con pocos usuarios, observar sesiones y revisar incidentes
puede aportar más que intentar un A/B test sin volumen suficiente. Esta es una
recomendación de adaptación, no una conclusión experimental sobre esta aplicación.

## 4. Qué han documentado Meta y otras empresas

Estas publicaciones prueban usos concretos en los equipos y fechas indicados;
**no permiten atribuir una metodología uniforme a toda una empresa**, ni afirmar
que Meta usa DDD, Scrum o Shape Up por el solo hecho de que sean útiles aquí.

| Organización y evidencia | Práctica documentada | Qué tomar para este proyecto |
|---|---|---|
| Basecamp, Shape Up [B5] | Dar forma y límites al trabajo antes de construir. | Encargos con problema, riesgos y exclusiones claros. |
| Meta, 2017 [B6] | Entrega frecuente apoyada por infraestructura de compilación y pruebas automatizadas. | Cambios pequeños con verificaciones repetibles; es un antecedente histórico, no una descripción completa de Meta en 2026. |
| Meta, febrero de 2025 [B7] | ACH combina mutaciones dirigidas con generación de pruebas mediante LLM. | Comprobar si las pruebas detectan fallos concretos, además de contar cuántas existen. |
| Meta, octubre de 2026 [B8] | JiTTesting genera pruebas asociadas a cambios y conserva revisión humana para filtrar hallazgos. | Exigir casos reproducibles antes de aceptar un hallazgo de IA; no copiar su infraestructura a pequeña escala. |
| Netflix, abril de 2018 [B9] | Kayenta evalúa despliegues canarios mediante comparación de métricas. | Validar cambios gradualmente y poder detenerlos; no hace falta instalar Kayenta en esta app. |

## 5. Qué considero de vanguardia, y qué no

La evidencia reciente de Meta muestra una línea concreta: **IA que genera evidencia
ejecutable alrededor del cambio**, además de comentarios de revisión [B8]. No es
sinónimo de que un agente tenga permiso para aprobar y publicar todo sin supervisión.

Una adaptación futura para Separados podría pedir: «si cambia la regla de abonos,
crea un escenario que distinga el comportamiento anterior del esperado; si falla,
explica qué requisito justifica el resultado». Esto es una propuesta, no una
función instalada en el pipeline ni una equivalencia con JiTTesting de Meta.

También sería útil evaluar la calidad de las pruebas con errores deliberados en un
entorno aislado: por ejemplo, sustituir temporalmente +15 por +14 y comprobar que una
prueba lo detecte. **No se ha realizado ese experimento aquí**, ni debe hacerse sobre
datos reales. La idea toma inspiración de mutation testing [B7].

No se recomienda introducir microservicios, Kubernetes, Event Sourcing, múltiples
agentes o canarios de producción solo para parecer moderno. Son decisiones de
arquitectura/operación con costes que esta aplicación no ha demostrado necesitar.

## 6. Relación con los documentos que ya creamos

El levantamiento anterior se obtuvo inspeccionando código; no fue una implantación
formal de DDD, EventStorming o BDD, ni una entrevista validada con usuarios.
Las fuentes de esta bibliografía se consultaron para **esta guía**. No se afirma
retroactivamente que se hubieran seguido sus procesos completos al crear la app.

La correspondencia conceptual es:

| Elemento documental | Referencia que ayuda a profundizar |
|---|---|
| Actores, términos y límites | DDD y EventStorming [B1, B2] |
| RN con ejemplos y dudas | Example Mapping [B3] |
| CA en Dado/Cuando/Entonces | BDD [B4] |
| Alcance y exclusiones | Adaptación de Shape Up [B5] |
| Pruebas por cambio | CI del proyecto; antecedentes de Meta [B6] |
| Pruebas que demuestran fallos específicos | Línea reciente de ACH y JiTTesting [B7, B8] |

## 7. Bibliografía comentada

Fuentes primarias de sus autores o de las organizaciones que describen su propia
práctica, consultadas el 09/12/2026. Las fechas antiguas se indican para no presentar
antecedentes consolidados como novedades ni como garantía de uso actual inalterado.

**[B1] Fowler, Martin. (2014, 15 de enero). Bounded Context.**
https://martinfowler.com/bliki/BoundedContext.html
Apoyo: modelos del dominio, vocabulario compartido y límites. Es una explicación
de DDD, no un estudio comparativo de resultados ni su fuente fundacional completa.

**[B2] Brandolini, Alberto / EventStorming. EventStorming, sitio oficial. Sin fecha única.**
https://www.eventstorming.com/
Apoyo: exploración colaborativa de procesos y dominios complejos.

**[B3] Cucumber. Example Mapping, documentación oficial. Sin fecha única.**
https://cucumber.io/docs/bdd/example-mapping/
Apoyo: historias, reglas, ejemplos y preguntas durante el descubrimiento.

**[B4] Cucumber. 10-minute tutorial, documentación oficial. Sin fecha única.**
https://cucumber.io/docs/guides/10-minute-tutorial/
Apoyo: escenarios concretos como especificación ejecutable. Usar la técnica no
obliga a adoptar la herramienta ni el lenguaje del ejemplo.

**[B5] Singer, Ryan / Basecamp. Shape Up: Introduction y Set Boundaries. Edición web.**
https://basecamp.com/shapeup/0.3-chapter-01
https://basecamp.com/shapeup/1.2-chapter-03
Apoyo: shaping, appetite, límites y ciclos. Adaptar partes no equivale a ejecutar
el método completo de Basecamp.

**[B6] Engineering at Meta. (2017, 31 de agosto). Rapid release at massive scale.**
https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/
Apoyo: antecedente de entrega frecuente y pruebas a escala.

**[B7] Foster, Christopher et al. / Engineering at Meta. (2025, 5 de febrero).
Revolutionizing software testing: Introducing LLM-powered bug catchers.**
https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/
Apoyo: ACH, mutaciones dirigidas y pruebas generadas con LLM para regresiones.

**[B8] Thummala, Sreeja et al. / Engineering at Meta. (2026, 29 de octubre).
Catching Bugs Before They Land: JiTTesting’s Human-on-the-Loop Approach at Full Scale.**
https://engineering.fb.com/2026/10/29/security/catching-bugs-before-they-land-jittestings-human-on-the-loop-approach-at-full-scale/
Apoyo: pruebas por cambio, diferencias de comportamiento y revisión humana.
Son resultados descritos por Meta, no una evaluación independiente de nuestra app.

**[B9] Graff, Michael y Sanden, Chris / Netflix Technology Blog. (2018, 10 de abril).
Automated Canary Analysis at Netflix with Kayenta.**
https://netflixtechblog.com/automated-canary-analysis-at-netflix-with-kayenta-3260bc7acc69
Apoyo: publicación progresiva y evaluación de métricas; no es una metodología de
levantamiento de requisitos ni una recomendación de instalar su plataforma aquí.
