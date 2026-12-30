/**
 * Última llamada: los puestos del aeropuerto y todo lo que se puede tocar en cada uno.
 *
 * Cada mando es un botón (o una fila de botones) del panel de quien lleva el puesto. Su aviso le sale
 * a otra persona, que lo tiene que decir en voz alta. `orden` lo pide tal cual; `pistas` cuentan solo
 * el problema, y hay que deducir de quién es. `mal` es lo que pasa si nadie lo arregla a tiempo.
 * `{v}` es la opción que hay que elegir y `{c}`, la ciudad del vuelo.
 */
export type Puesto = 'factura' | 'control' | 'maletas' | 'embarque' | 'pista' | 'torre';
export const PUESTOS: readonly Puesto[] = ['factura', 'control', 'maletas', 'embarque', 'pista', 'torre'];
export const PUESTO: Record<Puesto, { nombre: string; de: string }> = {
  factura: { nombre: 'Facturación', de: 'de facturación' },
  control: { nombre: 'Seguridad', de: 'de seguridad' },
  maletas: { nombre: 'Maletas', de: 'de las maletas' },
  embarque: { nombre: 'Embarque', de: 'de embarque' },
  pista: { nombre: 'Pista', de: 'de la pista' },
  torre: { nombre: 'Torre', de: 'de la torre' },
};

/** Un toque, una opción de varias, muchos golpes seguidos o apretar sin soltar. */
export type Tipo = 'toca' | 'elige' | 'machaca' | 'manten';

export interface Mando {
  id: string;
  puesto: Puesto;
  tipo: Tipo;
  /** Lo que pone en el botón. */
  nombre: string;
  /** Dibujo (ver `dibujos.ts`). */
  dib: string;
  ops?: readonly string[];
  /** Golpes que hay que dar (`machaca`). */
  golpes?: number;
  orden: string;
  pistas: readonly string[];
  mal: readonly string[];
  /** Grito que sale en la tele cuando acaba mal. */
  grito: string;
  /** Es un paso de los vuelos: siempre está en el panel de su puesto. */
  vuelo?: true;
  bicho?: true;
  /** La opción se dice en mitad de la frase: va en minúscula. */
  seguido?: true;
}

