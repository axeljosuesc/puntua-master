# Ruta de aprendizaje de Puntúa

## Activación

Los scripts son locales. Requieren autorización para desplegarse. En una instancia con las migraciones anteriores hasta la 16, aplicar una sola vez y en orden.

1. **17_learning_path.sql** añade dos columnas opcionales de enfoque a attempts y un índice de historial. Crea una vista privada de preguntas elegibles y una función privada de dominio. Expone learning_path y resume_topic_quiz a cuentas autenticadas. Mantiene las firmas de inicio y reanudación de clientes anteriores, con la nueva selección académica.
2. **18_learning_mission_availability.sql** reutiliza el catálogo privado para determinar qué modalidades están disponibles. Conserva las condiciones de ascenso, premios y misiones ya asignadas.

Ambos scripts usan transacciones. No crean tablas ni reescriben intentos, saldos o inventarios. Antes del despliegue, contrastar las funciones actuales de la instancia con las migraciones versionadas y guardar sus definiciones. Una reversión debe restaurar las funciones previas, empezando por disponibilidad de misiones, conservando las columnas y los intentos. El selector nuevo también afectará a clientes antiguos que invoquen las funciones originales.

## Decisiones académicas

El tema se identifica mediante área, materia y bloque. El diagnóstico de tres preguntas por componente se suaviza con dos aciertos y dos errores previos. Con diagnóstico perfecto la estimación inicial es 5/7. Sin diagnóstico parte de 1/2. Cada área, materia y bloque combina su evidencia con ocho respuestas equivalentes del nivel superior. Los niveles comparten observaciones, por lo que el valor es una heurística de prioridad y no una probabilidad calibrada.

Solo cuentan respuestas sin asistencia de intentos completados por la cuenta. Los aciertos y errores pesan 2 durante siete días, 1 hasta treinta días y 0,35 después. El nivel objetivo empieza en 1. Sube a 2 con dominio de 0,55 y un intento, y a 3 con 0,78 y al menos dos intentos. La XP se mantiene en rangos, misiones y recompensas.

La práctica prioriza el tema elegido. Si faltan preguntas, completa las doce con otras del área. Se evita saltar dos niveles antes de favorecer preguntas ausentes de los tres intentos recientes. Si el banco es limitado puede haber repeticiones o niveles vecinos. Los simulacros conservan tres preguntas por área.

El plan ordena hasta cuatro actividades. Combina 0,5 por necesidad, 0,3 por novedad y 0,2 por tiempo relativo al intervalo de repaso. La necesidad disminuye al mejorar, la novedad cae con cada intento y la urgencia crece hasta dos intervalos. Se penalizan las tres áreas practicadas más recientemente y se diversifica cada grupo de recomendaciones. El repaso vence tras 1, 3, 7 o 14 días según dominio e intentos. Estos parámetros requieren calibración con uso real.

La ruta se recalcula al recuperar el foco. Los doce últimos resultados se muestran desde el historial persistido, que se conserva completo. Repasar abre una práctica nueva o recupera su borrador. El cálculo de premios sigue en finish_learning_quiz. Las cuentas sin la migración usan la modalidad por componente y el selector anterior del servidor. Los invitados conservan su flujo local y la orientación diagnóstica.

## Verificación

Ejecutar node --test tests/*.test.cjs y npx tsc --noEmit. Las suites tests/progression.postgres.cjs y tests/avatar.postgres.cjs requieren @electric-sql/pglite en NODE_PATH externo al paquete móvil. ESLint puede ejecutarse con la configuración plana de Expo fuera del paquete.

En una instancia de pruebas autorizada, medir el coste de consultar el banco y el historial de cuentas antiguas, verificar las políticas de acceso y confirmar cantidades por bloque. En Expo Go comprobar pantallas pequeñas, temas claro y oscuro, movimiento reducido, reanudación entre dispositivos, cofres comprados y de misiones, pulsaciones rápidas, silencio y retorno desde segundo plano.
