# PUNTUA

Aplicación móvil de preparación universitaria. El proyecto incluye autenticación por correo, modo invitado, diagnóstico inicial y cuatro secciones principales: Libros, Misiones, Tienda y Perfil.

## Primer arranque

Necesitas acceso al repositorio en GitHub, Git, Node.js (22.13+ en la rama 22 o 24.3+ en la rama 24) con npm y una versión de Expo Go compatible con Expo SDK 58. [Referencia de Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/)

1. Clona el repositorio e instala las dependencias del archivo de bloqueo.

   ```bash
   git clone https://github.com/axeljosuesc/puntua-master.git
   cd puntua-master
   npm ci
   ```

2. Si todavía no tienes `.env`, copia `.env.example` como `.env` en la raíz. Pide al equipo los dos valores del proyecto Supabase autorizado.

   | Variable | Valor |
   | --- | --- |
   | `EXPO_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
   | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publicable del cliente de ese proyecto |

   Git ignora `.env`. Expo incluye las variables `EXPO_PUBLIC_*` en el paquete de la app. Usa la clave publicable y guarda las claves secretas de Supabase, `service_role` y las claves de Resend fuera del proyecto. Con la plantilla vacía queda disponible el modo invitado.

3. Inicia Expo y abre el QR en Expo Go. El comando usa un túnel y necesita conexión a Internet. Para probar por LAN, conecta el teléfono y la computadora a la misma red y ejecuta `npx expo start --lan`. Reinicia Expo después de editar `.env`. [Abrir un proyecto en Expo Go](https://docs.expo.dev/get-started/start-developing/)

   ```bash
   npm start
   ```

Para probar registro, OTP, recuperación y persistencia, crea tu propia cuenta de prueba dentro de PUNTUA con un correo que controles. Usa datos ficticios y evita compartir contraseñas, códigos o cuentas entre compañeros.

## Ramas y pull requests

Crea una rama por tarea desde `master` actualizada. El ejemplo muestra una rama para el banco de preguntas.

```bash
git switch master
git pull --ff-only origin master
git switch -c feat/banco-de-preguntas
```

Antes de publicar, revisa `git status` y `git diff`, ejecuta `npx tsc --noEmit` y prueba en Expo Go los flujos que tocaste. Incluye archivos concretos en el commit y publica tu rama.

```bash
git push -u origin feat/banco-de-preguntas
```

Abre un pull request en GitHub de tu rama a `master`. Resume el alcance, enumera las comprobaciones realizadas y solicita revisión a un compañero. Mantén el trabajo de cada tarea en su rama hasta que el equipo apruebe el pull request.

## Tecnologías y estructura

- React Native, React, Expo SDK 58 y TypeScript estricto.
- React Navigation para los flujos de entrada y las pestañas de la app.
- Supabase Auth y PostgreSQL con RLS. Resend entrega el correo de autenticación mediante el SMTP configurado en Supabase.
- AsyncStorage para las sesiones móviles y datos locales. Ocean Blue con modos claro y oscuro, Sora e Inter para la interfaz. Consulta [OCEAN_BLUE.md](OCEAN_BLUE.md).

| Ruta | Contenido |
| --- | --- |
| `App.tsx`, `index.ts` | Entrada de la app, onboarding y navegación principal |
| `lib/supabase.ts`, `src/auth/` | Cliente Supabase y flujos de autenticación |
| `src/navigation/`, `src/screens/` | Navegación visual y pantallas |
| `src/components/`, `src/theme/`, `src/types/` | Componentes compartidos, estilos y tipos |
| `src/data/` | Diagnóstico, preguntas diagnósticas, área de conocimiento y datos de las pantallas |
| `assets/`, `nebou_inicio/`, `nebou_diagnostico/` | Recursos gráficos |
| `supabase/` | Scripts SQL y plantillas de correo |
| [PRUEBAS-AUTH.md](PRUEBAS-AUTH.md) | Registro y casos de prueba |

Para trabajar en el banco de preguntas y los quizzes de aprendizaje, el punto de entrada visual es `src/screens/LibroAprendizajeScreen.tsx`. Las evaluaciones del libro están pendientes. `src/data/DiagnosticaQuestions.tsx` pertenece al diagnóstico inicial.

## Supabase

Las migraciones `01_profiles.sql`, `02_diagnostic.sql` y `03_knowledge_area.sql` ya se aplicaron al proyecto compartido. Consérvalas como referencia del esquema actual. Antes de volver a ejecutar SQL o cambiar el esquema, revisa el destino y acuerda el cambio con el equipo. Para desarrollar y probar la app con el proyecto existente solo necesitas la URL y la clave publicable.