export const MANDOS: readonly Mando[] = [
  // ---------- Los pasos de cada vuelo ----------
  {
    id: 'mostrador', puesto: 'factura', tipo: 'elige', nombre: 'Abrir mostrador', dib: 'mostrador', ops: ['1', '2', '3', '4'], vuelo: true,
    orden: '¡El mostrador {v} para {c}!', pistas: ['Los de {c} preguntan por el mostrador {v}'], grito: '¡Oiga!',
    mal: ['Los de {c} han facturado en la cafetería. Con el ticket del café', 'Los de {c} se han puesto en la cola de los churros', 'Un señor de {c} ha abierto él mismo el mostrador. Y lo hace bien'],
  },
  {
    id: 'fila', puesto: 'control', tipo: 'elige', nombre: 'Abrir fila', dib: 'cola', ops: ['Con prisa', 'Con niños', 'Con jamón', 'Perdidos'], vuelo: true,
    orden: 'Los de {c}, por la fila «{v}»', pistas: ['Abrid la fila «{v}», que vienen los de {c}'], grito: '¡Pi, pi!',
    mal: ['Los de {c} han pasado el control con la sombrilla abierta', 'Los de {c} siguen descalzos. Ya han hecho amistad', 'En la fila de {c} han empezado a cantar'],
  },
  {
    id: 'cinta', puesto: 'maletas', tipo: 'elige', nombre: 'Mandar a la cinta', dib: 'cinta', ops: ['A', 'B', 'C', 'D'], vuelo: true,
    orden: 'Las maletas de {c}, a la cinta {v}', pistas: ['En la cinta {v} esperan las maletas de {c}'], grito: '¡Mi maleta!',
    mal: ['Las maletas de {c} han salido por la ventanilla del aparcamiento', 'Las maletas de {c} están de vacaciones en otro sitio', 'Las maletas de {c} dan vueltas. Nadie sabe dónde'],
  },
  {
    id: 'puerta', puesto: 'embarque', tipo: 'elige', nombre: 'Abrir puerta', dib: 'puerta', ops: ['1', '2', '3', '4', '5'], vuelo: true,
    orden: '¡Puerta {v} al vuelo de {c}!', pistas: ['Los de {c} aporrean la puerta {v}'], grito: '¡Abran!',
    mal: ['Los de {c} han embarcado por la puerta de la cocina', 'Los de {c} se han colado en el vuelo de al lado', 'La puerta de {c} no se abría. Han entrado por la ventanilla'],
  },
  {
    id: 'plaza', puesto: 'pista', tipo: 'elige', nombre: 'Plaza de aparcar', dib: 'aparcar', ops: ['Burro', 'Cabra', 'Gallo', 'Oveja'], vuelo: true,
    orden: 'El avión de {c}, a la plaza «{v}»', pistas: ['El piloto de {c} busca la plaza «{v}»'], grito: '¡Crac!',
    mal: ['El avión de {c} ha aparcado en doble fila', 'El avión de {c} ocupa tres plazas. Y la de la furgoneta', 'Al avión de {c} se lo lleva la grúa'],
  },
  {
    id: 'pistalibre', puesto: 'torre', tipo: 'elige', nombre: 'Dar pista', dib: 'pista', ops: ['Norte', 'Sur', 'Este', 'Oeste'], vuelo: true,
    orden: '¡Pista {v} para el de {c}!', pistas: ['El piloto de {c} pide la pista {v}'], grito: '¡Uy!',
    mal: ['El de {c} ha despegado a ojo', 'El de {c} se ha ido por la carretera comarcal', 'El de {c} ha salido saludando y sin permiso'],
  },

  // ---------- Facturación ----------
  {
    id: 'sentarse', puesto: 'factura', tipo: 'manten', nombre: 'Sentarse en la maleta', dib: 'maleta',
    orden: '¡Que alguien se siente en esa maleta!', pistas: ['Hay una maleta que no cierra ni a tiros', 'A una maleta le asoman tres mangas y un bañador'], grito: '¡Pum!',
    mal: ['La maleta ha reventado. Hay calcetines hasta en el techo', 'Ha volado una faja. La reclaman dos personas'],
  },
  {
    id: 'asiento', puesto: 'factura', tipo: 'elige', nombre: 'Dar asiento', dib: 'asiento', ops: ['Ventana', 'Pasillo', 'En medio', 'En el ala'], seguido: true,
    orden: 'Un señor quiere asiento: {v}', pistas: ['Hay un señor que solo viaja si le toca: {v}'], grito: '¡Protesto!',
    mal: ['El señor del asiento viaja de pie. Y lo va contando', 'Le ha tocado en el maletero. Dice que hay más sitio'],
  },
  {
    id: 'sellar', puesto: 'factura', tipo: 'machaca', nombre: 'Sellar tarjetas', dib: 'sello', golpes: 10,
    orden: '¡Sellad las tarjetas de embarque!', pistas: ['La cola llega al aparcamiento y falta el sello', 'Hay ochenta tarjetas esperando un sello'], grito: '¡Hala!',
    mal: ['Con las prisas, han facturado a un abuelo como equipaje de mano', 'Han sellado una loncha de queso. Vale para Logroño'],
  },
  {
    id: 'botijo', puesto: 'factura', tipo: 'toca', nombre: 'Pesar el botijo', dib: 'botijo',
    orden: '¡Pesad ese botijo!', pistas: ['Un señor quiere facturar un botijo lleno'], grito: '¡Glu, glu!',
    mal: ['El botijo ha viajado en primera. Con menú', 'El botijo ha regado toda la cola. Lo agradecen, hace calor'],
  },
  {
    id: 'exceso', puesto: 'factura', tipo: 'toca', nombre: 'Cobrar el exceso', dib: 'bascula',
    orden: '¡Cobrad el exceso de equipaje!', pistas: ['Una maleta pesa más que su dueño', 'La báscula se ha puesto a sudar'], grito: '¡Ay, mi espalda!',
    mal: ['La maleta de noventa kilos iba llena de piedras del río. De recuerdo', 'Para no pagar, se ha puesto encima toda la ropa. Va rodando'],
  },
  {
    id: 'nino', puesto: 'factura', tipo: 'toca', nombre: 'Bajar al niño', dib: 'nino',
    orden: '¡Bajad a ese niño de la báscula!', pistas: ['Un niño se ha subido a la báscula y dice que es una maleta'], grito: '¡Yupi!',
    mal: ['El niño ha salido facturado: dieciocho kilos, frágil', 'El niño ha montado una atracción. Cobra a dos euros'],
  },
  {
    id: 'idioma', puesto: 'factura', tipo: 'elige', nombre: 'Atender turistas', dib: 'bocas', ops: ['En inglés', 'En francés', 'Por señas', 'A gritos'], seguido: true,
    orden: 'Unos turistas preguntan. Contestad {v}', pistas: ['Esos turistas solo lo entienden {v}'], grito: '¿Mande?',
    mal: ['Los turistas no han entendido nada. Se han comprado una sandía', 'Los turistas preguntaban por el baño. Van camino de Soria'],
  },
  {
    id: 'sonrisa', puesto: 'factura', tipo: 'manten', nombre: 'Poner buena cara', dib: 'sonrisa',
    orden: '¡Aguantad la sonrisa en el mostrador!', pistas: ['Una señora trae una reclamación de cuarenta folios', 'Un señor empieza todas las frases con «pues en mis tiempos»'], grito: '¡Grrr!',
    mal: ['La reclamación ya va por el segundo tomo', 'Le han puesto mala cara. Ha pedido hablar con el dueño del cielo'],
  },
  {
    id: 'carne', puesto: 'factura', tipo: 'toca', nombre: 'Encontrar el carné', dib: 'dni',
    orden: '¡Encontradle el carné a ese señor!', pistas: ['Un señor no encuentra su carné. Lo lleva en la boca'], grito: '¡Pfff!',
    mal: ['Buscando el carné ha sacado media merienda y un destornillador', 'Se ha identificado con el carné del videoclub. Ha colado'],
  },

  // ---------- Seguridad ----------
  {
    id: 'jamon', puesto: 'control', tipo: 'toca', nombre: 'Requisar el jamón', dib: 'jamon',
    orden: '¡Requisad ese jamón!', pistas: ['Una abuela pasa un jamón diciendo que es un violín', 'En el escáner hay algo con pezuña'], grito: '¡Mi jamón!',
    mal: ['El jamón ha pasado. La abuela no: se ha quedado sin plaza', 'El jamón va en ventanilla y con el cinturón puesto'],
  },
  {
    id: 'mago', puesto: 'control', tipo: 'manten', nombre: 'Cachear al mago', dib: 'mago',
    orden: '¡Cachead al mago!', pistas: ['A un pasajero le salen pañuelos de la manga y no acaban nunca'], grito: '¡Tachán!',
    mal: ['Del mago han salido veinte metros de pañuelo y el reloj del vigilante', 'El mago ha hecho desaparecer el arco. Aplausos'],
  },
  {
    id: 'bolsillos', puesto: 'control', tipo: 'machaca', nombre: 'Vaciar bolsillos', dib: 'llaves', golpes: 10,
    orden: '¡Vaciadle los bolsillos!', pistas: ['El arco pita y pita con el mismo señor', 'Un señor suena como un cajón de cubiertos'], grito: '¡Clin, clin!',
    mal: ['Llevaba un sacacorchos, tres llaves y un grifo. Abierto', 'Sigue pitando. Ya le siguen el ritmo con palmas'],
  },
  {
    id: 'zapatos', puesto: 'control', tipo: 'toca', nombre: 'Devolver los zapatos', dib: 'zapatos',
    orden: '¡Devolved los zapatos!', pistas: ['Hay veinte personas descalzas mirándose los pies'], grito: '¡Qué frío!',
    mal: ['Cada uno se ha ido con los zapatos de otro. Hay quien ha salido ganando', 'Un señor embarca con una bota y un tacón. Le sienta bien'],
  },
  {
    id: 'bandeja', puesto: 'control', tipo: 'elige', nombre: 'Sacar bandeja', dib: 'bandeja', ops: ['Cintos', 'Quesos', 'Relojes', 'Dientes'], seguido: true,
    orden: '¡Falta la bandeja de {v}!', pistas: ['Preguntan por la bandeja de {v}'], grito: '¡Es mío!',
    mal: ['Se han mezclado las bandejas. Hay una dentadura que sonríe sola', 'Medio aeropuerto camina sujetándose los pantalones'],
  },
  {
    id: 'alarma', puesto: 'control', tipo: 'toca', nombre: 'Apagar la alarma', dib: 'alarma',
    orden: '¡Apagad esa alarma!', pistas: ['Pita todo y la gente se ha puesto a bailar'], grito: '¡Uooo!',
    mal: ['La alarma sigue sonando. Ya hay conga', 'La alarma ha gustado mucho. Piden otra'],
  },
  {
    id: 'gaita', puesto: 'control', tipo: 'toca', nombre: 'Callar al gaitero', dib: 'gaita',
    orden: '¡Que pare el gaitero!', pistas: ['Alguien ensaya con la gaita dentro del arco'], grito: '¡Ñiiii!',
    mal: ['El gaitero va por la tercera muñeira. Tiene público', 'Han pasado la gaita por el escáner. También por dentro suena'],
  },
  {
    id: 'escaner', puesto: 'control', tipo: 'manten', nombre: 'Mirar el escáner', dib: 'tortilla',
    orden: '¡Mirad bien ese escáner!', pistas: ['En la pantalla se ve algo redondo y sospechoso. Huele a huevo'], grito: '¡Tortilla!',
    mal: ['Era una tortilla. Con cebolla. Se ha armado', 'Era una tortilla. Era: el vigilante lleva migas'],
  },
  {
    id: 'colonia', puesto: 'control', tipo: 'machaca', nombre: 'Vaciar la colonia', dib: 'colonia', golpes: 8,
    orden: '¡Vaciad ese frasco de colonia!', pistas: ['Una señora lleva dos litros de colonia de limón'], grito: '¡Achís!',
    mal: ['Se ha roto la colonia. El aeropuerto huele a domingo', 'Se han echado la colonia entre todos. Van como a una boda'],
  },

  // ---------- Maletas ----------
  {
    id: 'perdida', puesto: 'maletas', tipo: 'machaca', nombre: 'Buscar la maleta', dib: 'lupa', golpes: 10,
    orden: '¡Buscad la maleta roja con un lazo!', pistas: ['Una señora describe su maleta: «es como una maleta»', 'Se ha perdido una maleta con un lazo rojo'], grito: '¡Mi lazo!',
    mal: ['La maleta del lazo está en Albacete. Su dueña, en Cuenca', 'Han encontrado diecinueve maletas con lazo. Ninguna es'],
  },
  {
    id: 'gato', puesto: 'maletas', tipo: 'toca', nombre: 'Sacar al gato', dib: 'gato', bicho: true,
    orden: '¡Sacad al gato de la cinta!', pistas: ['Algo peludo da vueltas con las maletas', 'La cinta de las maletas maúlla'], grito: '¡Miau!',
    mal: ['El gato se ha ido con una familia. Dicen que es suyo de siempre', 'El gato lleva seis vueltas. Se ha hecho con la cinta'],
  },
  {
    id: 'jarron', puesto: 'maletas', tipo: 'manten', nombre: 'Abrazar el jarrón', dib: 'jarron',
    orden: '¡Sujetad ese jarrón!', pistas: ['Viene por la cinta la herencia de la tía abuela. Pone «frágil»'], grito: '¡Crash!',
    mal: ['El jarrón ha llegado. En varias maletas', 'Del jarrón queda el asa. La tía abuela pregunta'],
  },
  {
    id: 'etiqueta', puesto: 'maletas', tipo: 'elige', nombre: 'Poner etiqueta', dib: 'etiqueta', ops: ['Frágil', 'Pesada', 'Se mueve', 'Huele'],
    orden: 'Ponedle a esa maleta la etiqueta «{v}»', pistas: ['Una maleta pide a gritos la etiqueta «{v}»'], grito: '¡Anda!',
    mal: ['Etiqueta cambiada: han tratado un queso como si fuera cristal', 'Le han puesto la etiqueta a un señor. Va camino de la bodega'],
  },
  {
    id: 'negras', puesto: 'maletas', tipo: 'toca', nombre: 'Separar a los dos', dib: 'dosmaletas',
    orden: '¡Separad a los de la maleta negra!', pistas: ['Dos señores tiran de la misma maleta negra'], grito: '¡Raaas!',
    mal: ['Cada uno se ha llevado media maleta. Y un calcetín', 'La maleta no era de ninguno. Era de un tercero, que llora'],
  },
  {
    id: 'atasco', puesto: 'maletas', tipo: 'machaca', nombre: 'Desatascar la cinta', dib: 'cinta', golpes: 12,
    orden: '¡Desatascad la cinta!', pistas: ['La cinta se ha tragado una sombrilla y tose'], grito: '¡Cof, cof!',
    mal: ['La cinta devuelve la ropa planchada. Algo es algo', 'La cinta ha escupido una maleta hasta la cafetería. Dos cortados menos'],
  },
  {
    id: 'queso', puesto: 'maletas', tipo: 'toca', nombre: 'Airear el queso', dib: 'queso',
    orden: '¡Airead la maleta del queso!', pistas: ['De una maleta sale un olor que tumba', 'Las demás maletas se apartan de una'], grito: '¡Puaj!',
    mal: ['Han evacuado la sala. El queso, bien', 'El queso ha pasado el control él solo'],
  },
  {
    id: 'siesta', puesto: 'maletas', tipo: 'toca', nombre: 'Despertar al bulto', dib: 'zzz',
    orden: '¡Despertad al que duerme en la cinta!', pistas: ['Una de las maletas de la cinta ronca'], grito: '¡Zzz!',
    mal: ['El de la siesta ha salido facturado a Logroño', 'Lleva tres vueltas dormido. Dice que es el mejor viaje de su vida'],
  },
  {
    id: 'gallinas', puesto: 'maletas', tipo: 'machaca', nombre: 'Coger las gallinas', dib: 'gallina', golpes: 9, bicho: true,
    orden: '¡Coged esas gallinas!', pistas: ['Se ha abierto una caja que pone «No abrir. Gallinas»'], grito: '¡Coco, coc!',
    mal: ['Las gallinas se han instalado en la cinta. Una ha puesto un huevo', 'Hay una gallina en la torre de control. Da mejor las órdenes'],
  },

  // ---------- Embarque ----------
  {
    id: 'famoso', puesto: 'embarque', tipo: 'manten', nombre: 'Aguantar la puerta', dib: 'gafas',
    orden: '¡Aguantad la puerta, que viene uno corriendo!', pistas: ['Un señor con gafas de sol grita «usted no sabe quién soy yo»'], grito: '¡Espéreme!',
    mal: ['El famoso ha perdido el avión. Resulta que no era famoso', 'El de las gafas de sol se ha quedado en tierra. Firma autógrafos'],
  },
  {
    id: 'ultima', puesto: 'embarque', tipo: 'toca', nombre: 'Dar la última llamada', dib: 'megafono',
    orden: '¡Dad la última llamada!', pistas: ['Falta una pareja: está en la tienda probándose sombreros'], grito: '¡Ya vamos!',
    mal: ['La pareja ha llegado con tres sombreros y sin avión', 'Faltaban dos y ahora faltan cinco: han ido a buscarlos'],
  },
  {
    id: 'contar', puesto: 'embarque', tipo: 'machaca', nombre: 'Contar pasajeros', dib: 'contar', golpes: 10,
    orden: '¡Contad a los pasajeros!', pistas: ['Han subido ochenta y hay setenta y nueve asientos'], grito: '¡Sobra uno!',
    mal: ['Sobra uno. Dice que es el copiloto', 'Los han contado tres veces. Salen tres números'],
  },
  {
    id: 'banco', puesto: 'embarque', tipo: 'toca', nombre: 'Despertar al del banco', dib: 'zzz',
    orden: '¡Despertad al del banco!', pistas: ['Un señor ronca en un banco con el billete en la frente'], grito: '¡Zzz!',
    mal: ['El del banco se ha despertado. Su avión era ayer', 'Le han echado una manta. Ya es del mobiliario'],
  },
  {
    id: 'megafonia', puesto: 'embarque', tipo: 'elige', nombre: 'Megafonía', dib: 'megafono', ops: ['Más alto', 'Más bajo', 'Despacio', 'Cantando'], seguido: true,
    orden: 'Que lo digan por megafonía… {v}', pistas: ['La gente pide que se lo digan por megafonía… {v}'], grito: '¡Grrrchss!',
    mal: ['Por megafonía se ha oído «grrrchss». Han embarcado igual', 'Se han dejado el micrófono abierto. Ya sabemos lo de la cuñada'],
  },
  {
    id: 'balon', puesto: 'embarque', tipo: 'toca', nombre: 'Requisar el balón', dib: 'balon',
    orden: '¡Requisad ese balón!', pistas: ['Hay un partido en la sala de embarque: van dos a dos'], grito: '¡Gooool!',
    mal: ['Gol. En la cafetería', 'Penalti. El piloto se ha pedido portero'],
  },
  {
    id: 'novios', puesto: 'embarque', tipo: 'manten', nombre: 'Separar a los novios', dib: 'corazon',
    orden: '¡Separad a esos dos novios!', pistas: ['Una pareja lleva media hora despidiéndose'], grito: '¡Muac!',
    mal: ['Los novios no se sueltan. Han embarcado los dos, y uno no viajaba', 'Se han prometido. Hay que hacer sitio para la boda'],
  },
  {
    id: 'primero', puesto: 'embarque', tipo: 'elige', nombre: 'Dejar subir a', dib: 'escalera', ops: ['Abuelos', 'Niños', 'Los del fondo', 'La tuna'], seguido: true,
    orden: 'Primero suben: {v}', pistas: ['Dejad paso, que primero van: {v}'], grito: '¡Sin empujar!',
    mal: ['Han subido todos a la vez. Por la misma puerta. Siguen ahí', 'Se ha colado uno. Lo saben hasta en Badajoz'],
  },
  {
    id: 'sentar', puesto: 'embarque', tipo: 'machaca', nombre: 'Sentar a la cola', dib: 'cola', golpes: 10,
    orden: '¡Que se siente la cola!', pistas: ['Hay cincuenta personas de pie en fila y aún falta una hora'], grito: '¡Yo iba antes!',
    mal: ['La cola sigue de pie. Por si acaso', 'La cola ya sale por la puerta. Nadie sabe para qué es'],
  },

  // ---------- Pista ----------
  {
    id: 'cabra', puesto: 'pista', tipo: 'toca', nombre: 'Soltar al perro pastor', dib: 'cabra', bicho: true,
    orden: '¡Soltad al perro, que hay una cabra!', pistas: ['Hay una cabra en la pista y no se aparta', 'Un rebaño cruza la pista sin mirar'], grito: '¡Beeee!',
    mal: ['La cabra se ha comido las luces de la pista', 'La cabra ha embarcado. En ventanilla'],
  },
  {
    id: 'rueda', puesto: 'pista', tipo: 'machaca', nombre: 'Inflar la rueda', dib: 'rueda', golpes: 10,
    orden: '¡Inflad esa rueda!', pistas: ['Un avión cojea', 'A un avión le hace «fsss» una rueda'], grito: '¡Fsssss!',
    mal: ['Ha despegado con la rueda floja. Iba dando saltitos', 'Le han puesto la rueda de una carretilla. Va monísimo'],
  },
  {
    id: 'ropa', puesto: 'pista', tipo: 'toca', nombre: 'Recoger la ropa', dib: 'ropa',
    orden: '¡Recoged la ropa tendida!', pistas: ['Alguien ha tendido la colada entre dos aviones', 'Hay unos calzoncillos volando por la pista'], grito: '¡Mis sábanas!',
    mal: ['Un avión lleva una sábana en la cola. Queda elegante', 'El piloto ha aterrizado con una camiseta de tirantes en el morro'],
  },
  {
    id: 'gasolina', puesto: 'pista', tipo: 'manten', nombre: 'Llenar el depósito', dib: 'gasolina',
    orden: '¡Llenad el depósito!', pistas: ['Un piloto confiesa que va en reserva desde Burgos'], grito: '¡Prrr… prrr…!',
    mal: ['Se ha quedado a medias. Bajarán en punto muerto', 'Le han echado gaseosa. Vuela con burbujas'],
  },
  {
    id: 'empujar', puesto: 'pista', tipo: 'machaca', nombre: 'Empujar el avión', dib: 'avion', golpes: 12,
    orden: '¡Empujad el avión!', pistas: ['Un avión no arranca ni cuesta abajo'], grito: '¡Hop, hop!',
    mal: ['El avión no arranca. Han llamado a un primo con pinzas', 'Lo han empujado los pasajeros. Ahora no lo alcanzan'],
  },
  {
    id: 'escalerilla', puesto: 'pista', tipo: 'elige', nombre: 'Arrimar escalera', dib: 'escalera', ops: ['Alta', 'Baja', 'De mano', 'De caracol'], seguido: true,
    orden: '¡Arrimad la escalera {v}!', pistas: ['A ese avión solo le va bien la escalera {v}'], grito: '¡Socorro!',
    mal: ['Escalera equivocada: hay uno colgando del ala. Dice que bien', 'Han bajado por la cola, como en el tobogán'],
  },
  {
    id: 'freno', puesto: 'pista', tipo: 'toca', nombre: 'Quitar el freno', dib: 'freno',
    orden: '¡Quitad el freno de mano!', pistas: ['Un avión acelera a fondo y no se mueve del sitio'], grito: '¡Ñiiiic!',
    mal: ['Ha despegado con el freno puesto. Huele a tostada', 'Se ha movido el aeropuerto, el avión no'],
  },
  {
    id: 'pipas', puesto: 'pista', tipo: 'machaca', nombre: 'Barrer las pipas', dib: 'escoba', golpes: 8,
    orden: '¡Barred las cáscaras de pipas!', pistas: ['La pista cruje: está llena de cáscaras'], grito: '¡Crec, crec!',
    mal: ['Los aviones patinan en las pipas. Uno ha hecho un trompo', 'Han aterrizado mil gorriones. Tenían permiso'],
  },
  {
    id: 'sombrilla', puesto: 'pista', tipo: 'toca', nombre: 'Quitar la sombrilla', dib: 'sombrilla',
    orden: '¡Quitad esa sombrilla!', pistas: ['Una familia ha acampado en la pista. Preguntan por el agua'], grito: '¡La tortilla!',
    mal: ['Los de la sombrilla ya han sacado la tortilla. No se mueven', 'La sombrilla ha despegado antes que nadie'],
  },

  // ---------- Torre ----------
  {
    id: 'controlador', puesto: 'torre', tipo: 'toca', nombre: 'Despertar al controlador', dib: 'zzz',
    orden: '¡Despertad al controlador!', pistas: ['En la torre se oyen ronquidos', 'En la torre hay un cartel: «Vuelvo en cinco minutos»'], grito: '¡Zzz!',
    mal: ['El controlador sigue dormido. Sueña que somos puntuales', 'El controlador se ha despertado y ha dado los buenos días. Eran las seis'],
  },
  {
    id: 'radar', puesto: 'torre', tipo: 'machaca', nombre: 'Dar cuerda al radar', dib: 'radar', golpes: 9,
    orden: '¡Dadle cuerda al radar!', pistas: ['El radar gira cada vez más despacio'], grito: '¡Tic… tac…!',
    mal: ['El radar se ha parado. Ahora miramos por la ventana', 'En el radar solo sale la telenovela'],
  },
  {
    id: 'globo', puesto: 'torre', tipo: 'manten', nombre: 'Tocar la bocina', dib: 'globo',
    orden: '¡Tocad la bocina, que hay un globo!', pistas: ['Unos recién casados en globo no se apartan'], grito: '¡Mooooc!',
    mal: ['El globo no se aparta. Han lanzado el ramo y lo ha cogido un piloto', 'El globo se ha posado en la torre. Piden dos cafés'],
  },
  {
    id: 'cafe', puesto: 'torre', tipo: 'elige', nombre: 'Servir café', dib: 'cafe', ops: ['Solo', 'Cortado', 'Con leche', 'Con hielo'], seguido: true,
    orden: 'En la torre quieren un café: {v}', pistas: ['Sin su café, la torre no contesta. Lo toma: {v}'], grito: '¡Bostezo!',
    mal: ['Sin café, la torre contesta en morse', 'Le han dado un descafeinado. Ha notado la traición'],
  },
  {
    id: 'saludar', puesto: 'torre', tipo: 'toca', nombre: 'Saludar al piloto', dib: 'mano',
    orden: '¡Saludad al piloto!', pistas: ['Un piloto saluda y nadie le contesta'], grito: '¡Hmpf!',
    mal: ['El piloto se ha ofendido. Ha puesto el intermitente y se ha ido', 'El piloto sigue saludando. Lleva el avión con las rodillas'],
  },
  {
    id: 'persiana', puesto: 'torre', tipo: 'toca', nombre: 'Bajar la persiana', dib: 'sol',
    orden: '¡Bajad la persiana de la torre!', pistas: ['Al controlador le da el sol en los ojos'], grito: '¡Mis ojos!',
    mal: ['Con el sol de cara, han dado paso a una cigüeña', 'Han guiado a un avión con mucho cariño. Era una nube'],
  },
  {
    id: 'palomas', puesto: 'torre', tipo: 'machaca', nombre: 'Espantar palomas', dib: 'paloma', golpes: 9, bicho: true,
    orden: '¡Espantad las palomas!', pistas: ['Hay reunión de palomas en la antena'], grito: '¡Currucú!',
    mal: ['Las palomas han pedido pista. Y se la hemos dado', 'Una paloma ha tomado el mando. De momento, va mejor'],
  },
  {
    id: 'radio', puesto: 'torre', tipo: 'elige', nombre: 'Poner la radio', dib: 'radio', ops: ['Coplas', 'Fútbol', 'Noticias', 'Jotas'], seguido: true,
    orden: 'Un piloto pide que le pongan {v}', pistas: ['Un piloto solo aterriza si oye {v}'], grito: '¡Olé!',
    mal: ['Le han puesto otra emisora. Aterriza llorando', 'El piloto se ha puesto a cantar. Para todos los pasajeros'],
  },
  {
    id: 'ciguena', puesto: 'torre', tipo: 'toca', nombre: 'Desviar la cigüeña', dib: 'ciguena', bicho: true,
    orden: '¡Desviad esa cigüeña!', pistas: ['Se acerca un vuelo con pico y sin matrícula'], grito: '¡Clac, clac!',
    mal: ['La cigüeña ha hecho el nido en la antena. Vienen mellizos', 'La cigüeña ha aterrizado por la pista Norte. Impecable'],
  },
];

const POR_ID = new Map(MANDOS.map((m) => [m.id, m]));
export function mando(id: string): Mando {
  const m = POR_ID.get(id);
  if (!m) throw new Error(`Mando desconocido: ${id}`);
  return m;
}
/** El mando de los vuelos en cada puesto. */
export const DE_VUELO = Object.fromEntries(MANDOS.filter((m) => m.vuelo).map((m) => [m.puesto, m.id])) as Record<Puesto, string>;

export const CIUDADES: readonly string[] = [
  'Cuenca', 'Soria', 'Teruel', 'Albacete', 'Badajoz', 'Benidorm', 'Móstoles', 'Lepe', 'Logroño', 'Tembleque', 'Cebolla', 'Pancrudo',
  'Guarromán', 'Huesca', 'Cabra', 'Morón', 'Zamora', 'Melilla', 'Calatayud', 'Getafe', 'Jaén', 'Alcorcón', 'Lugo', 'Mondoñedo',
];
