import type { Capitulo } from '../tipos';

const ZONAS = (en: number) => [
  { id: 'vestido', nombre: 'el vestido', en, x: 44, y: 39, w: 23, h: 19 },
  { id: 'bolso', nombre: 'el bolso', en, x: 47, y: 65, w: 30, h: 23 },
  { id: 'mosca', nombre: 'la mosca', en, x: 26, y: 27, w: 14, h: 10 },
  { id: 'cara', nombre: 'la sonrisa', en, x: 34, y: 8, w: 24, h: 18 },
  { id: 'paisaje', nombre: 'el paisaje', en, x: 4.5, y: 38, w: 20, h: 28 },
];

export const C4: Capitulo = {
  titulo: 'Próxima parada, ninguna',
  lugar: 'El desierto de los Faroles. Sábado por la mañana',
  fondo: 'cochera',
  resumen: 'Las famosas fotos del viaje de Amparo tenían truco. Ella se quedó en casa, junto a la radio, para que nadie jugara solo.',
  pasos: [
    {
      t: 'escena',
      id: 'c4-vera',
      fondo: 'autobus',
      lineas: [
        { q: 'vera', x: 'Vera Rueda, conductora. Línea de los Faroles. Próxima parada, ninguna: es un desierto.' },
        { q: 'lola', x: 'Vamos a Las Tres Sombras. ¿Sabe llegar?' },
        { q: 'vera', g: 'sospechoso', x: 'El autobús sabe llegar. El del navegador es nuevo.' },
        { q: 'anselmo', x: 'Señora, ¿apunta usted todo lo que decimos en ese cuaderno?' },
        { q: 'vera', x: 'Apunto los baches. Conducid vosotros un rato, que tengo que apuntar.' },
      ],
    },
    {
      t: 'conduce',
      id: 'c4-autobus',
      juego: 'autobus',
      titulo: 'El desierto de los Faroles',
      pide: 'Llevad el autobús hasta Las Tres Sombras. Haced caso al navegador en los cruces, recoged a la gente y no os llevéis ningún farol.',
      fondo: 'autobus',
      bien: [
        { q: 'vera', x: 'Habéis llegado y el autobús también. No siempre coinciden las dos cosas.' },
        { q: 'nadie', x: 'Las Tres Sombras: una fuente, una taberna y una cochera cerrada. La llave la tiene el tabernero.' },
      ],
    },
    {
      t: 'prueba',
      id: 'c4-escoba',
      juego: 'Escoba',
      titulo: 'La mesa limpia',
      pide: 'El tabernero solo da la llave a quien le barra la mesa. Con vuestras tres cartas, sumando 15 cada vez, no puede quedar ni una.',
      mec: 'escoba',
      d: { mesa: [39, 27, 6, 15, 11, 33], mano: [32, 13, 30] },
      datos: ['La sota vale 8, el caballo 9 y el rey 10.', 'Cada carta vuestra se lleva de la mesa lo que le falte para 15.'],
      pistas: ['El orden importa menos que el reparto: cada carta de la mesa solo se puede ir con una de las vuestras.', 'El rey de la mesa vale 10. Solo se va con vuestro tres y con otra carta pequeña.', 'El tres, con el rey y el dos. El cuatro, con el siete y el cuatro. El as, con la sota y el seis.'],
      bien: [
        { q: 'nadie', x: 'El tabernero deja la llave de la cochera sobre la mesa. «Hacía años que no la veía tan limpia.»' },
        { q: 'lola', g: 'sospechoso', x: 'Un momento. He puesto juntas las tres fotos de la abuela y hay algo que no me cuadra.' },
      ],
    },
    {
      t: 'prueba',
      id: 'c4-fotos',
      juego: '¿Qué ha cambiado?',
      titulo: 'Tres fotos, tres países',
      pide: 'El muelle, el avión y el hotel. Señala lo que no debería estar igual en las tres.',
      mec: 'busca',
      cereza: true,
      d: {
        lienzos: ['foto1', 'foto2', 'foto3'],
        cosas: [0, 1, 2].flatMap(ZONAS),
        rondas: [
          { dice: 'Siete semanas de viaje… y esto no se cambió ni un día.', id: 'vestido' },
          { dice: 'Lo sujeta exactamente igual, con el mismo dedo, en tres países.', id: 'bolso' },
          { dice: 'Alguien que ha viajado gratis en las tres fotos.', id: 'mosca' },
        ],
      },
      pistas: ['Mira a la abuela, no el paisaje. El paisaje sí cambia.', 'Piensa en lo que lleva puesto, en lo que lleva en la mano y en lo que lleva en el hombro.', 'El vestido, el bolso y la mosca del hombro.'],
      bien: [
        { q: 'anselmo', x: '¿La misma mosca? ¿Siete semanas? Eso no es una mosca, es una amiga.' },
        { q: 'lola', x: 'Abrid la cochera. ¡Ya!' },
      ],
    },
    {
      t: 'escena',
      id: 'c4-giro',
      fondo: 'cochera',
      da: ['carton', 'mensaje'],
      letras: 'MPRSUV',
      lineas: [
        { q: 'nadie', x: 'La puerta chirría. Entre el polvo, sonriente, con su bolso y su vestido de siempre, está la abuela.' },
        { q: 'anselmo', x: '¡Amparo! Qué callada estás.', cosa: 'carton' },
        { q: 'lola', x: 'Es de cartón. A tamaño natural. ¡Dos centímetros de grueso!', cosa: 'carton' },
        { q: 'nadie', x: 'La que dio la vuelta al mundo fue ella: la abuela de cartón. La de verdad no salió nunca de casa.' },
        { q: 'lola', x: 'Por detrás está llena de sellos con signos. Y hay una cinta grabada. Le doy.' },
        { q: 'amparo', x: '«Si habéis llegado hasta aquí, ya me habéis pillado. Yo tenía el billete. Lo que no tenía era con quién dejar la radio.»', cosa: 'radio' },
        { q: 'amparo', x: '«Cada domingo, alguien llamaba para jugar porque estaba solo. Y alguien tenía que contestar.»' },
        { q: 'amparo', x: '«Así que mandé de viaje a la de cartón, que no se marea, y yo me quedé en mi silla.»' },
        { q: 'anselmo', x: 'Por eso decía siempre aquello: «Yo desde aquí llego bastante lejos.»' },
        { q: 'vera', x: 'Se me ha metido arena en el ojo. En los dos. Subid, que la estafeta cierra.' },
      ],
    },
  ],
};
