# Misiones, rachas y recompensas

## Catálogo oficial

| ID | Objetivo | Métrica | Meta | Recompensa |
| --- | --- | --- | --- | --- |
| 1 | Consigue 8 aciertos en una prueba | best | 8 | 8 × 50/50 |
| 2 | Consigue 6 aciertos en Matemáticas | subject | 6 | 1 × Cofre común |
| 3 | Consigue 6 aciertos en Lengua y Literatura | subject | 6 | 1 × Cofre común |
| 4 | Consigue 6 aciertos en Ciencias Naturales | subject | 6 | 1 × Cofre común |
| 5 | Consigue 6 aciertos en Ciencias Sociales | subject | 6 | 1 × Cofre común |
| 6 | Consigue 6 aciertos en Razonamiento Abstracto | subject | 6 | 1 × Cofre común |
| 7 | Completa una prueba sin utilizar comodines | clean | 1 | 300 Sucres |
| 8 | Completa una prueba de Mi punto débil | mode | 1 | 150 Sucres |
| 9 | Completa una prueba de Especialidad | mode | 1 | 150 Sucres |
| 10 | Completa un Simulacro General | mode | 1 | 150 Sucres |
| 11 | Consigue 15 respuestas correctas durante el día | correct | 15 | 1 × Cofre especial |
| 12 | Saca 8/10 o más en una prueba | grade | 1 | 1 × Cofre especial |
| 13 | Completa 14 pruebas | quizzes | 14 | 1400 Sucres |
| 14 | Consigue 30 aciertos en Matemáticas | subject | 30 | 2000 Sucres |
| 15 | Consigue 30 aciertos en Lengua y Literatura | subject | 30 | 2000 Sucres |
| 16 | Consigue 30 aciertos en Ciencias Naturales | subject | 30 | 2000 Sucres |
| 17 | Consigue 30 aciertos en Ciencias Sociales | subject | 30 | 2000 Sucres |
| 18 | Consigue 30 aciertos en Razonamiento Abstracto | subject | 30 | 2000 Sucres |
| 19 | Completa 7 pruebas de Mi punto débil | mode | 7 | 7 × Cofre especial |
| 20 | Completa 7 pruebas de Especialidad | mode | 7 | 7 × Cofre especial |
| 21 | Completa 15 pruebas sin utilizar comodines | clean | 15 | 60 × 50/50 |
| 22 | Completa 21 pruebas | quizzes | 21 | 5000 Sucres |
| 23 | Sube un rango | promotion | 1 | 1 × Cofre superior |
| 24 | Saca 10/10 en 10 pruebas | grade | 10 | 10000 Sucres |
| 25 | Completa 100 pruebas | quizzes | 100 | 1 × Cofre Leyenda |
| 26 | Consigue 30 aciertos en cada componente académico | balance | 30 | 1 × Cofre Leyenda |
| 27 | Consigue una racha de 30 días | streak | 30 | 1 × Cofre Leyenda |
| 28 | Haz que tu rango de especialidad sea el mejor de todos | specialty | 1 | 1 × Cofre Leyenda |
| 29 | Asciende tu rango general | general | 1 | 1 × Cofre Leyenda |

Las misiones 1–12 son diarias, 13–24 semanales y 25–29 especiales. Los IDs 6, 18 y 26 están registrados y deshabilitados por Razonamiento Abstracto. La métrica de componentes múltiples exige la meta en cada componente; cada contador se limita de forma independiente.

## Asignación y progreso

`mission_settings` configura tres diarias y tres semanales por defecto, junto con una especial activa cuando hay una definición elegible. Los periodos vigentes con capacidad anterior de dos pasan a tres donde corresponde. El servidor añade las asignaciones faltantes cuando se consulta el tablero, con elegibilidad y sin repetir objetivos del periodo. La actividad previa y los recibos existentes se conservan.

Las diarias se renuevan cada medianoche y las semanales cada lunes a medianoche en `America/Guayaquil`. `learning_missions` devuelve `serverTime`, `dailyEnds` y `weeklyEnds`. El cliente cuenta el tiempo transcurrido con un reloj monotónico y vuelve a consultar al vencer un periodo o regresar al primer plano. El domingo 13 de diciembre de 2026 a las 22:00, ambos vencimientos quedaban a 2 h. El lunes a las 00:00 quedaban 24 h y 7 días. El miércoles a las 18:00 quedaban 6 h y 4 días 6 h. La especial no caduca.

