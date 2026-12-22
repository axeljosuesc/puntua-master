# Evaluaciones del Libro de Aprendizaje

## Banco real y auditoría del 8 de diciembre de 2026

El proyecto de Supabase de PUNTUA contiene 400 filas en `public.preguntas`. `id` es `bigint`, no admite NULL y es la clave primaria. `nivel_dificultad` es `bigint` nullable. Las demás columnas observadas son `area`, `materia`, `bloque`, `dificultad`, `pregunta`, `opcion_a`, `opcion_b`, `opcion_c`, `opcion_d`, `respuesta_correcta` e `imagen_url`. Todas son `text` y admiten NULL. El cliente conserva el identificador bigint como cadena.

Los valores de `area` coinciden con los nombres visibles de las cuatro materias activas. La selección usa esa columna. `materia` contiene subdivisiones como Biología, Química e Historia.

| Área en Supabase | Área guardada en PUNTUA | Componente | Fácil (1) | Medio (2) | Difícil (3) | Total aptas / filas |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Matemáticas | `matematicas` | `math` | 46/46 | 34/38 | 15/16 | 95/100 |
| Lengua y Literatura | `lengua_literatura` | `language` | 39/41 | 34/41 | 17/18 | 90/100 |
| Ciencias Sociales | `ciencias_sociales` | `social` | 47/47 | 39/39 | 14/14 | 100/100 |
| Ciencias Naturales | `ciencias_naturales` | `science` | 41/41 | 46/46 | 13/13 | 100/100 |
| Razonamiento Abstracto | `razonamiento_abstracto` | `abstract` | 0 | 0 | 0 | 0/0 |

El conteo de 385 preguntas aptas aplica los filtros automáticos de la migración. No es una validación académica manual del banco. Para revisión de Mateo:

- Enunciado repetido en Lengua y Literatura. IDs 272 y 281.
- Referencia visual probable. IDs 268 y 284 en Lengua y Literatura, y 316 y 318 en Matemáticas.
- Texto u opciones incompletos o repetidos. IDs 216, 232, 258, 267, 276, 293, 314, 347 y 359.
- El filtro conservador de referencias a alternativas detectó los IDs 319, 323, 334, 347, 360, 374, 377 y 393. El 347 ya queda excluido. Las preguntas aptas de este grupo mantienen las posiciones originales.

La tabla tiene RLS habilitado y una política pública de SELECT con `USING (true)`. `anon` y `authenticated` tienen privilegios directos de tabla. Una consulta HEAD con la clave publicable y sin sesión confirmó el acceso a `id` y a `respuesta_correcta`, sin descargar los valores. El Table Editor solo mostró `profiles`, `diagnostic_attempts` y `preguntas` en `public`. `git fetch` no encontró commits de quizzes en la rama del banco.

## Flujo de las evaluaciones

- Simulacro General selecciona 3 preguntas por componente activo y mezcla las 12.
- Especialidad selecciona 12 preguntas del área guardada.
- Mi punto débil usa la misma fuente diagnóstica que Perfil y reutiliza el desempate existente por rango, porcentaje y orden oficial. Selecciona 12 preguntas del componente obtenido.
- Si el componente es Razonamiento Abstracto, el Libro conserva su ilustración y deshabilita el botón. También lo deshabilita si no hay resultados para determinar el punto débil.

El servidor filtra enunciados vacíos, alternativas vacías o duplicadas, claves inválidas, enunciados repetidos y preguntas que podrían requerir una imagen. Se excluyen las URL con contenido. También se aplica un filtro de referencias visuales al enunciado y las opciones. Este filtro es heurístico. Las dificultades se conservan sin imponer cuotas.

Cada intento guarda un orden aleatorio de preguntas y alternativas junto con sus claves originales. En las preguntas que se refieren a la posición o letra de una alternativa se conserva el orden original. Las letras visibles indican posición. La calificación usa los identificadores persistidos. Si el banco no tiene suficientes preguntas, se indican los componentes afectados. El cliente no sustituye preguntas faltantes.

## Funciones y persistencia

La migración `supabase/04_learning_quizzes.sql` se aplicó el 8 de diciembre de 2026 en el proyecto de producción de PUNTUA, previa autorización. Creó un esquema privado para intentos y dos funciones RPC:

