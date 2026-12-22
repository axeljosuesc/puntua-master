# Banco visual y sonidos de PUNTUA

> Registro histórico del desarrollo visual conservado en la rama local feat/preguntas-visuales-futuro (d551a9e). El alcance vigente de feat/banco-visual-sonidos es exclusivamente el banco de texto y los sonidos. Consulta [BANCO_PREGUNTAS.md](BANCO_PREGUNTAS.md) para los resultados actualizados y las migraciones 15 y 16.

Desarrollo en la rama local feat/banco-visual-sonidos, creada desde 1.0 (9cb60de). La aplicación estable continúa en su carpeta original. Se conserva Ocean Blue, la navegación, la economía y las ilustraciones del equipo.

## Fuentes y revisión académica

Se usaron las copias locales de UCUENCAQUESTIONS y se descargaron los cuatro Excel y once MP3 de la carpeta de Drive autorizada. Los originales permanecen en su ubicación. Los resultados privados se guardan en una carpeta externa al repositorio. Los informes de Git solo contienen cantidades y procedimientos.

| Componente | Total | Con imágenes | Candidatas revisadas |
|---|---:|---:|---:|
| Matemáticas | 685 | 494 | 23 |
| Lengua y Literatura | 671 | 47 | 4 |
| Ciencias Sociales | 504 | 1 | 11 |
| Ciencias Naturales | 792 | 49 | 15 |
| Razonamiento Abstracto | 85 | 84 | 0 |
| Total | 2737 | 675 | 53 |

El índice contiene 2.282 registros de imágenes, incluidos 2.281 vinculados y una portada. Se procesaron todos y se obtuvieron 2.260 archivos únicos identificados por SHA-256; aproximadamente 49,7 MB. Las imágenes se conservan en PNG con sus dimensiones y transparencia. La cifra difiere de la estimación inicial de 2.262 archivos asociados. Se mantienen sus posiciones en enunciado y alternativas.

Se identificaron 305 preguntas con alternativas no estándar, 371 con enunciados repetidos, 58 con alternativas duplicadas, 1962 señaladas por la revisión inicial y 184 coincidencias exactas con una clave del Excel. Las categorías pueden superponerse. Las claves se cotejan por texto normalizado y por el conjunto de alternativas, conservando su letra real aunque cambie el orden. Una coincidencia sirve como corroboración, y la respuesta y el nivel reciben revisión adicional. Se registraron 61 resoluciones independientes, de las cuales 53 cumplieron los filtros para integrar el primer lote. Las 2.684 restantes permanecen en revisión. Las 675 visuales requieren revisión académica y de su asociación gráfica antes de entrar en evaluaciones reales.

## Preparación privada

Los scripts son reutilizables. Requieren Python con Pillow y openpyxl para procesar la extracción, Node y PGlite para simular la importación. Se debe usar una carpeta privada externa al repositorio y una lista de resoluciones con fuente, clave revisada, justificación, nivel y enunciado comprobado. El formato de cada resolución admite correct, explanation, level, difficultyJustification, expectedPrompt y expectedOptions. El archivo de resoluciones contiene claves académicas y permanece fuera de Git.

    python scripts/prepare_question_bank.py <extraccion> <excel> <salida-privada> --calculations <resoluciones.json>
    python scripts/prepare_question_import.py <salida-privada/review_queue.json> <salida-privada/simulation.sql>
    node scripts/simulate_question_import.cjs <referencia-privada.json> <salida-privada/review_queue.json>

El importador SQL recibe hasta 500 filas. El modo predeterminado simula. La opción --apply genera SQL de escritura únicamente para una base de pruebas o un despliegue expresamente autorizado. La función mantiene identificadores existentes, detecta duplicados por enunciado y medios, compara claves de alternativas reordenadas, valida las imágenes por hash y conserva conflictos para revisión. El banco de referencia local se construyó con los cuatro Excel, 400 registros e IDs sintéticos. La simulación dio 46 elegibles, 5 existentes y 2 conflictos. La escritura de prueba pasó de 400 a 446 filas. Repetir el lote produjo 51 existentes, 2 conflictos y cero inserciones. El resultado definitivo requiere el respaldo real de producción.

## Supabase y seguridad

El Dashboard confirmó el proyecto PUNTUA y la sesión Axel asociada al usuario de GitHub axeljosuesc. El banco remoto tenía 400 preguntas, 13 columnas y clave primaria bigint id. RLS estaba activa. Sin embargo, anon y authenticated disponían de SELECT y la política de lectura pública permitía todas las filas. Las RPC de evaluación eran SECURITY DEFINER. La migración 15 vuelve a revocar los accesos directos de tabla y columna y conserva el acceso mediante RPC.

