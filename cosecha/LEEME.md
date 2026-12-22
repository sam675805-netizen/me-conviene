# Como se cosechan los precios

Repetible a mano, sin cuenta y sin carrito. Unos 4 minutos por corrida.

1. Abrir walmart.com.mx en un navegador real y entrar a la tienda 3929 (Salina Cruz II): https://www.walmart.com.mx/tienda/3929 -> "Guardar como mi tienda favorita". Sin este paso los precios son de otra tienda y no sirven.
2. Comprobar en la cabecera que dice "Salina Cruz, 70613 - SC SALINA CRUZ II".
3. Para cada categoria, abrir https://www.walmart.com.mx/search?q=PALABRA y esperar a que salgan los articulos.
4. Pegar extraer.js en la consola y guardar el resultado como datos/PALABRA.json.
5. Una vez por corrida, abrir la pagina de ofertas https://www.walmart.com.mx/content/especiales/360013_300279 y guardarla como datos/ofertas.json.
6. Correr python3 agg.py: lee todos los JSON, calcula precio por unidad, descuento y semaforo, y escribe datos/captura-FECHA.json, datos/historial.json y datos.js.
7. Correr node revisar.mjs. Si algo no cuadra, falla.

Reglas de la cosecha:
- Nada de rafagas: 5 segundos entre consultas y maximo ~17 paginas por corrida. Si el sitio pide verificacion, se para y se espera.
- No se usa la cuenta de nadie ni el carrito.
- Un producto sin contenido neto en el titulo no se compara: va a "falta el tamano".
- Cada captura lleva tienda, fecha y hora. Sin eso, no entra.
