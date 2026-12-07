/* INSUMOS-CATEGORIAS.JS - Portadas de las categorías de la zona de insumos.
   Las categorías se crean en el admin (Categorías) marcando "Categoría de la zona Insumos".
   Cada una aparece sola en la fila de portadas. Para ponerle su portada diseñada, agregá una línea acá:
     nombre : igual que en el admin (ej. "Llaveros")
     imagen : archivo en assets/insumos/ (cuadrada, 600x600; se recorta con esquinas redondeadas)
     emoji  : se muestra mientras no haya imagen
   El orden de esta lista es el orden en pantalla (las no listadas van al final). */
window.INSUMOS_PORTADAS = [
  { nombre: 'Vasos y descartables', imagen: '', emoji: '🥤' },
  { nombre: 'Resmas de hojas', imagen: '', emoji: '📄' },
  { nombre: 'Llaveros', imagen: '', emoji: '🔑' },
];
