/**
 * Palabras de El Impostor, escritas por nosotros: cosas de todos los días que conocen abuelos y
 * nietos, sin marcas, sin personas reales y sin nada que pueda molestar. 12 categorías de 25.
 */
export interface Category {
  name: string;
  words: string[];
}

export const CATEGORIES: Category[] = [
  { name: 'Comida', words: ['Tortilla', 'Paella', 'Croqueta', 'Gazpacho', 'Cocido', 'Lentejas', 'Churros', 'Bocadillo', 'Pizza', 'Sopa', 'Albóndigas', 'Empanada', 'Macarrones', 'Filete', 'Huevo frito', 'Ensalada', 'Flan', 'Arroz con leche', 'Natillas', 'Magdalena', 'Torrija', 'Queso', 'Jamón', 'Pan', 'Chocolate'] },
  { name: 'Animales', words: ['Perro', 'Gato', 'Caballo', 'Vaca', 'Oveja', 'Gallina', 'Cerdo', 'Burro', 'Conejo', 'Pato', 'León', 'Elefante', 'Jirafa', 'Mono', 'Tigre', 'Oso', 'Lobo', 'Zorro', 'Delfín', 'Tiburón', 'Ballena', 'Pulpo', 'Tortuga', 'Rana', 'Águila'] },
  { name: 'En casa', words: ['Sofá', 'Cama', 'Mesa', 'Silla', 'Armario', 'Lámpara', 'Espejo', 'Alfombra', 'Cortina', 'Nevera', 'Lavadora', 'Horno', 'Sartén', 'Cazuela', 'Escoba', 'Fregona', 'Plancha', 'Almohada', 'Manta', 'Reloj', 'Televisión', 'Teléfono', 'Bañera', 'Grifo', 'Llave'] },
  { name: 'Oficios', words: ['Médico', 'Enfermera', 'Maestro', 'Bombero', 'Policía', 'Cocinero', 'Panadero', 'Carpintero', 'Fontanero', 'Electricista', 'Peluquero', 'Cartero', 'Agricultor', 'Pescador', 'Pintor', 'Albañil', 'Mecánico', 'Dentista', 'Veterinario', 'Piloto', 'Taxista', 'Camarero', 'Farmacéutico', 'Jardinero', 'Costurera'] },
  { name: 'Deportes', words: ['Fútbol', 'Baloncesto', 'Tenis', 'Natación', 'Ciclismo', 'Atletismo', 'Balonmano', 'Voleibol', 'Golf', 'Esquí', 'Boxeo', 'Judo', 'Gimnasia', 'Remo', 'Vela', 'Surf', 'Patinaje', 'Petanca', 'Pádel', 'Ajedrez', 'Billar', 'Bolos', 'Escalada', 'Maratón', 'Hípica'] },
  { name: 'Lugares', words: ['Playa', 'Montaña', 'Río', 'Bosque', 'Desierto', 'Isla', 'Pueblo', 'Ciudad', 'Hospital', 'Colegio', 'Mercado', 'Iglesia', 'Estación', 'Aeropuerto', 'Puerto', 'Biblioteca', 'Museo', 'Cine', 'Teatro', 'Parque', 'Zoo', 'Piscina', 'Castillo', 'Farmacia', 'Panadería'] },
  { name: 'Ropa', words: ['Camisa', 'Pantalón', 'Falda', 'Vestido', 'Chaqueta', 'Abrigo', 'Jersey', 'Bufanda', 'Guantes', 'Gorro', 'Sombrero', 'Zapatos', 'Zapatillas', 'Botas', 'Sandalias', 'Calcetines', 'Pijama', 'Bañador', 'Corbata', 'Cinturón', 'Delantal', 'Chándal', 'Chaleco', 'Paraguas', 'Gafas'] },
  { name: 'Música', words: ['Guitarra', 'Piano', 'Violín', 'Tambor', 'Flauta', 'Trompeta', 'Acordeón', 'Pandereta', 'Castañuelas', 'Gaita', 'Arpa', 'Saxofón', 'Armónica', 'Bandurria', 'Zambomba', 'Platillos', 'Xilófono', 'Micrófono', 'Orquesta', 'Coro', 'Villancico', 'Pasodoble', 'Jota', 'Sevillanas', 'Nana'] },
  { name: 'Transporte', words: ['Coche', 'Autobús', 'Tren', 'Avión', 'Barco', 'Bicicleta', 'Moto', 'Camión', 'Tractor', 'Metro', 'Tranvía', 'Taxi', 'Helicóptero', 'Globo', 'Velero', 'Canoa', 'Patinete', 'Ambulancia', 'Furgoneta', 'Caravana', 'Teleférico', 'Submarino', 'Cohete', 'Carro', 'Grúa'] },
  { name: 'Fiestas', words: ['Navidad', 'Nochevieja', 'Reyes', 'Carnaval', 'Semana Santa', 'Cumpleaños', 'Boda', 'Bautizo', 'Feria', 'Verbena', 'Romería', 'Procesión', 'Fuegos artificiales', 'Belén', 'Turrón', 'Uvas', 'Roscón', 'Disfraz', 'Tarta', 'Velas', 'Regalo', 'Globos', 'Piñata', 'Cabalgata', 'Vendimia'] },
  { name: 'Frutas y verduras', words: ['Manzana', 'Pera', 'Plátano', 'Naranja', 'Limón', 'Fresa', 'Cereza', 'Uva', 'Melón', 'Sandía', 'Melocotón', 'Piña', 'Kiwi', 'Higo', 'Tomate', 'Lechuga', 'Zanahoria', 'Patata', 'Cebolla', 'Ajo', 'Pimiento', 'Calabacín', 'Berenjena', 'Pepino', 'Alcachofa'] },
  { name: 'Juegos y juguetes', words: ['Muñeca', 'Pelota', 'Peonza', 'Cometa', 'Comba', 'Canicas', 'Yoyó', 'Rompecabezas', 'Columpio', 'Tobogán', 'Escondite', 'Rayuela', 'Parchís', 'Dominó', 'Oca', 'Baraja', 'Dados', 'Tren eléctrico', 'Triciclo', 'Caballito', 'Marioneta', 'Pompas', 'Plastilina', 'Cuerda', 'Sonajero'] },
];
