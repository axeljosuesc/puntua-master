# Progresión de aprendizaje

Las migraciones 05 a 08 incorporan la economía por cuenta, el rendimiento por componente y bloque, la selección adaptativa y el guardado de intentos y artículos. La migración 04 sigue siendo el punto de partida. La reversión operativa en `supabase/rollback/05_08_learning_progress.sql` conserva los datos almacenados.

## Cuentas e invitados

La primera consulta de una cuenta crea su saldo de 1.000 Sucres si aún no tiene cartera. La XP y el inventario empiezan en cero. La clave primaria de la cartera garantiza una inicialización por cuenta. La app conserva una copia de la economía local anterior en el dispositivo donde exista. Las compras y evaluaciones de invitados conservan el flujo anterior, con tienda local e intentos separados por su credencial.

La XP general suma la XP de los componentes. Los rangos empiezan en 0, 1.000, 2.500, 5.000, 7.500 y 10.000 XP. Los bloques acumulan aciertos y respuestas sin asistencia. Un intento pendiente puede reanudarse durante siete días. El servidor libera el potenciador reservado al abandonar explícitamente el intento o al detectar su caducidad cuando la cuenta vuelve a abrir una evaluación.

## Estado de validación

PostgreSQL local verificó dos identidades, 12 preguntas fáciles, 240 XP y 60 Sucres con todos los aciertos sin asistencia, compras, reanudación, 50/50, salto, XP ×3 y finalización repetida. El 12 de diciembre de 2026, Supabase confirmó el despliegue de las migraciones 05 a 08. Una transacción revertida con dos identidades sintéticas verificó el saldo inicial, un quiz de 12 preguntas, la finalización idempotente, la compra de un cofre y el aislamiento. La búsqueda de las cuentas de prueba autorizadas no devolvió ambas filas. La validación de la interfaz en Chrome, Expo Go y entre dispositivos sigue pendiente.

## Seguimiento de la validación con cuenta

Una consulta de solo lectura en Supabase Auth confirmó que la cuenta A está registrada y tiene el correo confirmado. La cuenta B no figura registrada. La prueba SQL anterior con identidades sintéticas sigue siendo independiente del recorrido con inicio de sesión en la aplicación.

Se volvieron a ejecutar las ocho pruebas existentes y la prueba de progresión en PostgreSQL local. El recorrido con cuenta A en Chrome y Expo Go requiere que su titular inicie sesión. XP, Sucres, compras, artículos y persistencia desde la interfaz quedan pendientes de esa comprobación.

## Validación personal en Chrome y Expo Go

13 de 15 pruebas superadas, según el titular de PUNTUA.

| Prueba | Estado |
| --- | --- |
| Simulacro General tras visitar Mi punto débil de Razonamiento Abstracto | Superada |
| Doce preguntas por evaluación | Superada |
| Aumento y disminución de XP | Superada |
| Sucres al completar evaluaciones | Superada |
| Nueva experiencia en Perfil | Superada |
| Actualización de rangos e insignias | Pendiente |
| Compra y apertura de cofres | Pendiente |
| 50/50 | Superada |
| Saltar pregunta registra un acierto | Superada |
| XP ×2 | Superada |
| XP ×3 | Superada |
| Artículos consumidos desaparecen del inventario | Superada |
| Saldo coincide en cuatro pestañas | Superada |
| Persistencia al volver a iniciar sesión | Superada |
| Recuperación de progreso en Chrome y Expo Go | Superada |

Estos resultados corresponden a la versión anterior a la interfaz de retroalimentación. La migración 09 se probó localmente y se confirmó su instalación en producción.

En esta iteración pasaron las diez pruebas de Node, incluidas las trece notas posibles y los límites de XP con las seis insignias. PostgreSQL local verificó la confirmación, el consumo repetido sin duplicación, la reanudación, la protección de respuestas futuras y el rechazo de cambios al finalizar. Las exportaciones Android, iOS y web finalizaron durante la iteración. Quedan pendientes las comprobaciones visuales en las cuatro resoluciones y la validación de la interfaz nueva en Expo Go.

## Rango general por componentes

El titular de PUNTUA confirmó el funcionamiento de los rangos individuales y sus insignias. El rango general promedia los niveles 1 a 6 de Matemáticas, Lengua y Literatura, Ciencias Sociales y Ciencias Naturales. El promedio se redondea al nivel más cercano, con las mitades hacia arriba. Un componente activo sin XP registrada aporta el nivel Postulante. La XP total suma los cinco componentes, incluido Razonamiento Abstracto.

Perfil y Resultados comparten el cálculo en learningProgress.ts. Supabase conserva la XP por componente y devuelve los cambios confirmados por evaluación. Resultados combina esos cambios con la consulta de progreso para los componentes restantes. Si la consulta falla, conserva la nota y los cambios individuales. El rango general se deriva en el cliente, sin una migración ni un rango guardado por separado.


## Integración con Misiones

Las rachas de Misiones nacen en la primera evaluación válida después de activar las migraciones 10 a 12. El protector optativo mantiene la continuidad tras faltar un solo día. Los días protegidos se registran por separado.

Consulta [MISIONES.md](MISIONES.md) para las reglas y pruebas.

## Despliegue y prueba real

La cuenta de prueba A obtuvo 240 XP y registró su primer día de racha en un Simulacro General real en Chrome. Perfil mostró 1.740 XP total y racha actual y máxima de 1 día.

Consulta [MISIONES.md](MISIONES.md) para el alcance y las pruebas pendientes.



## Reclamaciones de Misiones

La migración 13 mantiene los puntos de experiencia y los Sucres académicos al finalizar el quiz. Las recompensas de Misiones pasan a la cartera o al inventario compartido al reclamarlas. En Chrome con Supabase, un quiz sumó 40 Sucres académicos y dejó 150 pendientes. La reclamación actualizó la cabecera de 265 a 415 Sucres. El saldo y el recibo persistieron al recargar. La comprobación física de este flujo en Expo Go sigue pendiente.
