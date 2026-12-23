import type { CategoryId, WordLevel } from './index';

/** Palabras separadas por espacios, con su ortografía correcta. */
export const WORDS: Readonly<Record<CategoryId, Readonly<Record<WordLevel, string>>>> = {
  animales: {
    facil: 'gato perro vaca pato oso león tigre mono lobo rana pollo cabra oveja burro ratón conejo caballo gallina pez toro cerdo loro',
    media: 'jirafa elefante cebra delfín ballena tiburón tortuga serpiente lagarto águila búho pingüino canguro koala panda ciervo zorro ardilla erizo abeja araña hormiga mariposa cangrejo pulpo foca camello gorila iguana halcón',
    dificil: 'rinoceronte hipopótamo cocodrilo murciélago ornitorrinco escorpión luciérnaga libélula flamenco pelícano mapache guepardo chimpancé salamandra cigüeña comadreja',
  },
  comida: {
    facil: 'pan arroz queso leche huevo sopa pera uva mango limón melón fresa papa maíz pasta pizza carne miel café sal ajo cebolla',
    media: 'tomate lechuga zanahoria plátano naranja manzana galleta helado ensalada pescado yogur tortilla empanada chocolate mantequilla sandía cereza aguacate pepino brócoli lentejas garbanzo camarón tostada ceviche arepa paella almendra canela',
    dificil: 'berenjena alcachofa espárrago mermelada croqueta churrasco hamburguesa albóndiga mayonesa guacamole espinaca frambuesa arándano maracuyá jengibre calabacín',
  },
  deportes: {
    facil: 'fútbol tenis golf boxeo surf judo polo remo vela pesa meta gol red pelota equipo',
    media: 'béisbol natación ciclismo karate esgrima atletismo voleibol patinaje gimnasia maratón rugby hockey esquí buceo ajedrez árbitro estadio medalla portero raqueta casco torneo trofeo campeón entrenador',
    dificil: 'baloncesto balonmano equitación taekwondo waterpolo halterofilia triatlón paracaidismo piragüismo automovilismo montañismo bádminton escalada jabalina decatlón pentatlón cronómetro lanzamiento',
  },
  paises: {
    facil: 'Perú Cuba Chile China Italia Francia España México Brasil Japón India Rusia Egipto Panamá Grecia Canadá',
    media: 'Argentina Colombia Uruguay Paraguay Bolivia Ecuador Honduras Guatemala Nicaragua Portugal Alemania Bélgica Holanda Suecia Noruega Finlandia Polonia Turquía Marruecos Kenia Vietnam Corea Irlanda Suiza Austria Hungría Nigeria Jamaica Israel',
    dificil: 'Venezuela Dinamarca Islandia Tailandia Filipinas Indonesia Singapur Australia Madagascar Mozambique Eslovenia Eslovaquia Azerbaiyán Bangladés Camboya Zimbabue Etiopía Camerún',
  },
  ciudades: {
    facil: 'Roma París Lima Madrid Londres Tokio Quito Bogotá Miami Cali Moscú Berlín Sevilla Atenas',
    media: 'Barcelona Valencia Lisboa Viena Praga Dublín Caracas Santiago Montevideo Medellín Guayaquil Monterrey Cancún Chicago Boston Houston Toronto Montreal Sídney Pekín Seúl Milán Venecia Nápoles Múnich Bruselas Ginebra Varsovia Granada Bilbao',
    dificil: 'Ámsterdam Estocolmo Copenhague Budapest Estambul Marrakech Reikiavik Guadalajara Cartagena Cochabamba Washington Filadelfia Edimburgo Melbourne Shanghái Bangkok Jerusalén Helsinki',
  },
  tecnologia: {
    facil: 'red web chip robot móvil correo clave ratón cable disco radio cámara datos juego foto icono',
    media: 'teclado pantalla internet memoria servidor archivo código programa batería antena satélite impresora monitor tableta altavoz enlace carpeta usuario nube sensor consola píxel botón ventana navegador buscador aplicación conexión',
    dificil: 'algoritmo procesador ordenador computadora videojuego contraseña cortafuegos microchip electrónica inalámbrico criptografía simulador compilador videollamada holograma transistor',
  },
  profesiones: {
    facil: 'médico chef piloto actor juez pintor cantante músico poeta sastre bombero policía maestro',
    media: 'abogado enfermera dentista cocinero panadero carpintero ingeniero arquitecto profesor periodista fotógrafo escritor bailarina mecánico jardinero cartero granjero pescador científico contador peluquero camarero zapatero escultor plomero cirujano psicólogo',
    dificil: 'electricista veterinario farmacéutico bibliotecario astronauta arqueólogo diseñador programador traductor economista cardiólogo florista relojero diplomático meteorólogo apicultor',
  },
  naturaleza: {
    facil: 'sol luna mar río árbol flor hoja nube playa lago roca arena viento lluvia nieve fuego tierra monte cielo selva',
    media: 'montaña bosque desierto volcán cascada océano estrella tormenta relámpago arcoíris isla valle pradera glaciar cueva semilla raíz girasol margarita orquídea planeta trueno niebla laguna acantilado colina arrecife palmera cactus musgo',
    dificil: 'terremoto huracán atmósfera ecosistema biodiversidad fotosíntesis estalactita avalancha manantial archipiélago península hojarasca crepúsculo constelación eucalipto pantano',
  },
  entretenimiento: {
    facil: 'cine baile circo teatro música canto juego magia disco cómic radio novela risa fiesta drama dado',
    media: 'guitarra película concierto comedia festival payaso carnaval karaoke orquesta escenario aventura actriz director estreno banda piano violín batería tambor trompeta telón boleto premio parque pianista bolera ópera merengue bachata salsa',
    dificil: 'saxofón acordeón espectáculo ilusionista marioneta trapecista documental videojuego rompecabezas crucigrama malabarista coreografía sinfonía ventrílocuo telenovela discoteca',
  },
  cultura: {
    facil: 'arte mito museo libro reina rey poema templo mapa siglo idioma letra ópera verso faraón',
    media: 'pirámide historia leyenda filosofía escultura pintura castillo imperio república biblioteca geografía alfabeto química física biología moneda bandera himno batalla tradición catedral dinastía refrán cerámica mosaico fábula planeta teorema retrato',
    dificil: 'renacimiento arqueología democracia mitología astronomía jeroglífico enciclopedia civilización manuscrito monarquía gramática literatura matemáticas pergamino acueducto constitución',
  },
  variadas: {
    facil: 'casa mesa silla cama puerta reloj llave zapato lápiz bolsa taza barco avión tren bici regalo amigo sueño niño plaza',
    media: 'ventana cuaderno espejo paraguas camisa sombrero mochila linterna maleta escalera almohada jabón cuchara tenedor tijeras botella semáforo puente mercado escuela hospital familia sonrisa secreto camino viaje abrazo tesoro cumpleaños montaña',
    dificil: 'destornillador lavadora refrigerador rascacielos aeropuerto bicicleta helicóptero calendario travesura murmullo laberinto escondite equipaje brújula telescopio zapatilla ascensor pasaporte',
  },
};
