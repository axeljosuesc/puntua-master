# Ampliación del banco de preguntas de texto

## Alcance vigente

La actualización de `feat/banco-visual-sonidos` conserva autenticación, Ocean Blue, sonido, vibración, aprendizaje adaptativo, economía, misiones, rachas, recompensas y el diagnóstico. Se mantiene el Simulacro General de 12 preguntas (tres de cada componente activo), Especialidad y Mi punto débil. La disponibilidad de Razonamiento Abstracto en las evaluaciones de aprendizaje y sus misiones permanece deshabilitada.

El desarrollo visual completo se conserva en la rama local `feat/preguntas-visuales-futuro` (d551a9e), junto con su migración, pruebas y documentación inicial. Sus recursos académicos continúan en la carpeta privada de trabajo. La rama actual conserva el cliente de evaluaciones de texto y la integración de sonidos. Las migraciones de texto conservan el acceso vigente mediante RPC y los recursos visuales permanecen en la rama de desarrollo independiente.

## Resultados académicos y respaldo

Se exportó desde Table Editor de Supabase PUNTUA la tabla public.preguntas, mediante la sesión autorizada del administrador. La descarga privada CSV contiene 400 filas, 13 columnas y 400 identificadores únicos. Cada uno de los cuatro componentes tenía 100 preguntas. El respaldo se guarda fuera del repositorio, junto con una copia JSON de trabajo. SHA-256 del CSV original: 56ffbf82dfe770b8d81d88d87dbb4356a5b6e2b25012ded324fa9caa1c244992.

Se procesó el inventario de 2737 preguntas de la Universidad de Cuenca. De ellas, 2061 corresponden a los cuatro componentes activos y carecen de imágenes vinculadas. La revisión se realizó en varios lotes sobre la extracción ya preparada, comparando las alternativas y resolviendo independientemente los cálculos, conceptos y casos de comprensión. Se contrastó cada enunciado con el respaldo real buscando coincidencias normalizadas, incluyendo variantes de espacios, acentos y puntuación. Se examinaron pares similares por enunciado y respuesta y se descartaron dos paráfrasis. Se corrigieron asignaciones temáticas inequívocas y se apartaron las que requerían revisión docente.

Se conservaron las decisiones académicas que pasaron la validación, junto con fuente, justificación, dificultad, componente, tema y subtema. La dificultad 1 corresponde a reconocimiento de conceptos o aplicación directa; la 2 a cálculos de varios pasos, aplicación o interpretación; la 3 a problemas no rutinarios de mayor complejidad. No se elevó artificialmente la dificultad para equilibrar la distribución.

| Componente | Anteriores | Nuevas fáciles | Nuevas medias | Nuevas difíciles | Nuevas | Total en Supabase |
|---|---:|---:|---:|---:|---:|---:|
| Matemáticas | 100 | 52 | 25 | 0 | 77 | 177 |
| Lengua y Literatura | 100 | 60 | 18 | 0 | 78 | 178 |
| Ciencias Sociales | 100 | 133 | 6 | 0 | 139 | 239 |
| Ciencias Naturales | 100 | 176 | 29 | 0 | 205 | 305 |
| Total | 400 | 421 | 78 | 0 | 499 | 899 |

Distribución confirmada de los 899 registros tras la importación: 596 fáciles, 242 medios y 61 difíciles. Se mantienen las preguntas difíciles existentes y sus niveles. El aumento confirmado es del 124,75%. La comprobación local y posteriormente en producción con el filtro vigente de la RPC confirmó 884 preguntas seleccionables: Matemáticas 172, Lengua y Literatura 168, Ciencias Sociales 239 y Ciencias Naturales 305. Las 499 nuevas superan este filtro. Las 15 filas originales no aptas se conservan y siguen excluidas de evaluaciones.

| Resultado del procesamiento | Cantidad |
|---|---:|
| Preguntas nuevas verificadas | 499 |
| Coincidencias de enunciado con el respaldo | 185 |
| Problemas estructurales o duplicados de origen | 281 |
| Ambigüedades detectadas | 27 |
| Fórmulas incompletas | 4 |
| Información insuficiente | 5 |
| Errores académicos | 3 |
| Duplicados similares descartados | 2 |
| Clasificación pendiente | 3 |
| Pendientes de revisión académica adicional | 1052 |
| Preguntas visuales de los cuatro componentes activos pospuestas | 591 |
| Abstracto pospuesto (85, incluidas 84 visuales) | 85 |
| Total | 2737 |

Los 281 problemas estructurales incluyen 243 casos con alternativas no estándar, 50 con alternativas duplicadas y 37 con enunciados duplicados; las causas se superponen. Los 1052 registros pendientes no han recibido aprobación académica y se excluyen del lote. No se presupone que todos sean aprovechables. Los informes privados contienen los identificadores, el motivo de exclusión, las resoluciones y hashes de los textos. Git contiene los procedimientos y resultados agregados, sin copiar las claves del nuevo banco.

