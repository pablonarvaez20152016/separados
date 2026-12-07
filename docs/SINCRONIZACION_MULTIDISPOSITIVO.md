# Evaluacion de sincronizacion entre PC y celular

Estado: investigacion inicial en rama developer. No hay sincronizacion automatica implementada ni servicios remotos configurados.
Base revisada: main, commit 9b8a800. No modifica la aplicacion ni migra datos.

## Necesidad
Operar sobre los mismos separados, abonos, contactos, notificaciones y actividad desde al menos dos navegadores. Compartir la URL actual no comparte los datos.

## Diagnostico del codigo actual
- app.js guarda un cofre completo cifrado en localStorage, clave separados.v1.
- saveQueue serializa escrituras solamente dentro de esa instancia de la pagina; no coordina otras pestanas, navegadores o dispositivos.
- save() sella records, contacts, notifications, activity y storeLogo mediante seal().
- useVault() abre una copia en memoria; restoreBackup() reemplaza la copia local. Importar un archivo NO combina cambios.
- AES-GCM usa un IV aleatorio por cifrado. No comparar ciphertext para decidir si dos estados tienen los mismos cambios.
- Cada cofre depende de su salt/clave y puede incluir recuperacion. Dos cuentas creadas independientemente no quedan vinculadas por usar la misma contrasena.
- servidor.cjs sirve archivos, escucha en 127.0.0.1:8000 y no tiene API, autenticacion ni almacenamiento compartido.
- La publicacion actual en GitHub Pages entrega archivos estaticos. Los datos de clientes nunca deben guardarse en Git ni publicarse con los archivos del sitio.
- Existen escrituras directas a localStorage en alta de cuenta, importacion y recuperacion ademas de save(); deben contemplarse en cualquier integracion.
- Regla actual: cada nuevo abono registrado agrega 15 dias al vencimiento y una excepcion puede solicitarse antes de vencer. La sincronizacion no debe duplicar esas transiciones ni recalcular registros historicos.

## Alternativas
| Alternativa | Ventaja | Limite |
|---|---|---|
| Archivo cifrado actual | Ya funciona y no requiere infraestructura | Transferencia manual; reemplaza datos y no resuelve ediciones simultaneas |
| Cofre cifrado remoto con revision atomica | Reutiliza el cifrado y permite una primera etapa de dos dispositivos | No combina ediciones: debe detectar conflictos y conservar ambas copias |
| Sincronizacion de operaciones por entidad | Puede combinar operaciones independientes y funcionar offline | Requiere IDs estables para abonos/eventos, migraciones versionadas y reglas de conflicto |
| Servidor que procesa operaciones de negocio | Autoridad central y validaciones transaccionales | Cambia la arquitectura y el modelo de privacidad; fuera de esta primera evaluacion |

## Propuesta para el primer prototipo
Empezar por cofre cifrado compartido, autenticacion real y control de concurrencia por revision; no elegir todavia proveedor ni enviar datos reales.

Flujo propuesto:
1. Elegir una copia canonica y exportar respaldo de ambos dispositivos antes de vincularlos. No sobreescribir ni unir automaticamente copias ya divergentes.
2. Vincular ambos dispositivos al mismo espacio privado autenticado. El nombre del empleado es una etiqueta de auditoria, no una credencial ni permiso.
3. Descargar y abrir el mismo cofre con sus parametros de cifrado. Conservar contrasena/clave y codigo de recuperacion fuera del servidor.
4. Al descargar, recordar revision remota confirmada. Al publicar, enviar cofre cifrado y revision esperada.
5. El servidor verifica autorizacion y actualiza revision y contenido en una unica transaccion solo si coincide la revision esperada.
6. Si hay conflicto, no sobrescribir y no reintentar ciegamente. Preservar copia local y remota; solicitar revision del cambio antes de repetir una operacion.
7. Usar identificador de solicitud idempotente: una respuesta de red perdida no debe duplicar publicacion ni abono. Asociarlo al contenido original de la solicitud, no generar otro IV/cuerpo en cada reintento.
8. La UI distingue guardado local, pendiente, sincronizado, sin conexion y conflicto. Guardado local no equivale a confirmado en el servidor.

La revision remota es monotona por espacio; no usar la hora del dispositivo ni ultimo guardado gana como criterio de conflicto. Debe existir coordinacion entre pestanas del mismo navegador y una copia duradera pendiente antes de confirmar una escritura local.

