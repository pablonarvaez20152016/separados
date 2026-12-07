# Primer pipeline: aprender integración continua

El archivo `.github/workflows/ci.yml` define un proceso de **CI**: integración
continua. Verifica cambios con GitHub Actions. No configura todavía despliegue,
fusión automática ni revisión con inteligencia artificial.

```text
Push a developer/main o pull request hacia main
                   ↓
Máquina temporal Ubuntu → descargar código → preparar Node 24
                   ↓
Comprobar sintaxis → probar formatos → revisar espacios del cambio
                   ↓
Resultado verde o rojo y resumen; no publica la aplicación
```

## Vocabulario del archivo

| Concepto | Significado | Ejemplo |
|---|---|---|
| Workflow | Proceso completo escrito en YAML | CI educativo |
| Evento | Lo que inicia una ejecución | push, pull_request |
| Run | Una ejecución concreta | La asociada a tu último commit |
| Job | Trabajo que corre en una máquina | verificar |
| Runner | Máquina temporal | ubuntu-latest |
| Step | Paso dentro del job | Ejecutar pruebas de formatos |
| Action | Componente reutilizable | actions/checkout |
| uses | Invoca una acción | actions/setup-node@v7 |
| run | Ejecuta comandos de terminal | node tests/formatters.cjs |
| Check | Resultado visible en un commit o PR | Verificar sintaxis y formatos |

La indentación de YAML es importante: usar espacios, no tabuladores. Los pasos
de un job se ejecutan en orden. Varios jobs serían independientes salvo que se
enlazaran con `needs`; este ejemplo utiliza uno para facilitar su lectura.

## Qué hace cada paso

1. **Descargar:** obtiene el código del evento y el historial para comparar commits.
   En un PR se comprueba la combinación de prueba preparada por GitHub.
2. **Preparar Node:** utiliza Node 24. No instala paquetes: las pruebas actuales
   utilizan módulos incluidos en Node.
3. **Sintaxis:** comprueba app.js, servidor.cjs y el archivo de pruebas. Esto no
   ejecuta la interfaz ni valida el comportamiento de los botones.
4. **Formatos:** verifica moneda, cantidades, valores ausentes, fechas civiles
   y cambio de día en Bogotá.
5. **Espacios:** compara los commits del push o la base del PR con el resultado.
   En ejecución manual o creación de rama, revisa el último commit.
   Un simple `git diff --check` sin argumentos no comprobaría los cambios ya
   confirmados en un checkout limpio: por eso se indican los commits.
6. **Resumen:** usa `always()` para mostrar resultados aunque fallen pasos anteriores.

Un comando con código de salida distinto de cero hace fallar el paso. Los pasos
normales siguientes se omiten. Verde significa que estas comprobaciones pasaron,
no que la app esté libre de errores: faltan pruebas de abonos, respaldos, cifrado,
interfaz y accesibilidad.

## Cómo observarlo en GitHub

1. Sube un commit con el workflow a developer.
2. Abre https://github.com/pablonarvaez20152016/separados/actions
3. Elige **CI educativo**, abre la ejecución y verifica su rama y commit.
4. Abre **Verificar sintaxis y formatos** y despliega los pasos para leer los logs.
5. En **Summary**, consulta el resumen del resultado.

Un PR `developer → main` también ejecuta CI. El filtro `pull_request.branches`
indica la rama destino, no la de origen. Es normal tener una ejecución de push
y otra de PR. No se ha creado ni fusionado ningún PR en esta tarea.

Se declara también `workflow_dispatch`. El botón **Run workflow** requiere que el
workflow esté disponible en la rama predeterminada. Mientras solo exista en
developer, usa el disparador de push para aprender; no necesitas fusionarlo a main.
Cuando esté disponible el botón, podrás elegir developer y ejecutarlo manualmente.

## Ejercicio: observar un fallo y su reparación

Primero observa una ejecución verde. Luego crea una rama temporal desde developer:

```powershell
git switch developer
git switch -c practica/ci-fallo
```

En el YAML cambia temporalmente el comando del paso 4 por:

```yaml
run: node -e "process.exit(1)"
```

Confirma y sube solo ese archivo en la rama de práctica. Abre un PR de
`practica/ci-fallo` hacia `main`, **sin fusionarlo**. El push de esa rama no dispara
CI porque no coincide con las ramas configuradas; el PR sí, porque su destino es main.
Observa el paso rojo y los pasos omitidos. No se tocaron datos ni reglas de negocio.

Restaura `run: node tests/formatters.cjs` en otro commit y súbelo a la misma rama.
El PR volverá a ejecutar CI y debería quedar verde. Cierra el PR sin fusionarlo y
vuelve a developer. Podrás comparar las dos ejecuciones y sus logs.

## Límites: CI, protección y despliegue son cosas distintas

- Este workflow informa resultados, pero no impide fusiones por sí solo.
- Para bloquear main con pruebas fallidas hace falta configurar protección o un
  ruleset que exija este check. Eso todavía no está configurado por esta tarea.
- No hay auto-merge ni agente de IA; este pipeline automatiza comandos.
- GitHub Pages conserva su configuración existente. Si alguien sube o fusiona a
  main, el despliegue actual puede ejecutarse independientemente de CI. Este ejemplo
  **todavía no es una barrera previa al despliegue**.
- Una siguiente etapa puede encadenar pruebas y despliegue, con aprobación, después
  de ampliar la cobertura y comprender este primer pipeline.

Solo se concede `contents: read`; no se añaden secretos ni acceso a datos de clientes.
La app y su almacenamiento no cambian.

## Referencias oficiales

- [Sintaxis](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
- [Eventos](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
- [Checkout](https://github.com/actions/checkout)
- [Setup Node](https://github.com/actions/setup-node)