Para corroborar determinados hechos históricos ecuatorianos se consultaron el [Banco Central del Ecuador](https://contenido.bce.fin.ec/documentos/PublicacionesNotas/Catalogo/NotasTecnicas/nota77.pdf), la [Constitución de 1998](https://www.wipo.int/wipolex/es/legislation/details/1220), la [Asamblea Nacional](https://www.asambleanacional.gob.ec/kichwa/noticia/9411-constitucion-de-1906-inicio-la-transformacion-del-ecuador) y el [estudio de la Universidad de São Paulo](https://sites.usp.br/portalatinoamericano/es/espanol-ecuador) sobre historia ecuatoriana. La revisión no representa una certificación externa del banco completo.

## Seguridad, migraciones e importación

- `15_question_bank_security.sql` corrige los permisos de tabla y columna para PUBLIC, anon y authenticated; RLS sigue activa. Las RPC de evaluación existentes conservan sus permisos y contrato.
- `16_text_question_import.sql` crea referencias de revisión privadas y un importador limitado a las cuatro áreas y al texto completo. Es idempotente, permite lotes de hasta 500 y simula por defecto. Conserva las preguntas actuales y busca coincidencias incluso si el área fue clasificada erróneamente. Las respuestas correctas continúan en PostgreSQL.
- `rollback/16_text_question_import.sql` desactiva el importador y conserva las preguntas, intentos y referencias ya almacenados. La corrección de seguridad permanece vigente.

Los archivos CSV, JSON, las decisiones académicas y los SQL generados con respuestas deben permanecer privados, fuera del repositorio. Antes de desplegar, revisar el esquema y ACL vigentes del proyecto, confirmar respaldo y autorización del uso de las fuentes, y pedir aprobación expresa para las migraciones y la importación. A continuación, repetir la simulación contra el banco remoto y verificar los resultados agregados antes de efectuar cualquier escritura de preguntas.

Procedimientos locales (Python, Node y PGlite externo disponibles):

    python scripts/prepare_text_bank.py <cola-original.json> <respaldo.json> <salida-privada> <revisiones-1.tsv> <revisiones-2.tsv> --exclusions <exclusiones.tsv>
    python scripts/prepare_question_import.py <salida-privada/candidates.json> <sql-privado/simulation.sql>
    node scripts/simulate_question_import.cjs <respaldo.json> <salida-privada/candidates.json>

El generador admite `--apply` para crear SQL de escritura. El archivo de producción se ejecutó de forma privada con guardas transaccionales y autorización expresa. **Las migraciones 15 y 16 se aplicaron en producción el 22 de diciembre de 2026, con autorización del responsable.**

## Validación efectuada

- TypeScript sin errores. ESLint sin errores y tres advertencias previas de variables sin uso. Se usó la configuración Expo del entorno de comprobaciones del equipo porque el repositorio no incorpora configuración ESLint propia.
- 23 pruebas automatizadas de Node superadas: economía, evaluaciones, rangos, vibración, sonido, temas y avatar. Las pruebas PostgreSQL de progresión, misiones, rachas, recompensas, cofres y avatar finalizaron correctamente.
- PostgreSQL local con las 400 filas del respaldo auténtico. La simulación obtuvo 499 elegibles; la escritura local produjo 899 filas conservando exactamente las 400 filas originales. Repetir la importación devolvió 499 ya existentes y cero nuevas.
- Se comprobó la denegación de permisos directos de tabla y columna, aprobación académica obligatoria, rechazo de medios y Abstracto, conflicto de clasificación entre componentes, duplicados y opciones inválidas.
- RPC probadas con preguntas importadas de los cuatro componentes: General de 12 preguntas, Especialidad y Mi punto débil, nivel adaptativo, acceso invitado, protección de claves antes de confirmar, 50/50, salto, potenciador XP, reanudación, calificación con recompensas idempotentes, misiones, racha y aislamiento entre identidades sintéticas. Una evaluación con 12 aciertos, 50/50 y salto, y multiplicador XP ×2 obtuvo 420 XP y 50 Sucres conforme a las reglas existentes.
- Las exportaciones web, Android e iOS de la rama de texto finalizaron correctamente con los once MP3 locales. Las exportaciones permanecen fuera de Git.
- En la validación anterior, Expo Doctor obtuvo 18/20 por el icono de 681×724 y Expo 58.1.3 frente al parche recomendado entonces 58.1.4. No se actualizaron dependencias de forma innecesaria.
- Axel confirmó personalmente que inició sesión y que los efectos de sonido funcionaron en Expo Go con el desarrollo previo. Las pruebas locales del servicio de sonido tras el ajuste de alcance pasaron. Las nuevas preguntas ya están en Supabase de producción; queda pendiente la comprobación física final en Expo Go con el banco ampliado y los sonidos rastreados.

## Sonidos

Los once MP3 originales están disponibles en la copia privada local de assets/sonidos. Se mantienen la configuración independiente, persistencia, deduplicación y reproductor expo-audio. El responsable de PUNTUA confirmó expresamente los derechos de distribución de los once MP3. Los once recursos y sus referencias se guardaron en el commit local ce63357, de modo que una instalación recién clonada pueda reproducir los sonidos. Para reconstruir las copias a partir de los originales autorizados, si fuera necesario, ejecutar:

    node scripts/prepare-sounds.cjs <carpeta-de-MP3>
    npx expo start --clear

La rama original `1.0` no se modificó durante esta etapa. No se publicaron ni fusionaron ramas. La publicación y fusión siguen pendientes de la confirmación final de las pruebas físicas.

## Despliegue de producción y revisión final (22 de diciembre de 2026)

- El responsable autorizó la migración 15 y, tras confirmar el permiso de utilización del material académico, la migración 16 y la importación de las 499 preguntas. También confirmó los permisos de distribución de los once MP3.
- Se verificó el SHA-256 del respaldo CSV y se restauraron las 400 filas en PostgreSQL local. Las columnas opcion_c y opcion_d contenían respectivamente 2 y 9 valores nulos, e imagen_url era nula en las 400 filas. El JSON exacto se restauró conservando esos valores. Su huella PostgreSQL MD5 coincidió con producción: 78a3ce4a46a12fb874c1872dda05ca2f.
- La prueba local ejecutó la migración 15 dentro de una transacción y comprobó que rollback recuperaba los permisos anteriores y que la huella de las filas permanecía intacta. Posteriormente aplicó 15 y confirmó la denegación de permisos de tabla y columna, un General de 12 preguntas de invitado, Especialidad de 12 preguntas autenticado y retroalimentación. La rama 1.0 utiliza las RPC y sus archivos de consumo del banco permanecen idénticos.
- En Supabase, 15 se ejecutó correctamente. Una consulta posterior comprobó 400 filas con la misma huella, RLS activa, ausencia de lectura directa para anon y authenticated y huella de las ocho RPC de evaluación y progresión sin cambios (483d036dfd63f6f877cdac2828c4a9a5).
- La migración 16 se ejecutó correctamente. La simulación remota confirmó 499 elegibles y cero conflictos. El SQL transaccional de importación comprueba la huella original, la selección de 884 preguntas y ausencia de duplicados antes de confirmar. Se ejecutó y verificó localmente usando el respaldo exacto.
- El primer intento de escritura recibió JWT failed verification. Tras recuperar el Dashboard, se comprobó que seguían existiendo exactamente 400 filas, 0 importadas y la huella original coincidía. Se reintentó la transacción autorizada y el SQL Editor confirmó su éxito. La consulta de producción mostró 899 registros, 499 importados, 884 aptos, las 499 nuevas aptas, 0 duplicados nuevos, 0 registros visuales o de Abstracto, 0 misiones de Abstracto habilitadas, ausencia de lectura directa para anon y authenticated y las huellas originales de banco y RPC intactas.
- Revisión de dificultad: solo tres preguntas de texto clasificadas inicialmente como Alta llegaron al conjunto estructurado. De ellas, dos se verificaron como nivel medio por la complejidad real de la resolución y una se excluyó por ambigüedad. Se mantienen los 61 registros difíciles originales; el lote de 499 contiene 421 fáciles y 78 medios. Se podrá ampliar el nivel difícil en una revisión académica futura sin alterar los pesos adaptativos.
- Nueva ejecución técnica: TypeScript correcto, ESLint sin errores (tres advertencias ya existentes), 23/23 pruebas automatizadas y exportaciones web, Android e iOS correctas con los once MP3 autorizados. Las dos observaciones de Expo Doctor (18/20) son el icono existente de 681×724 que debe reemplazarse en una fase de diseño por un recurso cuadrado, y el SDK Expo 58.1.3 frente al parche ~58.1.5 recomendado actualmente. Se conservó el SDK instalado y la ilustración aprobada. Queda pendiente la prueba física del banco ampliado.

- Prueba real de invitado con la API publicable posterior a la importación: la lectura directa se rechazó con HTTP 401, Abstracto se bloqueó y General devolvió 12 preguntas, tres por componente, sin claves antes de la confirmación. Once preguntas correspondieron al lote nuevo. Se confirmaron las doce respuestas y finalizó la calificación.
- Validación de producción con identidad sintética y rollback explícito: saldo inicial 1.000 Sucres; inventario de prueba con 50/50, salto y XP ×2; simulacro de 12 aciertos con los dos comodines obtuvo 420 XP y 50 Sucres, saldo 1.050. La repetición de 50/50 y de la finalización fue idempotente. Se comprobó consumo exacto de artículos, retroalimentación, persistencia de XP, racha de un día, misión reclamable y reclamación idempotente. Al probar el rango 6 de Matemáticas, la media de rangos produjo nivel general 2. Especialidad eligió niveles superiores y Mi punto débil mantuvo el componente pedido. El SQL finalizó con rollback. Una consulta posterior confirmó 0 usuarios, 0 perfiles, 0 billeteras, 0 intentos y 0 misiones de la identidad sintética, y el banco conservó 899 filas.
- Se inició Expo Go desde el worktree de desarrollo mediante el túnel en el puerto 8082. El túnel respondió HTTP 200 al manifiesto de Android. Se entregó el enlace y código QR para las comprobaciones físicas del responsable. La fusión y publicación siguen pendientes de su confirmación.
