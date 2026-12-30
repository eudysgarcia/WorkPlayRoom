import { normalizeWord } from '@sopa/engine/normalize';

export const CROSSWORD_THEMES = [
  { id: 'animales', label: 'Animales' },
  { id: 'comida', label: 'Comida' },
  { id: 'lugares', label: 'Lugares' },
  { id: 'ciencia', label: 'Ciencia' },
  { id: 'casa', label: 'Casa y oficina' },
  { id: 'cultura', label: 'Cultura' },
  { id: 'lengua', label: 'Vocabulario' },
] as const;
export type CrosswordThemeId = (typeof CROSSWORD_THEMES)[number]['id'];

export interface BankEntry {
  /** Ortografía correcta, para mostrarla resuelta. */
  readonly display: string;
  /** Letras del tablero. */
  readonly answer: string;
  readonly clue: string;
  readonly theme: CrosswordThemeId;
  /** 1: vocabulario común y pista directa. 2: exige más. */
  readonly level: 1 | 2;
}

/** Aumenta al cambiar palabras, pistas o la forma de colocarlas: los tableros ya no serían los mismos. */
export const BANK_VERSION = 2;

/**
 * Banco propio, escrito y revisado a mano para WorkPlayRoom. Una entrada por línea: `palabra: pista`.
 * El asterisco marca el nivel 2. El banco completo, en `full-bank.ts`, le suma `open-bank.ts`.
 */