- supabase/15_visual_question_bank.sql agrega configuración, referencias privadas de revisión, bucket puntua-question-media y las RPC v2. Las claves permanecen exclusivamente en PostgreSQL. Las imágenes aprobadas podrán servirse a invitados por URL pública con nombre hash, sin permisos de cliente para escribir o listar el bucket.
- Los clientes anteriores mantienen las RPC v1 y el formato de 12 preguntas de texto. Los nuevos usan v2 y tienen respaldo v1 si todavía no se ha desplegado la migración. Las preguntas almacenadas en un intento conservan texto, imágenes y código de alternativa. La confirmación y calificación conservan los límites de acceso por identidad.
- La función administrativa configure_bank activa Abstracto únicamente si hay al menos doce preguntas visuales verificadas de nivel inicial. Permite por separado general_five. Ambos parámetros llegan desactivados por defecto. Requiere aprobación académica y autorización comercial y técnica antes de habilitar. El general de 15 preguntas se ha probado en PostgreSQL local.
- El rollback 15 desactiva la selección visual y Abstracto, conserva intentos y recursos. Los intentos iniciados mantienen su número de preguntas y el servidor los puede finalizar.

El script backup_question_bank.sql contiene la consulta de respaldo. La consulta de solo lectura devolvió el agregado del banco real, pero la descarga del archivo con las claves fue rechazada por la revisión automática de seguridad de la herramienta. Falta autorización específica para descargarlo a una ubicación privada. Antes de producción corresponde generar y comprobar el respaldo del banco y el esquema/ACL, validar derechos de distribución de los recursos académicos y pedir autorización para migración, Storage e importación. El SQL de migración no se ejecutó en el proyecto real. Tampoco se publicaron datos académicos.

## Preguntas visuales

QuestionMedia recupera rutas estrictamente validadas del bucket, respeta las proporciones y ofrece progreso, reintento y ampliación con desplazamiento. Se usa en el enunciado, alternativas y revisión. La selección de 50/50 elimina alternativas completas mediante sus IDs originales. Saltar registra la clave del servidor. El progreso, XP por componente, rangos, misiones y rachas reutilizan las funciones vigentes. El cliente calcula la cantidad desde el intento, y conserva la distribución de 12 o 15 preguntas hasta finalizar.

## Sonidos

Se incorporó expo-audio ~58.0.12 y el peer expo-asset ~58.0.21 para SDK 58. El servicio de audio mantiene un reproductor, evita repetir eventos confirmados, limita pulsaciones rápidas y libera el reproductor cuando la aplicación va a segundo plano. Las preferencias de audio y de vibraciones son independientes y persisten localmente. El menú Configuración, accesible desde Perfil, conserva los temas existentes.

Los once archivos se copiaron con nombres normalizados a assets/sonidos/ para pruebas privadas. Los archivos compartidos de Drive tienen permiso de descarga, pero no se encontró una licencia de redistribución. Se excluyeron los MP3 y el mapa generado de Git. Esta rama funciona con un mapa vacío si no están presentes. Para probarlos localmente con las copias autorizadas:

    node scripts/prepare-sounds.cjs <carpeta-de-MP3>
    npx expo start --clear

El proceso crea assets/sonidos/sources.local.ts y copia los once recursos. Metro los resuelve únicamente cuando existen. No distribuir una exportación que contenga MP3 hasta confirmar los derechos de uso. Consultar la documentación del SDK en https://docs.expo.dev/versions/v58.0.0/sdk/audio/.

## Pruebas efectuadas

- TypeScript, 25 pruebas de Node, las pruebas locales de PostgreSQL de progresión, misiones, avatares y banco visual. Se verificaron 15 preguntas, aislamiento de roles, cuatro formatos, 50/50, salto, recibos idempotentes y reversión. Los tests de audio verifican persistencia, deduplicación, silencio y liberación.
- Chrome con un servidor local de prueba y datos sintéticos de PostgreSQL. Se abrió Especialidad, se cargaron imágenes, se amplió una figura, se cambió de oscuro a claro sin perder el intento, se usó 50/50 y salto, se reanudó un intento con ambos inventarios de 3 a 2, y se finalizó con 6 aciertos, 6 errores, +30 XP y +20 Sucres. Se comprobó revisión de imágenes y saldo 1.020 al recargar. Se desactivó audio y se comprobó persistencia con vibración todavía activada. El icono de reproducción de Chrome apareció durante la prueba; el modelo no soportó captura de audio, por lo que no se verificó auditivamente cada efecto.
- Chrome con un marco de prueba de 320×568, 360×640, 390×844 y 430×932: se observó el enunciado visual y su adaptación al ancho; en 320×568 y 360×640 se comprobó el desplazamiento hacia las alternativas. La comprobación es web con dimensiones móviles.
- ESLint terminó sin errores y con tres advertencias preexistentes de variables sin uso. Las exportaciones Android, iOS y web finalizaron, incluidas las once copias de audio locales.
- Expo Doctor pasó 18/20. Las observaciones son el icono existente no cuadrado (681x724) y Expo 58.1.3 frente al parche esperado 58.1.4. Después de instalar expo-asset ya no faltan peers. Se conserva el recurso gráfico y parche del equipo para revisión separada.

Pendientes: validación física en Expo Go, permisos de distribución y revisión del lote visual, copia privada auténtica y simulación definitiva de producción, autorización de la migración e importación, autorización del general de 15 preguntas y activación de Abstracto. La prueba de Chrome está aislada de producción.