- `start_learning_quiz` elige las preguntas, crea el intento y devuelve las alternativas sin claves correctas.
- `finish_learning_quiz` exige las doce respuestas del intento, aplica un punto por acierto, calcula el porcentaje redondeado y devuelve las claves para revisar. Al repetir el envío con las mismas respuestas devuelve el mismo resultado guardado.

Las RPC usan un `search_path` vacío y nombres de esquema explícitos. Las cuentas se identifican mediante `auth.uid()`. Los invitados reciben un UUID aleatorio separado que autoriza únicamente su intento. El cliente usa AsyncStorage para guardar el borrador por identidad y modalidad y reanudar las preguntas en el mismo orden. El resultado registrado es remoto para cuentas. En modo invitado, se conserva una copia local separada por identificador de invitado y el servidor conserva el intento para validación e idempotencia. El tiempo incluye los intervalos entre salir y retomar. La tabla privada tiene RLS y carece de acceso directo para los roles de la app.

La migración revocó el acceso directo a `public.preguntas` para los roles del cliente. La política RLS, los permisos administrativos y la huella de las 400 filas se conservaron. El catálogo remoto y la rama publicada del banco no mostraron dependencias directas. Una herramienta externa de Mateo que use PostgREST con roles de la app deberá pasar por el acceso autorizado del equipo. Cualquier cliente invitado puede iniciar una evaluación mediante la RPC y las claves se revelan al completar su propio intento. Aún está por definirse la retención de borradores del servidor, especialmente los anónimos.

La [reversión operativa](supabase/rollback/04_learning_quizzes.sql) se ejecuta manualmente y requiere autorización por separado. Deshabilita las dos RPC y restaura los permisos directos previos sobre el banco, incluida la lectura de las claves. Conserva los intentos ya guardados.

Si falla la carga o el guardado, se puede reintentar desde el quiz o volver al Libro. La última respuesta se guarda en el borrador antes de pedir la calificación. Los modos que no fueron evaluados quedan fuera del resultado. `CompletedQuiz` representa una evaluación validada y deja el punto de integración para Misiones, Sucres, XP, rachas y rendimiento acumulado. Las imágenes y los comodines quedan pendientes de su integración futura.

## Validación

- TypeScript, ESLint y `git diff --check` pasaron. También se completaron las exportaciones de Android, iOS y web.
- `node --test tests/learningQuiz.test.cjs tests/economy.test.cjs` pasó las siete pruebas.
- La migración se ejecutó en una instancia PostgreSQL local con datos controlados. Se ejercitaron selección, filtros, orden de alternativas, puntuación, permisos, aislamiento e idempotencia.
- Chrome con respuestas RPC controladas completó el Simulacro General en 320 × 568, 360 × 640, 390 × 844 y 430 × 932. Se probaron también Especialidad, Mi punto débil con 0 % y sin datos, el bloqueo de Razonamiento Abstracto, la reanudación y el reintento de guardado. En navegador se recorrió el diagnóstico original de 15 preguntas y se verificaron compras y aperturas de la Tienda.
- Expo Doctor pasó 19 de 20 comprobaciones. Detectó la diferencia de parche entre Expo instalado `58.1.0` y el esperado `~58.1.1`.
- Después de activar la migración, PostgreSQL de producción confirmó el esquema privado con RLS, las dos RPC con `search_path` vacío y el bloqueo del acceso directo a preguntas, claves e intentos para `anon` y `authenticated`.
- Una prueba transaccional con el banco real verificó 14 intentos, las puntuaciones de 100, 75, 50, 25 y 0 %, el rechazo de Razonamiento Abstracto y el aislamiento entre dos identidades temporales y un invitado. El `ROLLBACK` descartó los datos de prueba de esa transacción. No estaban disponibles ambas cuentas de prueba anteriores.
- Chrome completó y revisó un Simulacro General en modo invitado con preguntas reales. La API rechazó la consulta directa de claves y dos solicitudes de calificación con un token de invitado ausente o ajeno. Reenviar las mismas respuestas devolvió el resultado guardado. Este simulacro de prueba quedó registrado.
- El responsable de PUNTUA confirmó personalmente que las evaluaciones funcionan correctamente desde Expo Go.

## Prueba en Expo Go

