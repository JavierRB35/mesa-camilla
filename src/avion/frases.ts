/** Lo que dice Puri, la sobrecargo, por megafonía. Sin DOM ni voz: se prueba en `tests/avion.test.ts`. */
import { CIUDADES, type Cruza } from './ciudades';
import type { Broma, Contra, Nota, Nueva, Suceso } from './viaje';

const NUM = ['ninguno', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];

const SALE = [
  'Les habla Puri, su sobrecargo. Abróchense los cinturones, que hoy pilota {n}.',
  'Bienvenidos a bordo. Las salidas están delante, detrás y donde ustedes puedan.',
  'Señores pasajeros, salimos hacia {d}. Quien se haya dejado el gas encendido, que lo diga ahora.',
];
const SALE_OTRA = ['Próxima parada, {d}. Los que siguen, que no se levanten: se quita el sitio.', 'Repostados y desayunados. Nos vamos {a}.', 'Otra vez para arriba. Destino, {d}.'];
const DESPEGA = ['¡Arriba! Las ruedas se quedan donde están, que las hemos contado.', 'Ya volamos. Pueden abrir los ojos.', 'Hemos despegado. Yo tampoco me lo explico.', 'Arriba. Y la suegra de la fila cuatro, sin parar de rezar.'];
const EMPIEZA: Record<Suceso, readonly string[]> = {
  calma: ['Vuelo tranquilo. Disfruten de las vistas, que en tierra se pagan.', 'Todo en calma. Aprovechen para ir al baño, de uno en uno.', 'Qué bien se está cuando se está bien. Ahora paso con los cacahuetes.'],
  gansos: ['Gansos a la vista. Tienen preferencia, y peor carácter que usted.', 'Vienen gansos de frente. Van a su pueblo, como todos.'],
  globos: ['Concentración de globos. No los pinche, que hay gente dentro.', 'Globos por todas partes. Páselos con cariño.'],
  tormenta: ['Tormenta. Esquive las nubes negras: dan calambre.', 'Viene tormenta. El que haya tendido, ya lo siento.'],
  niebla: ['No se ve nada. Siga los aros, y si oye campanas, suba.', 'Niebla cerrada. Vaya de aro en aro, como en el circo.'],
  viento: ['Viento fuerte de lado. Sujeten el peluquín.', 'Ráfagas. La señora del ocho pregunta si esto es normal. Le he dicho que sí.'],
  jubilados: ['¡Secuestro! Cuatro jubilados han tomado la cabina. Exigen ir a Benidorm. Siga los aros morados.', '¡Nos secuestran! Son cuatro jubilados con sombrilla. O Benidorm, o no hay siesta. Por los aros morados.'],
  tuna: ['¡Secuestro! La tuna ha tomado el avión. No se van hasta que lo baile: ládeese a un lado y a otro.', 'Se nos ha colado la tuna. Solo paran si el avión baila: izquierda, derecha, izquierda.'],
  nino: ['El niño de la fila tres quiere montaña rusa. O sube y baja, o sigue llorando.', 'El niño exige emociones fuertes. Arriba y abajo, arriba y abajo.'],
  cabra: ['Una cabra se ha comido los mandos. Ahora todo va al revés.', 'Hay una cabra en la cabina. Lo ha cambiado todo de sitio: gire al contrario.'],
  loro: ['Un loro se ha hecho con el GPS. Los aros rosas son mentira.', 'El loro da las indicaciones. No le haga caso: los aros rosas son suyos.'],
  merienda: ['Voy a servir la sopa. Ni un meneo, que quema.', 'Paso con el café, muy caliente. Manténgalo recto o hay denuncia.'],
  motor: ['Un motor tose. Dele al botón muchas veces, hasta que arranque.', 'Se ha calado el motor. Botón, botón, botón, como con el coche de mi padre.'],
  parto: ['Una señora se ha puesto de parto. Aterrice como una pluma, por lo que más quiera.', 'Viene un bebé en la fila seis. Cuando baje, con mucha suavidad.'],
};
const BIEN: Partial<Record<Suceso, readonly string[]>> = {
  jubilados: ['Los jubilados se tiran en sombrilla sobre Benidorm. Dejan propina: veinte céntimos.', 'Benidorm. Saltan los cuatro y ya están pidiendo mesa.'],
  tuna: ['La tuna, emocionada, salta en capa. Se han dejado una pandereta.', '¡Ole! Se marchan cantando. Que no vuelvan.'],
  nino: ['El niño aplaude. La madre, verde.', 'El niño se ha dormido. Que nadie respire.'],
  cabra: ['La cabra se ha hartado y se ha ido a primera clase. Los mandos ya van bien.', 'Hemos cambiado la cabra por un bocadillo. Todo vuelve a su sitio.'],
  loro: ['El loro dimite. Dice que con usted no se puede.', 'No ha picado. El loro está hablando con su abogado.'],
  merienda: ['Ni una gota fuera. Usted, de camarero, un figura.', 'Sopa servida y ni una mancha. Que conste en acta.'],
  motor: ['¡Arrancó! Era de darle cariño.', 'Ya va. No pregunten qué pieza ha salido volando.'],
};
const MAL: Partial<Record<Suceso, readonly string[]>> = {
  jubilados: ['Se ha pasado Benidorm. Ahora los jubilados cantan. Todos.', 'Benidorm era ahí. Los jubilados se quedan, y han sacado el dominó.'],
  tuna: ['La tuna empieza otra vez «Clavelitos». Culpa suya.', 'Si no baila, cantan. Y están cantando.'],
  nino: ['El niño llora. Y ha contagiado a tres señores.', 'Nada de montaña rusa. El niño da patadas al asiento. A todos.'],
  loro: ['Ha picado. El loro se está riendo, y con razón.', 'Aro falso. El loro ya lo está contando por la radio.'],
  merienda: ['La sopa, por el pasillo. Y por el señor de la fila dos.', 'Se ha derramado el café. Encima del comandante.'],
  motor: ['Ya lo arranco yo, de una patada. Listo.', 'Le he dado yo con el zapato y ha ido a la primera.'],
};
const PIRUETA = ['¡Una pirueta! Los de la derecha ahora están a la izquierda.', 'Qué bonito. La dentadura del señor del cinco ha dado la vuelta también.', '¡Olé! Y ahora, a recoger las maletas del techo.', 'Todo del revés. Como mi vida, pero con vistas.'];
const GOLPE: Record<Contra, readonly string[]> = {
  tejado: ['Nos llevamos una antena. Ese barrio, hoy, sin fútbol.', 'Eso era un tendedero. Llevamos tres sábanas y unos calzoncillos.', 'Por el tejado no, que lo acaban de arreglar.'],
  monte: ['Hemos podado un pino. De nada.', 'Montaña. Suelen estar en el suelo, sí.', 'Hemos peinado el monte. Y a una cabra, a raya.'],
  agua: ['Agua. Hay un besugo en la fila siete.', 'Hemos tocado el mar. Quien quiera gambas, que baje la ventanilla.'],
  monumento: ['Eso lleva ahí siglos. Hasta hoy.', 'Cuidado con los monumentos, que no son nuestros.', 'Foto de cerca sí, pero no tanto.'],
  ganso: ['Un ganso menos en la fila y uno más en el parabrisas. Se va, ofendido.', '¡Cuac! Ha pedido la hoja de reclamaciones.'],
  globo: ['Rebote en un globo. Le han llamado de todo, con educación.', 'Boing. Los del globo saludan. Creo que es un saludo.'],
  rayo: ['Calambrazo. Ahora el café sale caliente.', 'Un rayo. A la señora del cuatro le ha quedado una permanente estupenda.'],
  cruza: [''],
  valla: ['Nos hemos llevado la valla. Bueno, ya no hará falta.', 'Se ha acabado la pista antes que el avión.'],
  hierba: ['Eso es césped. La pista es lo gris.', 'Por el prado. Los topos, muy disgustados.'],
  picado: ['Aro falso. Cosas del loro.', 'Ese aro era rosa. Los pinta él.'],
};
const CRUZADO: Record<Cruza, string> = {
  panadero: 'Ese era el panadero. Las barras han llegado antes que él.', oveja: 'La oveja ha dado una voltereta de concurso. Está bien, y muy enfadada.', vespa: 'El de la vespa ha saltado como en las películas. Y ha dicho cosas.', camello: 'El camello le ha escupido. Es lo que hacen.', taxi: 'El taxi pregunta si le lleva a algún sitio.',
  capibara: 'La capibara ni se ha inmutado. Ha saltado por educación.', sumo: 'El luchador de sumo ha botado más que nosotros.', canguro: 'El canguro ha saltado. Lo raro sería lo contrario.',
};
const CRUZA: Record<Cruza, string> = {
  panadero: '¡El panadero cruza la pista!', oveja: '¡Una oveja en la pista!', vespa: '¡Una vespa en la pista!', camello: '¡Un camello en la pista!', taxi: '¡Un taxi en la pista!', capibara: '¡Una capibara en la pista!', sumo: '¡Un luchador de sumo en la pista!', canguro: '¡Un canguro en la pista!',
};
export const HAY_CRUZA: Record<Cruza, string> = { panadero: 'panadero', oveja: 'oveja', vespa: 'vespa', camello: 'camello', taxi: 'taxi', capibara: 'capibara', sumo: 'luchador de sumo', canguro: 'canguro' };
const LLEGA: Record<string, readonly string[]> = {
  calma: ['Ya se ve {d}. Buen tiempo y poca paciencia en la torre.', 'Llegamos {a}. La torre dice que cuando usted quiera, pero que quiera pronto.'],
  niebla: ['Llegamos {a}, o eso dicen: con esta niebla podría ser Albacete.', '{d} debería estar ahí debajo. Baje por los aros verdes.'],
  viento: ['Llegamos {a} con viento de lado. Apunte a la pista, no al vecino.', '{d}, con rachas. La torre ya ha cerrado los ojos.'],
  arena: ['Llegamos {a} con arena en el aire. Y en el bocadillo.', '{d}, con polvo del desierto. Luego hay que limpiar.'],
};
const TREN_FALTA = ['Las ruedas. ¡LAS RUEDAS! Saque el tren de aterrizaje.', 'Sin ruedas también se aterriza, pero una sola vez. ¡Sáquelas!'];
const TREN_FUERA = ['Ruedas fuera. Ha hecho ilusión y todo.', 'Ruedas puestas. Ya es media llegada.'];
const TOMA: Record<Nota, readonly string[]> = {
  mantequilla: ['¡De mantequilla! Hay quien no se ha despertado.', 'Aterrizaje de libro. Aplauden hasta los de la terminal.', '¿Ya hemos aterrizado? Ni me he enterado.'],
  buena: ['Buen aterrizaje. Un aplauso, que se lo ha ganado.', 'Abajo y enteros. No se puede pedir más.'],
  golpetazo: ['Hemos llegado. Al suelo, sobre todo.', 'Eso ha sido un aterrizaje, dos empastes y una hernia.', 'Menudo porrazo. Pero la pista sigue ahí.'],
  boing: ['¡Boing! Otra vez arriba. Venga, que ya casi.', 'Hemos rebotado. No es un trampolín, comandante.'],
  panza: ['De panza y sin ruedas. Las chispas eran bonitas.', 'Aterrizaje de panza. La pintura, para otro día.'],
};
const AIRE = ['Se nos acaba la pista. Motor y al aire: otra vez.', 'Esta no vale. Damos la vuelta y repetimos.'];
const AIRE_YA = 'A la tercera aterrizo yo, que tengo la cena puesta.';
const BEBE = { bien: ['¡Ha sido niña! La van a llamar Pista.', '¡Ha nacido! Tres kilos y tarjeta de embarque.'], mal: ['Ha nacido del susto. Está sano y muy despierto.', 'Con ese golpe ha salido solo. Los dos, estupendos.'] };
const BROMA: Record<Broma, readonly string[]> = {
  gansos: ['{q} suelta unos gansos.', '{q} ha abierto la jaula de los gansos.'],
  nube: ['{q} le pone una nube negra.', 'Nubarrón de parte de {q}.'],
  viento: ['{q} sopla fuerte.', '{q} ha abierto la ventana. ¡Qué corriente!'],
  loro: ['{q} le ha dado galletas al loro.', '{q} ha sobornado al loro.'],
};

