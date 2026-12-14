# Economía provisional de la Tienda de Nebou

Cada identidad obtiene un saldo inicial de 1.000 Sucres y cinco contadores en cero cuando aún no hay un registro económico. Las cuentas se identifican mediante su UUID y los invitados usan su identificador de diagnóstico. La cabecera de las cuatro pestañas recibe el mismo saldo desde EconomyProvider.

## Compras y aperturas

El repositorio serializa las operaciones y guarda saldo, inventario, revisión y apertura pendiente en un único registro de AsyncStorage. Los botones quedan bloqueados hasta que termine la escritura. Si hay una apertura pendiente, se puede retomar desde Tienda y consultar directamente el resumen. Al retomar, la revelación individual vuelve a la primera recompensa del mismo cofre.

Cada compra sortea de forma independiente 3, 5 o 7 unidades. El catálogo mantiene los pesos sobre 1.000 y sirve tanto para el sorteo como para la tabla visible. La apertura y el resumen leen las recompensas registradas. Cerrar el resumen solo marca la apertura como terminada.

## Límites y futura integración

Es una economía exclusivamente local de pruebas. No es un saldo autorizado por el servidor, no se sincroniza entre dispositivos y puede perderse si se borran los datos de la app. Para producción, el repositorio deberá delegar la transacción a un servicio que valide la identidad, fije las probabilidades, descuente el saldo, asigne recompensas y almacene un identificador idempotente. El motor de quizzes podrá consumir artículos mediante operaciones autorizadas, registrando Saltar pregunta como respuesta asistida.

Pruebas reproducibles con `node --test tests/economy.test.cjs`. Comprueban los 1.000 tickets por cofre, la persistencia e identidad con almacenamiento simulado y las compras simultáneas. La simulación de frecuencias es una comprobación adicional de 100.000 recompensas por cofre.

## Integración de progresión

La integración de las migraciones 05 a 08 traslada la cartera y el inventario de las cuentas registradas a Supabase. El servidor confirma cada compra y conserva la apertura pendiente. La descripción de economía local de este documento corresponde al modo invitado y a la versión previa al despliegue.

## Representación de los artículos

La Tienda, la apertura y el resumen de cofres, la ficha de artículo y los controles del quiz comparten el componente ItemBadge. La comprobación personal de compra y apertura sigue pendiente.


## Integración con Misiones

Los cofres ganados se guardan como derechos individuales. Al abrir uno, el flujo reutiliza la pantalla de apertura y el contenido ya sorteado, con coste cero. El Cofre Leyenda permanece pendiente de contenido oficial.

Consulta [MISIONES.md](MISIONES.md) para las reglas y pruebas.

## Despliegue y prueba real

La cuenta de prueba A abrió en Chrome el cofre especial ganado por calificación. El saldo permaneció en 185 Sucres y el cofre entregó cinco artículos. Los siete cofres de Especialidad se probaron en PostgreSQL local.

Consulta [MISIONES.md](MISIONES.md) para el alcance y las pruebas pendientes.



## Cofres reclamados desde Misiones

La migración 13 registra un derecho por cada cofre reclamado. Misiones permite abrirlo desde la confirmación con la escena existente o conservarlo en Tienda. La apertura reutiliza el sorteo guardado y tiene coste cero. Los cofres restantes quedan disponibles individualmente. Leyenda se conserva hasta que se defina su contenido oficial. PostgreSQL local verificó siete aperturas independientes sin débito. En Chrome, con un cofre simulado, se recorrió el acceso directo desde Misiones hasta el resumen. La comprobación con un cofre real de la migración 13 y la prueba física siguen pendientes.
