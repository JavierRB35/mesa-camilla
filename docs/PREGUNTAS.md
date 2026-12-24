# Las preguntas de La tarta del saber

Van escritas en la app: seis temas y dos niveles, en `src/games/tarta/preguntas/`. Los ficheros `creativo-*.json` y `creativo2.json` (su segunda tanda) son las de la persona creativa, ya revisadas; los `propias-*.json`, las nuestras.

## Comprobar lo que hay

```
node scripts/preguntas.mjs
```

Cuenta las preguntas por tema y nivel, y avisa de fallos de formato, repetidas y parejas parecidas.

## Añadir una entrega nueva

1. Guarda el texto recibido en un fichero, por ejemplo `entrega.txt`. Vale tal cual, con varias listas seguidas.
2. `node scripts/preguntas.mjs entrega.txt` dice cuáles pasan, cuáles tienen fallos y cuáles se parecen a una que ya está.
3. Lee las que pasan: el detector mira la forma y las repeticiones, **no si la respuesta es verdad**. Hay que contrastarla con su fuente.
4. `node scripts/preguntas.mjs entrega.txt --guardar nombre` guarda las buenas con su identificador.
5. `npx vitest run tests/tarta.test.ts`.

Solo hay dos niveles. Si una entrega trae el nivel «medio», se reparte pregunta a pregunta entre `facil` y `dificil` antes de pasarla.

## Qué se descarta

- Respuestas que caducan (récords, cargos, «el más reciente»).
- Preguntas con dos respuestas defendibles, o con la respuesta dentro de la pregunta.
- Opciones como «ninguna» o «todas»: las respuestas salen barajadas y los peques solo ven dos.
- Una pregunta que ya está con otras palabras.

## Lo que hay que mirar a ojo

El detector no lo ve, y es donde más se falla:

- **Una falsa que también vale.** «Un acueducto romano famoso» es el de Segovia, pero también el de Mérida.
- **La buena que se delata** por ser la más larga, la más detallada, o la única con artículo, en singular o con otro formato. Alarga alguna falsa o acorta la buena.
- **Cómo suena.** Los números romanos y los títulos en inglés se arreglan solos al hablar en `src/games/tarta/voz.ts`; un título en inglés nuevo se añade allí, escrito como suena.

No cambies el identificador de una pregunta publicada: la app lo usa para no repetir las últimas que han salido.