/** De cada baraja, la que toca: no se repite ninguna hasta que han salido todas. */
export class Frases {
  private va = new Map<readonly string[], number>();
  constructor(private semilla = Math.floor(Math.random() * 97)) {}
  private de(l: readonly string[]): string {
    const n = this.va.get(l) ?? this.semilla;
    this.va.set(l, n + 1);
    return l[n % l.length];
  }

  /** Lo que se dice de cada cosa que pasa; vacío, nada. */
  dice(x: Nueva, viaje: readonly string[], piloto: string): string {
    const pon = (f: string, clave?: string) => {
      const c = clave ? CIUDADES[clave] : undefined;
      const r = f.replace('{n}', piloto).replace('{d}', c?.nombre ?? '').replace('{a}', c?.a ?? '');
      return r;
    };
    switch (x.que) {
      case 'sale':
        return pon(this.de(x.k ? SALE_OTRA : piloto ? SALE : SALE.slice(1)), viaje[x.k + 1]);
      case 'despega':
        return this.de(DESPEGA);
      case 'suceso':
        return this.de({ empieza: EMPIEZA, bien: BIEN, mal: MAL }[x.como][x.cual] ?? ['']);
      case 'pirueta':
        return this.de(PIRUETA);
      case 'golpe':
        if (x.con === 'cruza') return CRUZADO[x.cual as Cruza];
        return x.cual === 'boing' ? '' : this.de(GOLPE[x.con]);
      case 'llegada':
        return pon(this.de(LLEGA[x.tiempo] ?? LLEGA.calma), viaje[x.k]);
      case 'dato':
        return this.de(CIUDADES[viaje[x.k]].datos);
      case 'tren':
        return this.de(x.como === 'falta' ? TREN_FALTA : TREN_FUERA);
      case 'cruza':
        return CRUZA[x.cual];
      case 'toma':
        return this.de(TOMA[x.nota]);
      case 'bebe':
        return this.de(x.bien ? BEBE.bien : BEBE.mal);
      case 'aire':
        return x.intento > 1 ? AIRE_YA : this.de(AIRE);
      case 'para':
        return `${CIUDADES[viaje[x.k]].nombre}. ${x.bajan === 1 ? 'Baja uno' : `Bajan ${NUM[x.bajan]}`}, ${!x.contentos ? 'todos mareados' : x.contentos === x.bajan ? 'todos contentos' : `${NUM[x.contentos]} con buena cara`}.${x.suben ? ` Suben ${NUM[x.suben]}, que no saben nada.` : ''}`;
      default:
        return '';
    }
  }
  broma(x: Broma, quien: string): string {
    return this.de(BROMA[x]).replace('{q}', quien);
  }
}