const SOURCE: Readonly<Record<Exclude<CrosswordThemeId, 'lengua'>, string>> = {
  animales: `
gato: Ronronea y cae de pie
perro: El mejor amigo del hombre
león: Felino con melena
tigre: Felino de rayas negras
vaca: Da leche y dice mu
caballo: Se monta con silla y riendas
gallina: Pone los huevos del desayuno
pato: Nada en el estanque y dice cua
oso: Pasa el invierno durmiendo
ratón: Roedor al que persigue el gato
conejo: Salta y tiene orejas largas
elefante: El de la trompa y los colmillos de marfil
jirafa: La del cuello más largo
mono: Trepa árboles y come bananas
cebra: Parece un caballo en pijama
serpiente: Reptil sin patas
rana: Croa en la charca
abeja: Fabrica miel
araña: Teje su red con ocho patas
hormiga: Trabaja en fila y vive bajo tierra
tortuga: Lleva la casa a cuestas y va despacio
delfín: Mamífero marino famoso por su inteligencia
ballena: El animal más grande del mar
tiburón: Pez temido por su aleta y sus dientes
loro: Ave que repite lo que oye
búho: Ave nocturna de ojos enormes
cerdo: De él salen el jamón y el tocino
oveja: Se cuenta para dormir y da lana
pez: Respira por branquias
lobo: Aúlla a la luna
zorro: Astuto y de cola peluda
pulpo: Tiene ocho brazos y suelta tinta
mariposa: Antes fue oruga
mosca: Zumba alrededor de la comida
burro: Terco y de orejas largas
*nutria: Mamífero de río que flota boca arriba
*camello: Tiene dos jorobas
*alce: Ciervo enorme de cuernos anchos
*avestruz: El ave más grande, y no vuela
*colibrí: Pájaro diminuto que se queda quieto en el aire
*murciélago: Mamífero que vuela y duerme boca abajo
*erizo: Pequeño y cubierto de púas
*ñandú: Ave corredora de Sudamérica
*foca: Aplaude en el circo y vive en el hielo
*morsa: Mamífero marino de grandes colmillos
*topo: Excava túneles y casi no ve
*lince: Felino de orejas con pinceles
*grillo: Canta frotando las alas de noche
*yegua: Hembra del caballo
*iguana: Reptil verde con cresta
*pavo: Ave típica de la cena de Navidad
*cangrejo: Camina de lado
*águila: Ave rapaz de vista proverbial
*medusa: Gelatinosa y pica en la playa
*hiena: Carroñera que parece reír
*manatí: Lo llaman vaca marina`,
  comida: `
pan: Se hornea y se unta con mantequilla
queso: Lo que ponen en la trampa del ratón
arroz: Grano blanco que acompaña a las habichuelas
huevo: Tiene clara y yema
leche: Bebida blanca del desayuno
café: Bebida que despierta por la mañana
azúcar: Endulza el café
sal: Se saca del mar y da sabor
sopa: Se toma con cuchara y bien caliente
pizza: Masa redonda con tomate y queso
tomate: Fruto rojo de la ensalada
cebolla: Hace llorar al cortarla
ajo: Dicen que espanta a los vampiros
papa: Tubérculo que se fríe en tiras
limón: Fruta amarilla o verde muy ácida
naranja: Fruta que también es un color
manzana: La mordió Blancanieves
banana: Fruta amarilla que se pela
piña: Fruta tropical con corona
mango: Fruta tropical de hueso plano
uva: De ella sale el vino
fresa: Fruta roja con semillitas por fuera
sandía: Verde por fuera, roja por dentro
coco: Lo da la palmera y tiene agua dentro
aguacate: Base del guacamole
zanahoria: La favorita de los conejos
maíz: De él salen las palomitas
pollo: Se pide asado, frito o a la brasa
pescado: Se sirve con limón y espinas
jamón: Embutido que va con queso en el sándwich
helado: Postre frío en cono o en vaso
chocolate: Se hace con cacao
miel: Dulce que fabrican las abejas
galleta: Se moja en la leche
yuca: Raíz con la que se hace el casabe
*aceite: Líquido dorado de la freidora
*vinagre: Acompaña al aceite en la ensalada
*canela: Especia en rama del arroz con leche
*pepino: En rodajas, en la ensalada o sobre los ojos
*lenteja: Legumbre pequeña rica en hierro
*almendra: Fruto seco del turrón
*harina: Polvo blanco para hacer masa
*tortilla: Con papas en España, de maíz en México
*mantequilla: Se derrite sobre la tostada
*paella: Arroz valenciano con azafrán
*ceviche: Pescado curado en limón
*orégano: Hierba que se echa a la pizza
*jengibre: Raíz picante de infusiones y galletas
*batata: Tubérculo dulce y anaranjado
*espinaca: La fuerza de Popeye
*flan: Postre tembloroso con caramelo
*té: Infusión de las cinco en Inglaterra
*avena: Cereal del desayuno en hojuelas
*nuez: Fruto seco que parece un cerebro
*pera: Fruta verde con forma de bombilla
*ciruela: Seca, se llama pasa y ayuda al tránsito
*berenjena: Hortaliza morada
*empanada: Masa rellena en media luna`,
  lugares: `
España: País de Madrid y Sevilla
Italia: País con forma de bota
París: Ciudad de la torre Eiffel
Roma: Ciudad del Coliseo
Cuba: Isla cuya capital es La Habana
Perú: País de Machu Picchu
Chile: País largo y estrecho junto al Pacífico
México: País de los mayas y los aztecas
Brasil: País más grande de Sudamérica
Japón: País del sol naciente
China: País de la Gran Muralla
Egipto: País de las pirámides y los faraones
Londres: Ciudad del Big Ben
Madrid: Capital española
Francia: País de los cruasanes y del Louvre
playa: Arena, sol y mar
montaña: Se escala hasta la cima
río: Corriente de agua que llega al mar
isla: Tierra rodeada de agua
lago: Agua dulce rodeada de tierra
desierto: Dunas, calor y casi nada de agua
selva: Bosque tropical muy espeso
volcán: Montaña que escupe lava
parque: Tiene bancos, árboles y columpios
escuela: Allí se aprende a leer
hospital: Allí trabajan médicos y enfermeras
iglesia: Tiene campanario y altar
museo: Allí se exponen cuadros
mercado: Puestos de frutas y verduras
hotel: Tiene recepción y habitaciones
cine: Allí se ven películas con palomitas
banco: Guarda el dinero, o sirve para sentarse
aeropuerto: Allí despegan los aviones
puente: Une las dos orillas
calle: Por ella pasan los carros
*Caribe: Mar de las Antillas
*Lima: Capital peruana que también es una fruta
*Quito: Capital de Ecuador
*Bogotá: Capital de Colombia
*Berlín: Su muro cayó en 1989
*Tokio: Capital japonesa
*Grecia: País de la Acrópolis
*Lisboa: Capital de Portugal
*Moscú: Ciudad de la Plaza Roja
*Venecia: Ciudad de canales y góndolas
*India: País del Taj Mahal
*Noruega: País de los fiordos
*Panamá: Su canal une dos océanos
*Haití: Comparte isla con la República Dominicana
*Andes: Cordillera que recorre Sudamérica
*Nilo: Río que cruza Egipto
*Sahara: El gran desierto del norte de África
*Everest: La cima más alta del mundo
*Amazonas: Río más caudaloso del planeta
*Asia: El continente más poblado
*bahía: Entrada de mar en la costa
*cueva: Hogar de los hombres prehistóricos
*faro: Su luz guía a los barcos
*muelle: Allí amarran los barcos`,
  ciencia: `
sol: La estrella que nos da luz
luna: Satélite de la Tierra
tierra: El planeta donde vivimos
Marte: El planeta rojo
estrella: Brilla en el cielo de noche
planeta: Júpiter o Saturno
agua: Su fórmula es H2O
aire: Lo que respiramos
fuego: Quema y da calor
hielo: Agua congelada
nube: Trae la lluvia
lluvia: Gotas que caen del cielo
viento: Mueve los molinos
rayo: Cae en las tormentas
hueso: El fémur es el más largo
sangre: Líquido rojo que corre por las venas
corazón: Bombea y late
cerebro: Órgano con el que pensamos
pulmón: Se llena al respirar
ojo: Órgano de la vista
diente: Lo cuida el odontólogo
planta: Necesita agua, luz y tierra
flor: La rosa o el clavel
hoja: Parte verde de la planta
árbol: Tiene tronco y ramas
semilla: De ella nace una planta
oro: Metal precioso de los anillos
hierro: Metal que se oxida
robot: Máquina que imita a las personas
número: El siete o el quince
suma: Dos más dos
imán: Atrae al hierro
cohete: Lleva astronautas al espacio
virus: Causa la gripe
color: El rojo, el verde o el azul
*átomo: Tiene núcleo y electrones
*célula: Unidad básica de los seres vivos
*oxígeno: Gas que necesitamos para vivir
*energía: Ni se crea ni se destruye
*gravedad: Fuerza que hizo caer la manzana de Newton
*Venus: Planeta con nombre de diosa del amor
*Saturno: Planeta de los anillos
*cometa: Astro con cola que visita el Sol
*galaxia: La Vía Láctea es una
*eclipse: Cuando la Luna tapa al Sol
*fósil: Resto petrificado de un ser antiguo
*hígado: Órgano que limpia la sangre y produce bilis
*riñón: Filtra la sangre; tenemos dos
*vacuna: Nos protege antes de enfermar
*microscopio: Permite ver lo diminuto
*telescopio: Permite ver los astros de cerca
*mercurio: Metal líquido y también planeta
*ácido: Lo contrario de una base, en química
*láser: Rayo de luz concentrada
*polen: Polvo de las flores que da alergia
*gen: Unidad de la herencia
*ángulo: Puede ser recto, agudo u obtuso
*cobre: Metal rojizo de los cables
*neurona: Célula del sistema nervioso`,
  casa: `
mesa: Se pone para comer
silla: Tiene cuatro patas y respaldo
cama: Allí se duerme
puerta: Se abre con llave
ventana: Tiene cristales y deja entrar la luz
llave: Abre la cerradura
lámpara: Alumbra la habitación
espejo: Devuelve tu reflejo
reloj: Marca las horas
cocina: Allí se prepara la comida
baño: Allí está la ducha
techo: Está sobre nuestras cabezas
piso: Se barre y se trapea
escoba: Sirve para barrer y vuelan en ella las brujas
jabón: Hace espuma al lavarse
toalla: Seca después de la ducha
plato: En él se sirve la comida
vaso: En él se bebe agua
cuchara: Cubierto para la sopa
cuchillo: Cubierto que corta
tenedor: Cubierto que pincha
nevera: Mantiene fríos los alimentos
horno: Allí se hace el pan
sofá: Asiento para ver la tele acompañado
almohada: En ella se apoya la cabeza al dormir
lápiz: Escribe y se borra con goma
papel: Se escribe en él y se hace con árboles
libro: Tiene páginas y se lee
teléfono: Suena y se contesta
teclado: Tiene letras y se usa para escribir en la computadora
pantalla: La mira quien trabaja en la computadora
correo: Llega a la bandeja de entrada
jefe: Quien manda en la oficina
silencio: Lo que se pide en la biblioteca
taza: En ella se sirve el café
*tijera: Dos hojas que cortan papel
*grapadora: Une papeles con un golpe
*agenda: En ella se apuntan las citas
*sueldo: Llega a fin de mes
*reunión: A veces pudo ser un correo
*impresora: Se atasca justo cuando hay prisa
*contrato: Se firma al empezar un trabajo
*archivo: Documento guardado en una carpeta
*cable: Siempre se enreda en el cajón
*ratón: Mueve el cursor
*enchufe: Allí se conecta el cargador
*pared: En ella se cuelgan los cuadros
*escalera: Tiene peldaños
*cortina: Tapa la ventana
*alfombra: En los cuentos, vuela
*balcón: Desde él hablaba Julieta
*sartén: En ella se fríe el huevo
*martillo: Golpea los clavos
*aguja: Tiene ojo pero no ve
*hilo: Pasa por el ojo de la aguja
*percha: De ella cuelga la ropa
*vela: Alumbra cuando se va la luz
*cajón: Se abre tirando y guarda cosas
*grifo: De él sale el agua`,
  cultura: `
guitarra: Instrumento de seis cuerdas
piano: Tiene teclas blancas y negras
tambor: Se toca a golpes
baile: Salsa, tango o bachata
fútbol: Once contra once y un balón
béisbol: Se juega con bate y guante
tenis: Raqueta, red y pelota amarilla
gol: Lo que grita la afición
ajedrez: Tablero con reyes, torres y peones
circo: Carpa, payasos y trapecio
teatro: Escenario, telón y actores
poema: Está hecho de versos
novela: Historia larga en un libro
cuento: Empieza por «había una vez»
rey: Lleva corona
reina: La pieza más poderosa del tablero
princesa: Besa a la rana en los cuentos
dragón: Echa fuego en las leyendas
bruja: Vuela en escoba
pirata: Lleva parche y busca tesoros
Navidad: Se celebra el 25 de diciembre
fiesta: Música, globos y amigos
regalo: Viene envuelto y con lazo
disfraz: Lo que se lleva en carnaval
música: El arte de los sonidos
pintor: Trabaja con lienzo y pincel
actor: Interpreta un papel
cantante: Lleva el micrófono en el concierto
foto: Se toma con una cámara
Quijote: Luchó contra los molinos
Sancho: El escudero más famoso
Batman: El héroe de Ciudad Gótica
Pinocho: Le crece la nariz al mentir
Picasso: Pintó el Guernica
merengue: Ritmo dominicano, y también dulce
*bachata: Género que popularizó Juan Luis Guerra
*violín: Se toca con arco y se apoya en el hombro
*flauta: Instrumento de viento de Hamelín
*trompeta: Instrumento de metal con tres pistones
*ópera: Teatro cantado
*Mozart: Niño prodigio de la música clásica
*Cervantes: El manco de Lepanto
*Neruda: Poeta chileno de los veinte poemas de amor
*Zeus: Dios griego del rayo
*Troya: Ciudad del caballo de madera
*Hamlet: «Ser o no ser»
*Oscar: Premio de Hollywood
*mito: Relato de dioses y héroes
*sirena: Mitad mujer, mitad pez
*tango: Baile de Buenos Aires
*flamenco: Arte de Andalucía, y ave rosada
*judo: Arte marcial japonés con quimono
*maratón: Carrera de 42 kilómetros
*boxeo: Se practica en un ring
*mural: Pintura sobre una pared
*coro: Grupo de voces
*verso: Línea de un poema
*Frida: Pintora mexicana, de apellido Kahlo
*Drácula: El conde de Transilvania
*museo: El Prado o el Louvre`,
};

export const HAND_BANK: readonly BankEntry[] = CROSSWORD_THEMES.flatMap(({ id }) => (id === 'lengua' ? [] : SOURCE[id].trim().split('\n').map((line) => {
  const level = line.startsWith('*') ? 2 : 1;
  const at = line.indexOf(':');
  const display = line.slice(level - 1, at);
  return { display, answer: normalizeWord(display), clue: line.slice(at + 2), theme: id, level };
})));
