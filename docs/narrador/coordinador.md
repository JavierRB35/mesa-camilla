# Encargo al coordinador · Narrador de La Mesa Camilla

Integra el repertorio de docs/narrador/frases.json en La Mesa Camilla. Usa frases.md para la revisión editorial. Trabaja sobre la última main de JavierRB35/mesa-camilla. Lee CLAUDE.md, docs/ENCARGO.md, docs/ESPECIFICACION.md y docs/PUBLICAR.md. Revisa las ramas y PR activas para coordinarte con quien ya esté trabajando en voz o juegos. Ejecuta el trabajo completo sin esperar un «continúa».

## Objetivo

Quien mira el móvil debe entender de oído quién ha jugado, qué ha hecho y cómo queda la partida. Primero la información y después la gracia. Mantén la voz opcional, el modo de voz clara y la información visible en la tele. Respeta el silencio elegido por el usuario.

## Integración

1. Audita src/core/voice.ts, el plugin Voz, el panel, los avisos actuales y los eventos reales de cada juego. Reutiliza el motor existente. Solo habla la tele, sin red, costes ni IA. Conserva los avisos útiles y evita duplicarlos.
2. Usa el JSON como fuente única de textos en ejecución. Asigna identificadores estables a las 31 situaciones y vincúlalas a eventos confirmados, sin deducirlos de textos de pantalla. Documenta el mapa y las situaciones sin equivalente real. No inventes reglas ni resultados. Revisa que cada variante tenga sentido en su contexto. Si falta información esencial, añade un dato público breve o usa el aviso actual.
3. Sustituye solo {jugador}, {rival}, {letra} y {palabra}. Pronuncia las letras en español, incluida la eñe. Si falta un dato, usa un aviso seguro. No leas marcas, tonos ni asteriscos. No reveles cartas, manos, palabras pendientes, pistas ni datos privados. En El Mentiroso espera a que se resuelva la acusación.
4. Prioriza resultados y cambios de turno. Evita que una broma corte un aviso importante. Agrupa eventos simultáneos, descarta mensajes caducados y cancela la voz al silenciar, salir o cambiar de mesa. Restaura el volumen ambiente incluso tras interrupciones. No bloquees el juego ni modifiques sus tiempos.
5. Alterna frases sin repetición inmediata. Usa cortas en jugadas frecuentes y reserva largas y favoritas para momentos destacados. Espacia los comentarios de espera y de mala racha. En juegos simultáneos evita narrar cada pulsación. Mantén el estado de una sola broma recurrente por sesión, en orden y solo cuando encaje. No fuerces el remate.
6. Añade pruebas de catálogo, sustituciones, secretos, prioridades, repetición, pausa, reconexión, revancha y cambio de juego. Valida 304 frases, 152 de cada longitud, 93 favoritas y 5 bromas de 3 intervenciones. Ejecuta npm test, npm run build y las comprobaciones Android del proyecto. Corrige regresiones.
7. Registra el trabajo en GitHub. Abre PR, verifica las comprobaciones, fusiona y publica siguiendo el proceso del proyecto con versión nueva y resumen de cambios. Prueba en la Xiaomi con dos móviles, sin conexión a internet, con voz activada y desactivada. Comprueba que se entiende mirando solo el móvil, que no se pisan las voces y que no se anuncian jugadas antiguas. Si no tienes acceso físico, entrega la APK validada y un guion mínimo de prueba. Distingue lo comprobado de lo pendiente y enlaza PR, pruebas y versión publicada.