/** Lo que se lee abajo mientras dura cada suceso. */
export const HAZ: Partial<Record<Suceso, string>> = {
  jubilados: '¡A Benidorm! Sigue los aros morados', tuna: 'Baila: a un lado y a otro', nino: 'Montaña rusa: arriba y abajo', cabra: '¡Todo va al revés!', loro: 'Los aros rosas son mentira', merienda: 'Recto y sin meneos', motor: '¡Dale al botón!', gansos: '¡Gansos! Esquívalos', globos: 'Globos: pasa entre ellos', tormenta: 'Esquiva las nubes negras', niebla: 'Niebla: de aro en aro', viento: 'Viento de lado: compensa',
};
export const TITULO: Partial<Record<Suceso, string>> = { jubilados: '¡Secuestro!', tuna: '¡Secuestro!', cabra: '¡Una cabra a bordo!', loro: '¡El loro manda!', nino: '¡El niño de la fila tres!', merienda: 'Hora de la sopa', motor: '¡Se cala un motor!', parto: '¡Viene un bebé!' };
export const DICE_NOTA: Record<Nota, string> = { mantequilla: '¡De mantequilla!', buena: 'Buen aterrizaje', golpetazo: '¡Menudo golpetazo!', boing: '¡Boing!', panza: '¡De panza!' };
export const ROTULO: Partial<Record<Contra, string>> = { tejado: '¡El tejado!', monte: '¡El monte!', agua: '¡Al agua!', monumento: '¡El monumento!', ganso: '¡Ganso en el cristal!', globo: '¡Rebote en el globo!', rayo: '¡Calambrazo!', valla: '¡La valla!', hierba: '¡Por la hierba!', picado: '¡Has picado!' };