1. Desde la raíz del proyecto, iniciar Expo con `npm start` y escanear el QR.
2. Abrir Libro, elegir una modalidad, responder las doce preguntas y comprobar el resultado y la revisión. Interrumpir otro intento y retomar para comprobar su persistencia.
3. Repetir con una cuenta de prueba y en modo invitado. La migración ya está aplicada en producción.

El recorrido de registro, inicio de sesión y OTP con credenciales de prueba queda pendiente de una comprobación específica.

## Integración de progresión

Las migraciones 05 a 08 incorporan selección adaptativa, respuestas confirmadas en el servidor y recompensas para cuentas registradas. El flujo anterior de la migración 04 sigue disponible para invitados y borradores antiguos. Consulta PROGRESION.md para el estado de validación.

## Retroalimentación inmediata

La migración 09 confirma cada respuesta en el servidor y devuelve la corrección de esa pregunta. Continuar es una acción independiente. 50/50 quita dos tarjetas sin cambiar las letras de las demás. Saltar muestra la corrección antes de avanzar. La nota sobre diez se calcula para la presentación a partir del resultado validado. Los borradores antiguos exclusivamente locales conservan su flujo previo. Los invitados pueden recibir retroalimentación en intentos nuevos con su credencial de intento. Sus comodines y potenciadores siguen sin integrarse al quiz.

## Retroalimentación háptica

Perfil guarda el ajuste Vibraciones en AsyncStorage. Las pulsaciones normales y las selecciones usan efectos ligeros. Los aciertos, errores y comodines usan efectos después de una respuesta válida del servidor. Las correcciones restauradas en un intento pendiente se muestran en silencio. Los ascensos se reproducen al finalizar una evaluación con un cambio confirmado. La web usa un comportamiento sin vibración. La sensación y duración requieren comprobación en dispositivos físicos con Expo Go.

## Ajuste de intensidad y navegación

La pulsación normal usa impacto medio en iOS y Context_Click en Android. Las pestañas solicitan ese efecto sin esperar a que termine. Las respuestas conservan las notificaciones nativas de éxito y error. El ajuste del Perfil sigue aplicándose a todos los efectos.

Las cuatro secciones principales comparten una barra inferior y conservan sus vistas al cambiar de pestaña. El quiz y la apertura de cofres mantienen escenas independientes con el fondo de cada interfaz. En Chrome, Especialidad conservó su página al cambiar de pestaña y al volver de un quiz de invitado. La sensación háptica y los fotogramas de transición nativos siguen pendientes de verificación en Expo Go.

La validación previa a la publicación pasó TypeScript, ESLint, git diff --check y las 13 pruebas de Node. La versión instalada de expo-haptics, 58.0.8, coincide con la recomendada por el SDK de Expo instalado. La verificación física de la intensidad, la duración y las transiciones sigue pendiente.


## Integración con Misiones

La finalización progresiva en Supabase alimenta Misiones y rachas a partir de las respuestas ya confirmadas. Desde la migración 13, Resultados informa de las misiones que quedaron pendientes de reclamar. Los Sucres académicos siguen acreditándose al finalizar. En Chrome con Supabase se comprobó esa separación en una evaluación de Especialidad. Este cambio de interfaz queda pendiente de revisión física en Expo Go.

Consulta [MISIONES.md](MISIONES.md) para las reglas y pruebas.

## Despliegue y prueba real

En Chrome con Supabase real, un Simulacro General de 12 aciertos sin artículos avanzó cuatro objetivos en paralelo y completó la misión de calificación. Una prueba SQL reversible confirmó la repetición idempotente del cierre.

Consulta [MISIONES.md](MISIONES.md) para el alcance y las pruebas pendientes.

## Ampliación del banco de texto

La migración 15 corrige permisos directos del banco y la 16 prepara la importación privada de nuevas preguntas de texto con revisión académica. Se conservan las RPC vigentes, las 12 preguntas del Simulacro General y sus cuatro componentes. Las migraciones 15 y 16 se aplicaron en producción con autorización y se importaron 499 preguntas: 899 filas totales, 884 aptas y cero duplicados nuevos. Se verificaron las RPC vigentes y la progresión con una prueba reversible. Consulta [BANCO_PREGUNTAS.md](BANCO_PREGUNTAS.md).
