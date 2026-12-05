# Pruebas de autenticación de PUNTUA

Desde la carpeta del proyecto, ejecuta `npm start` y abre el QR en una versión de Expo Go compatible con el SDK 58. El túnel requiere conexión para cargar el paquete. Para probar un arranque completamente desconectado, usa una compilación que incluya el paquete JavaScript.

## Configuración verificada

- Supabase Free: proveedor Email activo, registro habilitado, confirmación obligatoria y contraseña mínima de 8 caracteres.
- OTP de 6 dígitos con 600 segundos de vigencia. Intervalo de reenvío de 60 segundos y límite de 30 correos por hora. El temporizador de la app indica el mínimo y el servidor puede exigir más tiempo.
- SMTP personalizado con Resend Free. El dominio de envío pasó la verificación DNS y quedó habilitado. Las plantillas de confirmación y recuperación incluyen `{{ .Token }}`.
- `profiles` tiene RLS, referencia a `auth.users` y un disparador para crear el perfil. La migración del diagnóstico se aplicó en una transacción. La tabla de intentos tiene RLS por propietario y una clave compuesta por usuario e intento. El guardado usa `submit_diagnostic` y tolera reenvíos del mismo intento.

## Resultados

- Expo Go: el responsable del proyecto confirmó que probó satisfactoriamente el inicio de sesión y la autenticación. No se registró el resultado individual de cada caso de la lista siguiente.
- Chrome: se comprobó la carga inicial de la versión web servida por Metro. El flujo completo con cuentas de prueba quedó sin verificar en navegador.
- API sin sesión: `profiles` devolvió una lista vacía. La lectura de `diagnostic_attempts` y la ejecución de `submit_diagnostic` se rechazaron con HTTP 401 y código `42501`.

## Casos de prueba

- Registrar una cuenta de prueba, probar un código incorrecto y después el correcto. Comprobar el correo confirmado, la creación del perfil y el acceso a conocimientos previos.
- Verificar el reenvío antes y después de 60 segundos, los límites de solicitudes y el rechazo de códigos caducados o reutilizados.
- Recuperar la contraseña, cerrar y reabrir durante la verificación, comprobar el acceso a la pantalla de nueva contraseña y volver a iniciar sesión.
- Completar el quiz, cortar la red al guardar y reintentar. Comprobar un solo registro con el UUID correcto y la navegación posterior al diagnóstico.
- Probar restauración de sesión y borrador, aislamiento de resultados entre dos cuentas y modo invitado sin conexión con los recursos ya cargados.

## Respaldo

Para proyectos Free, exporta roles, esquema y datos por separado con `supabase db dump` antes de cambios estructurales y periódicamente. Guarda los archivos cifrados fuera del repositorio y conserva la cadena de conexión en un gestor de secretos. No se generó un respaldo manual al aplicar esta migración.

[Documentación de respaldos de Supabase](https://supabase.com/docs/guides/platform/backups)

## Interfaces y área de conocimiento

- El responsable del proyecto confirmó en Expo Go que el rediseño de Libros, Misiones, Tienda y Perfil, y la selección del área de conocimiento, funcionan correctamente. También confirmó que aplicó manualmente `supabase/03_knowledge_area.sql` y que se resolvió el acceso con cuentas anteriores a la migración.
- La app consulta el diagnóstico existente antes de comprobar el área. Un perfil con área pendiente pasa a selección y, tras guardar, abre Libros. El área aparece en Perfil y en Especialidad. El invitado mantiene su elección localmente bajo su identificador de diagnóstico.
- Las comprobaciones automatizadas en navegador cubrieron la presentación compacta, el modal de rangos, la navegación de Libros y la restauración del área del invitado. Los casos de cambio de cuenta, desconexión y fallo de sincronización de metadatos se comprobaron con Supabase simulado.
- La comprobación específica de la restricción CHECK y del aislamiento RLS con dos sesiones reales se mantiene como caso pendiente de documentar.