## Alcance operativo inicial
- Primer prototipo: conectado, dos dispositivos, una escritura remota aceptada por revision.
- Si PC y celular editan desde la misma revision, solo uno publica; el otro conserva su cambio pendiente. Esto evita perdida silenciosa pero NO permite fusion simultanea automatica.
- Una escritura offline puede conservarse localmente, pero no se considera sincronizada. No prometer aplicacion offline completa: hoy no hay service worker ni cache de arranque.
- Para operacion simultanea fluida, una segunda etapa necesitara sincronizacion de operaciones y politicas explicitas. Es una decision pendiente, no una funcionalidad implementada.

## Autenticacion, cifrado y recuperacion
- Separar acceso al servicio (sesion/autorizacion por espacio) de descifrado local.
- No colocar credenciales privilegiadas en el JavaScript, Git, URLs o archivos de prueba.
- Transferir solo mediante HTTPS. Acceso a cofres, revisiones e historiales requiere autenticacion y autorizacion en servidor.
- El servidor no debe recibir la contrasena local, clave AES ni codigo de recuperacion en claro. Evitar PII en metadatos y logs.
- Emparejamiento y revocacion de dispositivos quedan por disenar. Revocar acceso no borra una copia que un dispositivo ya descarg?.
- Cambiar contrasena o recuperar acceso cambia las claves del cofre: requiere control exclusivo de revision y volver a vincular/desbloquear otros dispositivos. No incorporar esta operacion como una escritura normal silenciosa.
- La importacion de un respaldo no debe publicarse automaticamente sobre el espacio compartido. Requiere una accion explicita distinta de restaurar localmente.
- Los respaldos locales siguen disponibles; una copia remota sincronizada no sustituye respaldos independientes.

## Contrato a evaluar, no endpoints creados
Un adaptador de sincronizacion separado del dominio expondria: leer cofre con revision; publicar condicionalmente con ID de solicitud; consultar resultado de solicitud. Respuestas diferenciadas: confirmado, revision en conflicto, no autorizado, temporalmente indisponible.
El almacenamiento remoto debe garantizar transaccion/compare-and-swap, aislamiento por espacio y retencion limitada de versiones. No usar un archivo publico compartido ni un repositorio como almacenamiento de clientes.

## Fases y entregables
1. Evaluacion actual: inventario de escrituras, riesgos y protocolo propuesto (este documento).
2. Prueba aislada con datos ficticios: concurrencia, reintentos, autenticacion y cifrado; elegir infraestructura tras comparar coste, mantenimiento y privacidad.
3. Integracion optativa bajo configuracion, conservando modo local y exportacion. Agregar UI de estado, vinculacion y conflictos antes de operar con datos reales.
4. Piloto PC/celular con respaldos, verificacion de datos y reversibilidad. Publicar solo con autorizacion.
5. Evaluar operaciones por entidad si se necesita editar simultaneamente u operar offline sin resolucion manual.

## Matriz minima de pruebas del prototipo
- Crear en PC, leer en celular; abonar en celular, consultar PC; conservar totales, fecha y auditoria.
- Dos abonos desde la misma revision: conflicto visible, sin perdida ni duplicacion, y extension de 15 dias aplicada una vez por operacion confirmada.
- Timeout despues de aceptar publicacion y reintento con el mismo ID: mismo resultado.
- Red cortada antes/despues de guardar; reinicio con cambios pendientes; cuota local agotada.
- Editar frente a eliminar; no retirado frente a abonar; recuperacion/cambio de contrasena frente a una sesion antigua.
- Cofre corrupto, contrasena incorrecta, sesion expirada, dispositivo revocado y acceso a otro espacio: no modificar datos validos.
- Pestanas simultaneas, borrado local e importacion: nunca publicar una copia vacia o restaurada sin autorizacion explicita.
- Ningun cambio en reglas financieras, formato, respaldos y recuperacion actuales.

## Decisiones pendientes
- Necesidad de operar sin conexion y de editar simultaneamente, ademas de alternar PC/celular.
- Usuarios autorizados y mecanismo de alta/autenticacion.
- Infraestructura, coste, region de almacenamiento y retencion de versiones.
- Eleccion de copia canonica y resolucion de discrepancias existentes.

## Resultado y limites
La rama developer inicia la evaluacion; la app sigue funcionando localmente. No se instalaron dependencias, crearon endpoints, enviaron datos ni alteraron cifrado, recuperacion o reglas de negocio. Las pruebas de dos dispositivos son requisitos futuros, no resultados ya obtenidos.