/** Lo que se ve por la ventanilla cuando todo está en calma. */
export type Estampa = 'avioneta' | 'ovni' | 'ballena';
export const ESTAMPA: Record<Estampa, readonly string[]> = {
  avioneta: ['Miren, una avioneta con publicidad. Hasta aquí arriba.', 'Esa avioneta lleva una pancarta. Léanla, que habrá pagado lo suyo.'],
  ovni: ['Eso de ahí es un ovni. No le miren, que se crece.', 'Un platillo volante. Van con retraso, como nosotros.'],
  ballena: ['¡Una ballena! Saluda mejor que muchos vecinos.', 'Ballena a la vista. Pónganse a este lado… no todos a la vez, por favor.'],
};
export const PANCARTAS = ['VENDO OPEL CORSA', 'MARI CARMEN, VUELVE', 'HOY, COCIDO', 'SE ALQUILA BAJO CON PATIO', '¿TIENES SUEGRA? YO TAMBIÉN', 'SE BUSCA GATO', 'FELICIDADES, ABUELA', 'CHURROS A 200 METROS'];

const RECARGA: Record<Broma, number> = { gansos: 13, nube: 13, viento: 11, loro: 20 };
/** Segundos hasta que quien mira puede gastar otra broma: más, cuantos más miran. */
export const recarga = (x: Broma, miran: number): number => Math.round(RECARGA[x] * (1 + (Math.max(1, miran) - 1) * 0.55));

/** Resumen del vuelo, para el final del turno. */
export function parte(v: { tomas: readonly Nota[]; piruetas: number; resueltos: number; arosHechos: number; arosTotal: number }): string {
  const mejor = v.tomas.filter((n) => n === 'mantequilla').length;
  const l = [`Aros: ${v.arosHechos} de ${v.arosTotal}.`];
  if (mejor) l.push(mejor === 1 ? 'Un aterrizaje de mantequilla.' : `${mejor} aterrizajes de mantequilla.`);
  if (v.tomas.includes('panza')) l.push('Uno, de panza.');
  if (v.piruetas) l.push(v.piruetas === 1 ? 'Una pirueta.' : `${v.piruetas} piruetas.`);
  return l.join(' ');
}
