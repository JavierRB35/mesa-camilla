# La Mesa Camilla — hoja de ruta de nuevos juegos

Estado: propuesta de producto y desarrollo, no implementación ni compromiso de publicación.
Base: rama `claude/desarrollo-completo` (PR #2); revisar su estado antes de empezar cada fase.

## 1. Objetivo y oportunidad

Ampliar la aplicación de sobremesa para Android TV desde los ocho módulos identificados (Parchís, Oca, Damas, Dominó, Cuatro en raya con variantes, Bingo, Mentiroso y Sopa de letras) hacia un catálogo familiar variado, especialmente accesible a mayores de 50 años.

La infraestructura QR de la red doméstica permite usar la televisión como tablero y marcador común, y cada móvil como mano privada, cubilete, pulsador o interfaz de respuestas. Consultar [MOVILES-QR.md](MOVILES-QR.md), [ENCARGO.md](ENCARGO.md), `src/games/registry.ts`, `src/games/meta.ts`, `src/remote/phones.ts` y `src/remote/hub.ts`. El estado físico de los juegos actuales debe verificarse por separado; la existencia del código no acredita una prueba en la Xiaomi.

Principios: sin cuentas, anuncios, compras, servicios externos ni Internet obligatorio; red local cuando se empleen móviles; interfaz en español, sin teclado en la TV; estética coherente; juego sin presión temporal por defecto. Conservar modos clásicos y partidas guardadas. No copiar marcas, identidad visual, preguntas ni recursos de terceros sin autorización. Los nombres de trabajo son descriptivos y deberán comprobarse antes de publicar.

## 2. Prioridades propuestas

Complejidad estimada relativa, no presupuesto ni plazo. Los números de jugadores son modalidades objetivo; cuando corresponda se indicarán las variantes válidas en la configuración.

| Orden | Juego | Participantes | Mecánica y papel del móvil | Complejidad |
|---:|---|---|---|---|
| 1 | Generala | 2–6 | Cinco dados, hasta tres tiradas por turno, conservar dados y elegir categoría del marcador. Móvil opcional; tablero público. | Baja |
| 2 | Escoba del 15 | 2–4 | Cartas españolas: capturar combinaciones que sumen 15; mano privada en móvil, cartas y puntuación públicas en TV. | Baja-media |
| 3 | El Impostor | 3–6 (humanos) | Una palabra privada para todos salvo el impostor; pistas orales y votación secreta. | Baja-media |
| 4 | Cinquillo | 2–6 | Construir series de cada palo desde el cinco; mano privada, pasar solo si no existe jugada. | Baja |
| 5 | La Ruleta de las Letras | 2–6 | Resolver frases ocultas por turnos, elegir consonantes y vocales con reglas y marcador propios. | Media |
| 6 | El Rosco (nombre de trabajo) | 2–6 | Definiciones y letras iniciales o contenidas; respuesta desde móvil, pasar y recuperar pendientes; sin cronómetro obligatorio. | Media-alta |
| 7 | Damas chinas | 2–6 (configuraciones simétricas válidas) | Carrera de fichas por saltos, sin capturas. TV y móvil opcional. | Media |
| 8 | Chinchón | 2–6 | Robar, descartar, formar tríos y escaleras; manos privadas, cierre y puntos. | Media |
| 9 | Brisca | 2 o 4 (3 como variante posterior) | Bazas, triunfo, puntuación de cartas y parejas. Mano privada. | Media |
| 10 | La Gran Pregunta | 2–6 | Preguntas por categorías, respuestas privadas simultáneas, revelación y clasificación. | Media-alta |
| 11 | Palabras prohibidas | 4–6 | Equipos; el jugador que da pistas ve palabra y prohibiciones, el resto adivina oralmente. Validación humana. | Baja-media |
| 12 | Dibuja y adivina | 3–6 | Un jugador dibuja en su móvil y el resto ve el dibujo en la TV; turnos y validación de aciertos. | Media-alta |
| 13 | Cifras y Letras (nombre de trabajo) | 2–6 | Objetivo numérico y palabras formadas con letras disponibles; soluciones privadas. | Alta |
| 14 | ¿De qué año es? | 2–6 | Situar hechos históricos; respuesta privada, distancia al año correcto y explicación. | Media |
| 15 | Hundir la flota | 2 (o dos equipos) | Colocar barcos en el móvil, atacar coordenadas y mostrar únicamente resultados públicos en TV. | Media |

## 3. Fases de entrega

- **Fase 0 — consolidación:** verificar la rama de integración y coordinar PR #2 y la hoja de ruta QR #10. Confirmar en TV y móviles que los juegos existentes funcionan, que los guardados se conservan y que las sesiones privadas no exponen información. No bloquear tareas documentales independientes, pero no alterar ramas de otros agentes.
- **Fase 1 — variedad inmediata:** Generala, Escoba, Impostor y Cinquillo; cuatro experiencias distintas y primer núcleo de cartas españolas.
- **Fase 2 — concursos y estrategia:** Ruleta de las Letras, Rosco, Damas chinas, Chinchón, Brisca y Gran Pregunta. Preparar corpus originales y revisados antes de activar los concursos.
- **Fase 3 — interacción social:** Palabras prohibidas, Dibuja y adivina, Cifras y Letras, ¿De qué año es? y Hundir la flota.
- **Fase 4 — catálogo y sesión transversal:** La tarde de juegos y ampliación selectiva según pruebas de uso. No priorizar cantidad sobre calidad.

Cada juego se puede entregar y validar de forma independiente, coordinando los cambios comunes en el registro, el menú y el protocolo móvil. No publicar los módulos incompletos.

## 4. Catálogo posterior (candidatos, no obligación)

| Familia | Juegos adicionales |
|---|---|
| Cartas | Tute, Mus, Siete y media sin apuestas |
| Dados | Dados del 10.000 |
| Tableros | Ajedrez, Reversi, Backgammon, Molino, Puntos y cajas |
| Concursos | Adivina el precio, Verdadero o falso, Encuesta familiar, Adivina la película |
| Palabras | Palabra oculta, Ahorcado, Alto el lápiz, Anagramas, Letra perdida, Refranero |
| Sociales | ¿Quién soy?, Palabra secreta, Detective, Mímica, Mayoría absoluta, Coartada, Intruso |
| Ingenio | Parejas de memoria, Sudoku, Crucigramas, Código secreto, Secuencias, Encuentra las diferencias, Orden cronológico, Mapa de España, Adivina el personaje |

Objetivo orientativo: 40–50 juegos de calidad, agrupando variantes y evitando duplicados. Para encuestas, precios, historia y geografía, usar datos verificables, fechados y empaquetados; no inventar resultados de encuestas. Para cine y otros contenidos, utilizar materiales propios o con licencia compatible.

## 5. Arquitectura reutilizable

Ampliar el sistema modular existente sin introducir frameworks pesados ni duplicar las reglas de TV y móvil. Las reglas puras deben ser la fuente de verdad; la TV valida todas las órdenes.

1. **Cartas españolas:** baraja de 40/48 según modalidad, reparto, pozo, manos privadas, bazas, combinaciones y marcador.
2. **Dados:** RNG con semilla, tiradas, conservación, combinaciones y puntuación, sin alterar las reglas específicas del Mentiroso.
3. **Tableros:** selección, movimientos válidos, vista previa, coordenadas y reutilización de encuentros/liguillas cuando proceda.
4. **Concursos:** banco local versionado, preguntas, opciones, respuesta privada, revelación y puntuación simultánea.
5. **Palabras:** normalización española con reglas explícitas de tildes y Ñ, diccionario local con licencia, pistas y comprobación de respuestas.
6. **Información privada y social:** proyección pública y por asiento, votación, roles y pistas; aprovechar QR y sesiones existentes. No enviar secretos al DOM, respuestas HTTP, miniaturas, logs o móviles ajenos.
7. **Dibujo:** trazos limitados y agrupados, envío de cambios por lotes, sin redibujo continuo cuando no haya interacción; prototipo de rendimiento previo.

Evitar una refactorización masiva anticipada: extraer componentes comunes cuando el primer y segundo juego demuestren que son reutilizables. Los módulos deben integrar `registry.ts`, `meta.ts`, tipos, guardado con migraciones y vistas de móvil según corresponda. Para el juego simultáneo, gestionar duplicados, órdenes obsoletas, empate y reconexión de manera determinista; utilizar los mecanismos existentes y ampliarlos solo cuando sea necesario.

El soporte de máquina es deseable en cartas, dados y tableros; no forzar rivales artificiales en juegos de conversación, mímica o deducción social. Tres niveles donde tengan sentido y límite de cálculo no bloqueante según el encargo.

## 6. La tarde de juegos

Modo transversal para 2–6 personas o equipos: elegir varios juegos compatibles, duración y orden; reutilizar perfiles, asientos y conexiones QR sin volver a vincular; mostrar clasificación entre rondas, permitir pausa y reanudación, y emitir un diploma final. Si no todos tienen móvil, filtrar juegos que lo exijan.

Propuesta inicial de puntuación: en cada ronda, asignar a cada participante el número de rivales que quedan por debajo más la mitad de los rivales empatados; dividir por N−1 y multiplicar por 100. Así la victoria individual vale 100, el empate total vale 50 y todas las rondas pesan igual. En partidas por equipos, puntuar a cada equipo como unidad y mostrar su resultado a sus integrantes. No mezclar clasificaciones de equipos fijos con individuales hasta definir una regla explícita. Mantener el marcador propio de cada juego separado del global. Empates finales compartidos. Guardar la sesión y ronda activa de forma versionada.

## 7. UX y criterios de aceptación

- Categorías: Dados, Cartas, Tableros, Concursos, Ingenio y Sociales. Conservar acceso directo a Seguir jugando y favoritos/recientes cuando crezca el catálogo. Evitar una fila interminable de tarjetas.
- La TV muestra turno, acción siguiente, tablero y marcador públicos en tamaño legible desde 3 m. Mantener las medidas y límites del encargo, incluidas tipografías de al menos 36 px en 1920×1080, contraste, foco visible y margen del 5%.
- Los móviles solo muestran los controles pertinentes y la información del asiento correspondiente. Sin instalación, con reconexión y preservación de la mano/rol. La red local HTTP solo se considera apta para una red doméstica de confianza; no prometer confidencialidad frente a inspección de tráfico.
- Mando y ratón para toda navegación de TV; móvil obligatorio únicamente si la mecánica requiere información privada o interacción simultánea que no se pueda resolver en una sola pantalla. Permitir respuestas orales con arbitraje humano donde sea útil.
- Reglas breves, tutorial visual opcional y variantes de casa; sin cronómetro obligatorio; partidas rápidas y completas cuando proceda. No introducir apuestas ni compras.
- Pruebas unitarias de jugadas válidas e inválidas, puntuación, empates, azar reproducible, final de partida, guardado y migraciones; partidas simuladas de máquina donde proceda.
- Pruebas QR: aislamiento entre asientos, token revocado, repetición de órdenes, revisión obsoleta, caída y reconexión, recuperación de sesión y funcionamiento sin salida a Internet.
- Pruebas de regresión de los ocho juegos actuales y del guardado de seis mesas. Medir rendimiento en la Xiaomi: menos de 50 fotogramas en 10 s en reposo y objetivo de 55 fps entregados en animaciones, sin huecos mayores de 100 ms; respetar límites del encargo.
- Ejecutar `npm test` y `npm run build` para cada implementación, publicar con incremento de versión y notas siguiendo el canal existente. Acreditar prueba física en Xiaomi y, para los juegos QR, en Android e iPhone cuando sea posible; si falta acceso, registrar la prueba como pendiente, sin afirmar que se ha efectuado.

## 8. Coordinación

Esta PR documenta la propuesta. No cambia reglas, código, versión ni APK. La aceptación de la hoja de ruta no implica que todos los candidatos se deban desarrollar simultáneamente. Al iniciar una fase, registrar responsables, ramas, criterios específicos de cada juego y dependencias en GitHub. Revisar la disponibilidad y derechos de nombres, contenidos y recursos antes de publicar.