Cada asignación guarda una copia versionada del objetivo y del premio. Se evitan las repeticiones inmediatas cuando existen alternativas. Ante una pérdida legítima de elegibilidad se conserva la asignación bloqueada y se asigna un objetivo distinto. Una especial suspendida puede volver a activarse con su referencia y progreso previos. La rotación especial prioriza primero el menor ID elegible y conserva una sola misión activa. El evento que cierra una especial no se aplica a su sucesora.

La elegibilidad verifica preguntas aptas en las dificultades accesibles y el área y punto débil disponibles. Los objetivos de ascenso guardan los niveles de referencia y exigen superar tanto el nivel previo al intento como la referencia. El rango general usa el promedio de los mismos cuatro componentes activos que Perfil. La especial de Especialidad exige una subida real del componente asignado y superioridad estricta sobre los otros niveles.

Solo los quizzes progresivos registrados y finalizados generan eventos. Una respuesta asistida por 50/50 o Saltar no suma a objetivos de aciertos. Sí contribuye a la nota oficial si fue correcta. La nota de 8/10 se verifica con la fracción exacta, que exige al menos 10 aciertos de 12. El potenciador conserva los aciertos sin asistencia, pero invalida el objetivo sin artículos.

## Racha y protector

Cada fecha de estudio suma como máximo un día. El interruptor de Perfil autoriza el consumo automático y viene desactivado. Al volver tras faltar exactamente un día, la primera evaluación consume un protector disponible si la opción está activada. Registra el hueco sin sumarlo como estudio. Ausencias más largas reinician la racha al volver. La racha máxima se conserva y los días protegidos se registran por separado. El visitante necesita una cuenta para participar y su economía local queda separada.

## Entrega y cofres

Al completar una misión, la asignación queda pendiente de reclamar. El botón **RECLAMAR** ejecuta `claim_mission_reward(uuid)`, que valida el titular con `auth.uid()`, recupera el premio oficial de la asignación y lo acredita en la cartera o inventario existentes. El bloqueo de la cartera y el recibo único por asignación permiten reintentar con el mismo ID. Los recibos históricos se muestran como reclamados. Si una asignación histórica carece de recibo, requiere revisión antes de cualquier abono. La consulta previa al despliegue devolvió cero casos de ese tipo. Las misiones conceden únicamente los premios del catálogo. La XP y los Sucres académicos siguen su propio flujo.

Las recompensas de periodos anteriores y especiales reemplazadas aparecen en **Recompensas pendientes** hasta que el usuario las reclame. La siguiente especial elegible se activa al completar la anterior. Las misiones especiales completadas conservan su historial.

Cada cofre ganado tiene un derecho independiente. Común, Especial y Superior guardan un sorteo en el momento de concesión y entregan su contenido al comenzar su apertura gratuita. Todos conservan las probabilidades y cantidades existentes. Misiones muestra la ilustración original y ofrece abrir un cofre directamente o conservarlo en Tienda. Una recompensa de siete cofres crea siete derechos independientes. Se usa la escena existente, que abre un cofre a la vez. Si se interrumpe, se retoma el mismo contenido. Leyenda se guarda sin sorteo hasta que exista una configuración oficial.

## Esquema y operación

- `10_missions_catalog.sql` crea el catálogo, la configuración, asignaciones, periodos, eventos, rachas, recompensas y derechos privados.
- `11_missions_engine.sql` conecta el cierre de quizzes con la entrega automática y publica `learning_missions(boolean)` para consultar el tablero propio y editar el consentimiento de protección.
- `12_mission_reward_chests.sql` unifica el sorteo de cofres, serializa el cierre por cartera y publica `open_mission_chest(uuid)` para el derecho propio.
- `13_mission_claims.sql` amplía el tablero a 3/3/1 y añade la reclamación transaccional. El permiso `EXECUTE` de `claim_mission_reward(uuid)` se concede a `authenticated`. Los clientes siguen sin acceso directo al esquema privado.
- `rollback/13_mission_claims.sql` restablece la entrega automática de completados nuevos y conserva los derechos y recibos de la etapa de reclamación manual. Estos derechos siguen reclamables.
- `rollback/10_12_missions.sql` desactiva la concesión y retira las RPC nuevas. Conserva las tablas y premios, incluidas las aperturas ya concedidas.

Las migraciones 10–13 se aplican en orden sobre la 09. Producción ya tiene las cuatro. La 13 se aplicó incrementalmente. El cliente no puede enviar progreso, cantidades, fechas ni identidades. Las tablas permanecen bajo RLS en el esquema privado. Las operaciones se serializan con el bloqueo de la cartera de la cuenta.

## Comprobación en Expo Go

