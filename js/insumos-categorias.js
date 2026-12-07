/* INSUMOS-CATEGORIAS.JS - Portadas de las categorías de la zona de insumos.
   Cada categoría se crea en el admin con el nombre "Insumos - <Nombre>" (ej. "Insumos - Descartables").
   Aparece sola en la fila de portadas. Para ponerle su portada diseñada, agregá una línea acá:
     nombre : lo que va después de "Insumos - " (igual que en el admin)
     imagen : archivo en assets/insumos/ (PNG con fondo transparente recomendado, 600x600)
     forma  : 'circulo' | 'redondeada' | 'hexagono' | 'rombo' | 'escudo'
     emoji  : se muestra mientras no haya imagen
   El orden de esta lista es el orden en pantalla (las no listadas van al final). */
window.INSUMOS_PORTADAS = [
  { nombre: 'Vasos y descartables', imagen: '', forma: 'circulo',    emoji: '🥤' },
  { nombre: 'Resmas de hojas', imagen: '', forma: 'redondeada', emoji: '📄' },
  { nombre: 'Llaveros', imagen: '', forma: 'hexagono', emoji: '🔑' },
  { nombre: 'Globos',            imagen: '', forma: 'rombo',      emoji: '🎈' },
];
