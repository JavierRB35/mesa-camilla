/** Las páginas del cuaderno: lo que se va encontrando. La clave es también la de su dibujo en `arte.ts`. */
export interface Pagina {
  t: string;
  x: string;
  /** Dibujo, si no se llama igual que la página. */
  dib?: string;
}
export const PAGINAS: Readonly<Record<string, Pagina>> = {
  carta: { t: 'La carta de Amparo', x: 'Las partidas de los domingos eran reuniones de la Orden del Brasero. Donde haya cerezas bordadas, ha pasado ella.' },
  mapa1: { t: 'Medio mapa', x: 'La mitad izquierda. Falta la otra. En el borde hay cinco signos con su letra.' },
  billete: { t: 'Billete de avión', x: 'A nombre de Amparo, de hace cincuenta años.' },
  ficha: { t: 'La ficha del siete', x: 'En el dominó no hay sietes. El séptimo punto no está pintado: es un agujero.' },
  grupo: { t: 'La foto de la ceremonia', x: 'Hecha por Lola el viernes, con el retrato bajado. Hay que mirar al cuco.' },
  estuche: { t: 'El estuche', x: 'Lleva el cilindro del expositor y un precinto con las cerezas de la Orden.' },
  foto1: { t: 'Amparo en el muelle', x: 'Estaba en el aparador del salón.' },
  foto2: { t: 'Amparo junto al avión', x: 'Del archivo de Puri.' },
  nota1: { t: 'Nota del aeropuerto', x: '«Les agradecería que no abriesen el estuche durante el viaje.» Sin firma.' },
  resguardo: { t: 'El resguardo de Puri', x: 'El precinto salió intacto, con una muesca a la izquierda. Trae cinco signos más.' },
  sinpicar: { t: 'El billete, sin picar', x: 'Puri lo ha comprobado: ese billete no se usó nunca.', dib: 'billete' },
  foto3: { t: 'Amparo en el Hotel Mirador', x: 'En la recepción, junto a la ventana.' },
  registro: { t: 'El registro del hotel', x: 'Siete noches, la cama sin deshacer y un equipaje de dos centímetros de grueso.' },
  ruta: { t: 'La hoja de ruta', x: 'Línea de los Faroles, parada de Las Tres Sombras. Preguntar por la cochera.' },
  nota2: { t: 'Nota del hotel', x: '«El autobús de las nueve es incómodo. Les ruego que desistan.» Sin firma.' },
  carton: { t: 'La abuela de cartón', x: 'La que dio la vuelta al mundo. Lleva sellos con seis signos por detrás.' },
  mensaje: { t: 'La cinta de Amparo', x: 'Se quedó en casa, al lado de la radio, para que nadie jugara solo.', dib: 'radio' },
  placa: { t: 'La placa de los sellos', x: 'De arriba abajo: E, V, A, L y L.' },
  mapa2: { t: 'La otra mitad del mapa', x: 'Encaja con la primera. La estrella no está en el desierto.' },
  sobre: { t: 'El sobre sellado', x: 'Guarda el resto del alfabeto. Solo se abre comparando su muestra con la orla del mantel. Lo lleva Vera.' },
  llave: { t: 'La llave del estuche', x: 'La única. Estaba dentro de la máquina de la estafeta.' },
  sabana: { t: 'La sábana', x: 'Bajera, de noventa y con goma. Etiqueta del taller de Teo Bobinas.' },
  expediente: { t: 'Los papeles de Teo', x: 'El expositor salió del taller el miércoles. El pasador se recogió aparte, el jueves.' },
  albaran: { t: 'El albarán del pasador', x: 'Pasador de latón número 8. Recogido en mano el jueves por el socio número 31.' },
  plano: { t: 'El plano al revés', x: 'Un pasador cambia el sentido: la tela sube a un rodillo escondido mientras abajo gira un cilindro.' },
  recogida: { t: 'La orden de recogida', x: 'El domingo, a la una, el expositor entero se va a una colección particular. Firma M. Galardón.' },
  camara: { t: 'La cámara de Lola', x: 'Escondida en el cuco desde el jueves. El jueves, a las 11:40, una manga color crema mete un pasador en el expositor.' },
  remiendo: { t: 'El remiendo', x: 'Una golondrina en la esquina de abajo del mantel, cosida por Remedios con tres puntadas torcidas.' },
  lupa: { t: 'El lazo que no era lazo', x: 'Es la golondrina, que asoma por el moño del retrato. Cuando se hizo la foto, el mantel ya estaba arriba.' },
  mapa: { t: 'El mapa entero', x: 'No es un desierto: es la mesa camilla vista por debajo.' },
  archivo: { t: 'El archivo de la Orden', x: 'Estaba bajo el brasero. Guarda los planos buenos y el registro.' },
  socios: { t: 'El registro de socios', x: 'El número 31 es don Modesto Galardón.' },
};