Tras confirmar el despliegue, iniciar PUNTUA con `npx expo start --lan` y abrir el QR desde Expo Go, en la misma red. Iniciar sesión con una cuenta de prueba. Revisar Misiones, completar una evaluación del Libro y comprobar Resultados, saldo, inventario y racha de Perfil. Reclamar la recompensa desde Misiones. Si es un cofre, probar abrirlo desde la confirmación o conservarlo para abrirlo más tarde en Tienda y verificar que el saldo no baja. Cerrar y abrir sesión y comprobar que se conservan asignaciones, racha y premios. Verificar un segundo dispositivo con la misma cuenta para comprobar la sincronización.

## Validación

La prueba PostgreSQL usa cuentas sintéticas y verifica los 29 registros, el bloqueo de 6, 18 y 26, cambios de lunes y año, entrega y apertura sin débito, reintentos, aislamiento, uso único del protector, racha máxima y rotación con Cofre Leyenda.


TypeScript, ESLint, git diff --check, las 13 pruebas de Node y Expo Doctor (20/20) pasaron. Se completaron las exportaciones de Android, iOS y web. En Chrome se revisó el tablero con datos simulados en 320 × 568, 360 × 640, 390 × 844 y 430 × 932, además del aviso de invitado, el panel de racha y la sección de cofres. Las pruebas de interfaz no modificaron Supabase.



## Despliegue y prueba real

En producción se aplicaron 10–12 en una transacción. Se verificaron 12 diarias, 12 semanales, 5 especiales, los IDs 6, 18 y 26 deshabilitados, la configuración 2/2, las diez tablas nuevas con RLS y las dos RPC limitadas a cuentas autenticadas. El banco conservó 400 preguntas.

En Chrome con Supabase real, la cuenta A completó un Simulacro General de 12 aciertos, sin artículos. Recibió 240 XP, 60 Sucres y un cofre especial por la misión de calificación. Misiones mostró 3/6 en Ciencias Sociales, 3/30 en Matemáticas, 1/10 en pruebas perfectas y 1/100 en la especial. La racha actual y máxima pasaron a 1 día. La apertura real del cofre especial entregó cinco artículos y conservó el saldo de 185 Sucres. Una recarga y una segunda pestaña de Chrome recuperaron el mismo tablero y saldo.

Una prueba SQL en producción con la misma cuenta y ROLLBACK verificó que repetir el cierre devolvía el mismo resultado. Esto cubre reintentos secuenciales. Las pruebas de simultaneidad entre dispositivos, cortes de red, cambio de cuenta durante una operación y la validación física en Expo Go siguen pendientes.

La prueba local ampliada verificó el paso de 29 a 30 días efectivos, su recompensa Leyenda y la ausencia de duplicados al repetir el cierre. También comprobó la elegibilidad de Especialidad, Mi punto débil y los objetivos de ascenso con niveles controlados.

## Validación de la reclamación manual

- TypeScript, ESLint, las 13 pruebas de Node y `git diff --check` pasaron. Las exportaciones Android, iOS y web terminaron. Expo Doctor pasó las 20 comprobaciones al acceder a la caché de Expo. `npx expo install --check` confirmó las versiones instaladas.
- PostgreSQL local verificó la transición 2/2 → 3/3, el progreso previo, los vencimientos y casos de calendario, los recibos antiguos, los Sucres, 8 y 60 comodines, siete cofres gratuitos independientes, el derecho Leyenda, el aislamiento y la reversión. Dos solicitudes al mismo ID enviadas desde el proceso de pruebas devolvieron el mismo recibo. Esta prueba usa una sola conexión.
- Supabase de producción confirmó 3/3, 400 preguntas, las 29 misiones oficiales, los IDs 6, 18 y 26 pausados, RLS activa en las tablas de Misiones y cero misiones históricas completadas sin recibo. La RPC quedó disponible para cuentas autenticadas. El invitado no tiene permiso para ejecutarla, y los roles de la app carecen de acceso directo al esquema privado. En Chrome, la cuenta autorizada mostró 3/3/1, con dos premios antiguos como reclamados. Un quiz de Especialidad sumó 40 Sucres académicos. Tras reclamar los 150 de la misión, el saldo subió de 265 a 415 y persistió al recargar.
- Se revisaron el tablero y el botón de reclamación en Chrome con datos sintéticos en 320 × 568, 360 × 640, 390 × 844 y 430 × 932. Una desconexión simulada después de guardar el premio mostró el aviso de reintento. Al reintentar se recuperó la confirmación y se abrió el cofre común desde Misiones hasta su resumen. Quedan pendientes la comprobación física en Expo Go, el cambio de cuenta durante una solicitud y las pruebas con conexiones independientes y cortes de red reales.
