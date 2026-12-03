# Instrucciones del proyecto

Antes de crear o modificar interfaces, leer `docs/ESTANDAR_UX_UI.md` y aplicar sus reglas de diseño responsivo, accesibilidad, componentes y formato de datos.

- Identificar primero la tecnología y arquitectura reales. No migrar tecnologías ni instalar dependencias sin autorización.
- Reutilizar tokens, componentes y helpers existentes; si faltan, centralizarlos sin duplicar funcionalidad.
- No modificar reglas de negocio, permisos, base de datos o contratos de API fuera del alcance autorizado.
- Aplicar el perfil regional configurado por el proyecto; no asumir COP si el proyecto usa otra moneda.
- Validar reglas y permisos en la capa de negocio y en servidor cuando exista. Preservar almacenamiento, seguridad, respaldos e integraciones existentes.
- Ocultar por defecto acciones no aplicables; no simular integraciones ni confundir confirmación manual con entrega real.
- Adoptar el estándar progresivamente por módulo; evitar refactorizaciones masivas.
- Verificar los criterios de aceptación del estándar y ejecutar las pruebas disponibles.
- Informar archivos modificados, pruebas realmente ejecutadas, decisiones no explícitas, limitaciones y pendientes.

Si el repositorio ya tiene un AGENTS.md, integrar estas instrucciones sin reemplazar las existentes. Las reglas específicas del proyecto prevalecen sobre los defaults de la guía.

Revisar los cambios existentes y conservar el trabajo del usuario. No publicar ni desplegar sin autorización. Si existe un plan de normalización del proyecto, consultarlo antes de modificar interfaces.
