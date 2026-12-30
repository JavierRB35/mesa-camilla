/** Lo que dice Puri, la sobrecargo, por megafonía. Sin DOM ni voz: se prueba en `tests/avion.test.ts`. */
import { CIUDADES, type Cruza } from './ciudades';
import type { Broma, Contra, Nota, Nueva, Suceso } from './viaje';

const NUM = ['ninguno', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];

const SALE = [
  'Les habla Puri, su sobrecargo. Abróchense los cinturones, que hoy pilota {n}.',
  'Bienvenidos a bordo. Las salidas están delante, detrás y donde ustedes puedan.',
  'Señores pasajeros, salimos hacia {d}. Quien se haya dejado el gas encendido, que lo diga ahora.', 'Les habla Puri. El menú de hoy es bocadillo. El de mortadela ya está pedido.', 'Salimos hacia {d}. Pilota {n}, que se ha leído casi todo el manual.', 'Bienvenidos. Si ven que rezo, es costumbre, no se alarmen.', 'Hoy nos lleva {n}. He preguntado si tiene carné y se ha hecho un silencio.', 'Destino, {d}. Guarden la mesita, el asiento y las opiniones.',
];
/** Con las flechas no hay nombre que decir. */
const SALE_SOLO = SALE.filter((f) => !f.includes('{n}'));
const SALE_OTRA = ['Próxima parada, {d}. Los que siguen, que no se levanten: se quita el sitio.', 'Repostados y desayunados. Nos vamos {a}.', 'Otra vez para arriba. Destino, {d}.', 'Salimos hacia {d}. Los que se querían bajar, haberlo dicho antes.', 'Nos vamos {a}. He repartido caramelos y estampitas.', 'Segunda parte del viaje: {d}. La primera ha tenido sus cosas.', 'Rumbo a {d}. Falta un señor, pero dejó dicho que tirásemos.', 'Y ahora, {d}. Quien haya cambiado de idea, tarde.'];
const DESPEGA = ['¡Arriba! Las ruedas se quedan donde están, que las hemos contado.', 'Ya volamos. Pueden abrir los ojos.', 'Hemos despegado. Yo tampoco me lo explico.', 'Arriba. Y la suegra de la fila cuatro, sin parar de rezar.', 'En el aire. La física está de nuestra parte, por ahora.', 'Estamos volando. Ya pueden soltar el brazo del de al lado.', 'Arriba. El señor del dos pregunta si se puede bajar aquí.', 'Despegue correcto. He perdido un pendiente y la dignidad.', 'Volamos. Desde aquí su casa se ve pequeña y su hipoteca, igual.', 'Arriba todos. El carrito se ha ido solo hasta el fondo.', 'Ya no hay marcha atrás. Literalmente: he buscado la palanca.', 'Hemos subido. Lo de bajar ya lo iremos viendo.'];
const EMPIEZA: Record<Suceso, readonly string[]> = {
  calma: ['Vuelo tranquilo. Disfruten de las vistas, que en tierra se pagan.', 'Todo en calma. Aprovechen para ir al baño, de uno en uno.', 'Qué bien se está cuando se está bien. Ahora paso con los cacahuetes.', 'No pasa nada. A mí esto me pone más nerviosa.', 'Momento de calma. El de la fila seis ha empezado a contar su operación.', 'Todo tranquilo. Quien quiera hacer ganchillo, ahora.'],
  gansos: ['Gansos a la vista. Tienen preferencia, y peor carácter que usted.', 'Vienen gansos de frente. Van a su pueblo, como todos.', 'Bandada de gansos. El de delante no pone el intermitente.', 'Gansos. Van en grupo, con guía y con gorra.', 'Cuidado, gansos. Muerden, silban y no pagan billete.'],
  globos: ['Concentración de globos. No los pinche, que hay gente dentro.', 'Globos por todas partes. Páselos con cariño.', 'Globos. En uno están celebrando una boda, no nos inviten.', 'Vienen globos. No tienen frenos ni volante. Nosotros, casi igual.', 'Atasco de globos. El de rayas se ha colado.'],
  tormenta: ['Tormenta. Esquive las nubes negras: dan calambre.', 'Viene tormenta. El que haya tendido, ya lo siento.', 'Nubes negras. A la señora del cinco le duele la rodilla: va en serio.', 'Tormenta. Hoy la ducha está incluida en el billete.', 'Rayos y truenos. Desenchufen la nevera, por si acaso.'],
  niebla: ['No se ve nada. Siga los aros, y si oye campanas, suba.', 'Niebla cerrada. Vaya de aro en aro, como en el circo.', 'Niebla. He sacado la mano y no me la he encontrado.', 'Vamos a ciegas. Los aros brillan; el piloto, ya veremos.', 'Con esta niebla no se ve ni el precio del café. Busque los aros.'],
  viento: ['Viento fuerte de lado. Sujeten el peluquín.', 'Ráfagas. La señora del ocho pregunta si esto es normal. Le he dicho que sí.', 'Sopla de lado. Se ha volado un bisoñé, está en la fila nueve.', 'Mucho viento. Vamos de lado, como los cangrejos, pero cobrando.', 'Viento. A la de la ventanilla se le ha hecho la permanente sola.'],
  jubilados: ['¡Secuestro! Cuatro jubilados han tomado la cabina. Exigen ir a Benidorm. Siga los aros morados.', '¡Nos secuestran! Son cuatro jubilados con sombrilla. O Benidorm, o no hay siesta. Por los aros morados.', '¡Secuestro! Cuatro jubilados con nevera de playa. Quieren primera línea. Aros morados.', 'Los del Imserso se han amotinado. Benidorm o nada. Por los aros morados.'],
  tuna: ['¡Secuestro! La tuna ha tomado el avión. No se van hasta que lo baile: ládeese a un lado y a otro.', 'Se nos ha colado la tuna. Solo paran si el avión baila: izquierda, derecha, izquierda.', '¡La tuna! Llevan veinte años en la carrera y ahora en mi avión. Báileles: a un lado y a otro.', 'Secuestro musical. Si no se mueve el avión, sacan la bandurria. ¡A un lado y a otro!'],
  nino: ['El niño de la fila tres quiere montaña rusa. O sube y baja, o sigue llorando.', 'El niño exige emociones fuertes. Arriba y abajo, arriba y abajo.', 'El niño de la tres se aburre. Eso es peor que una tormenta. Suba y baje.', 'Dice el niño que esto no es volar ni es nada. Suba y baje, que lo vea.'],
  cabra: ['Una cabra se ha comido los mandos. Ahora todo va al revés.', 'Hay una cabra en la cabina. Lo ha cambiado todo de sitio: gire al contrario.', 'La cabra se ha sentado en los mandos. Donde ponía izquierda, ahora es derecha.', '¿Quién ha dejado entrar a la cabra? Va todo del revés. Gire al contrario.'],
  loro: ['Un loro se ha hecho con el GPS. Los aros rosas son mentira.', 'El loro da las indicaciones. No le haga caso: los aros rosas son suyos.', 'El loro ha puesto aros rosas. Son mentira, como lo de que habla inglés.', 'El loro dice que él conoce un atajo. No lo conoce. Los rosas, ni tocarlos.'],
  merienda: ['Voy a servir la sopa. Ni un meneo, que quema.', 'Paso con el café, muy caliente. Manténgalo recto o hay denuncia.', 'Sirvo lentejas. Por favor, recto, que hay camisas blancas.', 'Voy por el pasillo con doce chocolates. Ni respire: recto.'],
  motor: ['Un motor tose. Dele al botón muchas veces, hasta que arranque.', 'Se ha calado el motor. Botón, botón, botón, como con el coche de mi padre.', 'Un motor ha dicho basta. Insista con el botón, que se hace el remolón.', 'Eso que no suena es un motor. ¡Al botón, muchas veces!'],
  parto: ['Una señora se ha puesto de parto. Aterrice como una pluma, por lo que más quiera.', 'Viene un bebé en la fila seis. Cuando baje, con mucha suavidad.', 'La señora del seis dice que ya. Pues con suavidad al bajar, que somos uno más.', 'Va a nacer un niño a bordo. ¿Hay un médico? Hay un fontanero. Baje con mimo.'],
};
const BIEN: Partial<Record<Suceso, readonly string[]>> = {
  jubilados: ['Los jubilados se tiran en sombrilla sobre Benidorm. Dejan propina: veinte céntimos.', 'Benidorm. Saltan los cuatro y ya están pidiendo mesa.', 'Allá van los jubilados. Han dejado la fiambrera, vacía.', 'Aterrizan en la arena y ya han cogido sitio para mañana.'],
  tuna: ['La tuna, emocionada, salta en capa. Se han dejado una pandereta.', '¡Ole! Se marchan cantando. Que no vuelvan.', 'La tuna se va. El silencio, qué gran canción.', 'Bailado y despedido. Han pasado el platillo antes de saltar.'],
  nino: ['El niño aplaude. La madre, verde.', 'El niño se ha dormido. Que nadie respire.', 'El niño dice que otra vez. Los demás, que ni hablar.', 'El niño, encantado. Sus padres han cambiado de fila.'],
  cabra: ['La cabra se ha hartado y se ha ido a primera clase. Los mandos ya van bien.', 'Hemos cambiado la cabra por un bocadillo. Todo vuelve a su sitio.', 'La cabra se ha dormido encima de las maletas. Mandos, otra vez normales.', 'Fuera la cabra. Se ha comido el manual, pero solo la parte difícil.'],
  loro: ['El loro dimite. Dice que con usted no se puede.', 'No ha picado. El loro está hablando con su abogado.', 'El loro se rinde. Ha pedido asilo en la cocina.', 'Muy bien. El loro está ofendido y no repite nada.'],
  merienda: ['Ni una gota fuera. Usted, de camarero, un figura.', 'Sopa servida y ni una mancha. Que conste en acta.', 'Todo servido. Han repetido hasta los que no querían.', 'Ni una gota. Mi madre, en casa y sin moverse, derrama más.'],
  motor: ['¡Arrancó! Era de darle cariño.', 'Ya va. No pregunten qué pieza ha salido volando.', 'Ya ronronea. Los motores, como los gatos: a su ritmo.', '¡En marcha! El pasaje aplaude y suelta el rosario.'],
};
const MAL: Partial<Record<Suceso, readonly string[]>> = {
  jubilados: ['Se ha pasado Benidorm. Ahora los jubilados cantan. Todos.', 'Benidorm era ahí. Los jubilados se quedan, y han sacado el dominó.', 'Adiós, Benidorm. Los jubilados piden el libro de reclamaciones y una manta.', 'Nos lo hemos saltado. Los jubilados están contando la mili.'],
  tuna: ['La tuna empieza otra vez «Clavelitos». Culpa suya.', 'Si no baila, cantan. Y están cantando.', 'No ha bailado. Van por la tercera estrofa y son doce.', 'La tuna se queda. Alguien ha pedido otra. Lo estamos buscando.'],
  nino: ['El niño llora. Y ha contagiado a tres señores.', 'Nada de montaña rusa. El niño da patadas al asiento. A todos.', 'El niño ha cogido el micrófono. Que Dios nos ampare.', 'El niño dice que con su abuelo se vuela mejor.'],
  loro: ['Ha picado. El loro se está riendo, y con razón.', 'Aro falso. El loro ya lo está contando por la radio.', 'Por el rosa no. El loro ha hecho la ola él solo.', 'Picó. El loro acaba de cobrar una apuesta.'],
  merienda: ['La sopa, por el pasillo. Y por el señor de la fila dos.', 'Se ha derramado el café. Encima del comandante.', 'Sopa en el techo. Es la primera vez que la veo ahí.', 'Todo por los aires. El señor del siete lleva un fideo en la ceja.'],
  motor: ['Ya lo arranco yo, de una patada. Listo.', 'Le he dado yo con el zapato y ha ido a la primera.', 'Lo ha arreglado la señora del ocho con una horquilla.', 'Ya está. Era la llave de contacto. No digo más.'],
};
const PIRUETA = ['¡Una pirueta! Los de la derecha ahora están a la izquierda.', 'Qué bonito. La dentadura del señor del cinco ha dado la vuelta también.', '¡Olé! Y ahora, a recoger las maletas del techo.', 'Todo del revés. Como mi vida, pero con vistas.', 'Vuelta completa. El café ha subido y ha bajado a su taza. Más o menos.', '¡Voltereta! El señor calvo pide que le devuelvan el peluquín.', 'Otra como esa y cobro doble. Bravo.', 'Medio avión aplaude. El otro medio tiene la bolsa ocupada.'];
const GOLPE: Record<Contra, readonly string[]> = {
  tejado: ['Nos llevamos una antena. Ese barrio, hoy, sin fútbol.', 'Eso era un tendedero. Llevamos tres sábanas y unos calzoncillos.', 'Por el tejado no, que lo acaban de arreglar.', 'Perdone, señora, siga comiendo. Ya nos íbamos.', 'Hemos tocado una chimenea. Ahora echa humo hacia dentro.'],
  monte: ['Hemos podado un pino. De nada.', 'Montaña. Suelen estar en el suelo, sí.', 'Hemos peinado el monte. Y a una cabra, a raya.', 'El monte no se aparta. Lleva ahí más tiempo.'],
  agua: ['Agua. Hay un besugo en la fila siete.', 'Hemos tocado el mar. Quien quiera gambas, que baje la ventanilla.', 'Demasiado bajo: nos ha adelantado una barca de pedales.', 'Chapuzón. Y sin guardar las dos horas de digestión.'],
  monumento: ['Eso lleva ahí siglos. Hasta hoy.', 'Cuidado con los monumentos, que no son nuestros.', 'Foto de cerca sí, pero no tanto.', 'Si se cae algo, estaba así cuando llegamos.', 'Ahora es más antiguo todavía.'],
  ganso: ['Un ganso menos en la fila y uno más en el parabrisas. Se va, ofendido.', '¡Cuac! Ha pedido la hoja de reclamaciones.', 'Ganso al cristal. Nos ha mirado muy mal.', 'Ese ganso tenía preferencia. Y ahora, un chichón.'],
  globo: ['Rebote en un globo. Le han llamado de todo, con educación.', 'Boing. Los del globo saludan. Creo que es un saludo.', 'Hemos dado a un globo. Rebotan de maravilla.', 'Perdón a los del globo. Estaban brindando.'],
  rayo: ['Calambrazo. Ahora el café sale caliente.', 'Un rayo. A la señora del cuatro le ha quedado una permanente estupenda.', '¡Zas! Se me han cargado el móvil y las muelas.', 'Un rayo. Por lo menos ahora se ve bien el pasillo.', 'Chispazo. El marcapasos del nueve va a ritmo de pasodoble.'],
  cruza: [''],
  valla: ['Nos hemos llevado la valla. Bueno, ya no hará falta.', 'Se ha acabado la pista antes que el avión.', 'Había valla. Había.'],
  hierba: ['Eso es césped. La pista es lo gris.', 'Por el prado. Los topos, muy disgustados.', 'Vamos segando. Eso luego lo cobramos.', 'Se ha salido. Hay margaritas en el motor.'],
  picado: ['Aro falso. Cosas del loro.', 'Ese aro era rosa. Los pinta él.'],
};
const CRUZADO: Record<Cruza, readonly string[]> = {
  panadero: ['Ese era el panadero. Las barras han llegado antes que él.', 'El panadero pregunta quién le paga las magdalenas.'],
  oveja: ['La oveja ha dado una voltereta de concurso. Está bien, y muy enfadada.', 'La oveja ha caído de pie. Lleva lana, eso amortigua.'],
  vespa: ['El de la vespa ha saltado como en las películas. Y ha dicho cosas.', 'La vespa sigue entera. El de la vespa, agitando los brazos.'],
  camello: ['El camello le ha escupido. Es lo que hacen.', 'El camello ha saltado, con las dos jorobas y muy digno.'],
  taxi: ['El taxi pregunta si le lleva a algún sitio.', 'El taxi ha dado un bote. Y ha seguido corriendo el taxímetro.'],
  capibara: ['La capibara ni se ha inmutado. Ha saltado por educación.', 'La capibara ha vuelto a tumbarse. No hay quien la altere.'],
  sumo: ['El luchador de sumo ha botado más que nosotros.', 'El luchador nos ha hecho una reverencia. Después de botar.'],
  canguro: ['El canguro ha saltado. Lo raro sería lo contrario.', 'Canguro, dos; avión, cero.'],
};
const CRUZA: Record<Cruza, readonly string[]> = {
  panadero: ['¡El panadero cruza la pista!', '¡Cuidado, el panadero y sus barras!'],
  oveja: ['¡Una oveja en la pista!', '¡La oveja, que cruza sin mirar!'],
  vespa: ['¡Una vespa en la pista!', '¡Que pasa una vespa, y encima pita!'],
  camello: ['¡Un camello en la pista!', '¡Camello por la pista, sin prisa ninguna!'],
  taxi: ['¡Un taxi en la pista!', '¡Ese taxi no lleva la luz puesta!'],
  capibara: ['¡Una capibara en la pista!', '¡Una capibara de paseo por la pista!'],
  sumo: ['¡Un luchador de sumo en la pista!', '¡Un señor muy grande en la pista!'],
  canguro: ['¡Un canguro en la pista!', '¡Canguro! ¡Y viene a saltos!'],
};
export const HAY_CRUZA: Record<Cruza, string> = { panadero: 'panadero', oveja: 'oveja', vespa: 'vespa', camello: 'camello', taxi: 'taxi', capibara: 'capibara', sumo: 'luchador de sumo', canguro: 'canguro' };
const LLEGA: Record<string, readonly string[]> = {
  calma: ['Ya se ve {d}. Buen tiempo y poca paciencia en la torre.', 'Llegamos {a}. La torre dice que cuando usted quiera, pero que quiera pronto.', '{d} a la vista. Abróchense y peínense, que hay gente esperando.', 'Ahí está {d}. La pista es lo largo y gris. No falla.', 'Bajamos {a}. Los oídos se taponan, así no me oyen gritar.'],
  niebla: ['Llegamos {a}, o eso dicen: con esta niebla podría ser Albacete.', '{d} debería estar ahí debajo. Baje por los aros verdes.', 'Llegamos {a}. Me lo ha dicho el loro, porque ver, no se ve.', '{d}, creo. Los aros verdes saben más que yo.'],
  viento: ['Llegamos {a} con viento de lado. Apunte a la pista, no al vecino.', '{d}, con rachas. La torre ya ha cerrado los ojos.', '{d}, con viento. En la pista hay un señor persiguiendo su sombrero.', 'Llegamos {a} y sopla. Si ve la pista de lado, es que va bien.'],
  arena: ['Llegamos {a} con arena en el aire. Y en el bocadillo.', '{d}, con polvo del desierto. Luego hay que limpiar.', 'Bajamos {a} con arena. Es playa, pero sin mar.', '{d}. Hay tanta arena que he puesto la sombrilla.'],
};
const TREN_FALTA = ['Las ruedas. ¡LAS RUEDAS! Saque el tren de aterrizaje.', 'Sin ruedas también se aterriza, pero una sola vez. ¡Sáquelas!', 'Echo de menos algo redondo ahí abajo. ¡Las ruedas!', '¿Y las ruedas? No es una pregunta, es un grito. ¡Las ruedas!', 'Falta sacar las ruedas. Lo digo flojito, para no asustar. ¡LAS RUEDAS!'];
const TREN_FUERA = ['Ruedas fuera. Ha hecho ilusión y todo.', 'Ruedas puestas. Ya es media llegada.', 'Ruedas abajo. Las cuatro. O las que sean.', 'Ha salido el tren de aterrizaje. Llega antes que el de verdad.', 'Ruedas listas. Menos mal que alguien está atento.', 'Ese ruido eran las ruedas. O eso espero.', 'Ruedas fuera. Ya respiran en la fila uno.', 'Clonc. Ese clonc es bueno, tranquilos.'];
const TOMA: Record<Nota, readonly string[]> = {
  mantequilla: ['¡De mantequilla! Hay quien no se ha despertado.', 'Aterrizaje de libro. Aplauden hasta los de la terminal.', '¿Ya hemos aterrizado? Ni me he enterado.', 'Suave como una siesta. Bravo.', 'Ni un cacahuete se ha movido de su sitio.', 'La torre pregunta si hemos bajado. Sí, señores: así de fino.', 'Qué finura. El del siete sigue pidiendo pista en sueños.'],
  buena: ['Buen aterrizaje. Un aplauso, que se lo ha ganado.', 'Abajo y enteros. No se puede pedir más.', 'Bien bajado. Se ha oído un suspiro en la fila tres.', 'En tierra. Pueden soltar la mano del desconocido.', 'Correcto. Un botecito de nada, para que se note.', 'Ya estamos. La suegra ha dejado de rezar y vuelve a criticar.'],
  golpetazo: ['Hemos llegado. Al suelo, sobre todo.', 'Eso ha sido un aterrizaje, dos empastes y una hernia.', 'Menudo porrazo. Pero la pista sigue ahí.', 'En la torre han apuntado un terremoto pequeño.', 'Hemos llegado todos. Las maletas, un poco antes.', 'Cataplum. Ese golpe lo han notado hasta en mi pueblo.'],
  boing: ['¡Boing! Otra vez arriba. Venga, que ya casi.', 'Hemos rebotado. No es un trampolín, comandante.', 'Boing. A la segunda dicen que duele menos.', 'Rebote. El niño de la tres pide otro.'],
  panza: ['De panza y sin ruedas. Las chispas eran bonitas.', 'Aterrizaje de panza. La pintura, para otro día.', 'Sin ruedas. Se han quedado guardadas, nuevas, sin estrenar.', 'De barriga, como yo en la piscina.'],
};
const SUBEN = ['que no saben nada', 'muy confiados', 'y dos ya preguntan por la salida', 'con tortilla y todo', 'mirando mucho las alas'];
const ULTIMA = ['Fin del trayecto.', 'Uno ha besado el suelo.', 'Se han dejado tres paraguas y un yerno.', 'Preguntan si la vuelta puede ser en tren.', 'Gracias por volar con nosotros, y perdonen.'];
const AIRE = ['Se nos acaba la pista. Motor y al aire: otra vez.', 'Esta no vale. Damos la vuelta y repetimos.', 'Nos hemos pasado. Otra vueltecita, que las vistas son gratis.', 'Demasiado largo. ¡Arriba! Hacemos como que estaba previsto.'];
const AIRE_YA = 'A la tercera aterrizo yo, que tengo la cena puesta.';
const BEBE = { bien: ['¡Ha sido niña! La van a llamar Pista.', '¡Ha nacido! Tres kilos y tarjeta de embarque.', '¡Ya está aquí! Ha llorado menos que el piloto.', 'Niño y madre, estupendos. El padre, en el suelo.'], mal: ['Ha nacido del susto. Está sano y muy despierto.', 'Con ese golpe ha salido solo. Los dos, estupendos.', 'Ha nacido con el porrazo. Le llaman Boing.', 'Ya nació. Lo primero que ha dicho no se puede repetir.'] };
const BROMA: Record<Broma, readonly string[]> = {
  gansos: ['{q} suelta unos gansos.', '{q} ha abierto la jaula de los gansos.', 'Gansos de parte de {q}. Con cariño.', '{q} les ha dicho a los gansos que aquí hay pan.'],
  nube: ['{q} le pone una nube negra.', 'Nubarrón de parte de {q}.', '{q} ha pedido una nube. Bien negra.', 'Eso no es el tiempo: es {q}.'],
  viento: ['{q} sopla fuerte.', '{q} ha abierto la ventana. ¡Qué corriente!', '{q} ha enchufado el ventilador del pueblo.', 'Ese aire es cosa de {q}. Y de las alubias.'],
  loro: ['{q} le ha dado galletas al loro.', '{q} ha sobornado al loro.', '{q} y el loro se entienden. Mala señal.', 'El loro trabaja ahora para {q}.'],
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
        return pon(this.de(x.k ? SALE_OTRA : piloto ? SALE : SALE_SOLO), viaje[x.k + 1]);
      case 'despega':
        return this.de(DESPEGA);
      case 'suceso':
        return this.de({ empieza: EMPIEZA, bien: BIEN, mal: MAL }[x.como][x.cual] ?? ['']);
      case 'pirueta':
        return this.de(PIRUETA);
      case 'golpe':
        if (x.con === 'cruza') return this.de(CRUZADO[x.cual as Cruza]);
        return x.cual === 'boing' ? '' : this.de(GOLPE[x.con]);
      case 'llegada':
        return pon(this.de(LLEGA[x.tiempo] ?? LLEGA.calma), viaje[x.k]);
      case 'dato':
        return this.de(CIUDADES[viaje[x.k]].datos);
      case 'tren':
        return this.de(x.como === 'falta' ? TREN_FALTA : TREN_FUERA);
      case 'cruza':
        return this.de(CRUZA[x.cual]);
      case 'toma':
        return this.de(TOMA[x.nota]);
      case 'bebe':
        return this.de(x.bien ? BEBE.bien : BEBE.mal);
      case 'aire':
        return x.intento > 1 ? AIRE_YA : this.de(AIRE);
      case 'para':
        return `${CIUDADES[viaje[x.k]].nombre}. ${x.bajan === 1 ? 'Baja uno' : `Bajan ${NUM[x.bajan]}`}, ${!x.contentos ? 'todos mareados' : x.contentos === x.bajan ? 'todos contentos' : `${NUM[x.contentos]} con buena cara`}.${!x.suben ? ` ${this.de(ULTIMA)}` : x.suben === 1 ? ' Sube uno, que no sabe nada.' : ` Suben ${NUM[x.suben]}, ${this.de(SUBEN)}.`}`;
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
  avioneta: ['Miren, una avioneta con publicidad. Hasta aquí arriba.', 'Esa avioneta lleva una pancarta. Léanla, que habrá pagado lo suyo.', 'Publicidad por la ventanilla. Y luego dicen que volar es caro.', 'A su lado, los anuncios. Tarda menos que en la tele.'],
  ovni: ['Eso de ahí es un ovni. No le miren, que se crece.', 'Un platillo volante. Van con retraso, como nosotros.', 'Marcianos. Han mirado, han visto quién pilota y se han ido.', 'Un ovni. Pregunta si por aquí se va a Albacete.'],
  ballena: ['¡Una ballena! Saluda mejor que muchos vecinos.', 'Ballena a la vista. Pónganse a este lado… no todos a la vez, por favor.', 'Miren qué ballena. Y ella sin pagar exceso de equipaje.'],
};
export const PANCARTAS = ['VENDO OPEL CORSA', 'MARI CARMEN, VUELVE', 'HOY, COCIDO', 'SE ALQUILA BAJO CON PATIO', '¿TIENES SUEGRA? YO TAMBIÉN', 'SE BUSCA GATO', 'FELICIDADES, ABUELA', 'CHURROS A 200 METROS', 'PACO, COMPRA PAN', 'SE VENDE BURRO, CASI NUEVO', 'MAMÁ, YA HE COMIDO', 'PERDÍ AL MUS, PAGO ESTO', 'VIVA EL TINTO DE VERANO'];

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
