# Me conviene

App web que dice que conviene comprar en el Walmart de Salina Cruz, Oaxaca, comparando **precio por litro, kilo o pieza** en vez de creerle al cartel de oferta.

## Por que precio por unidad

En una tienda muchas veces la oferta no es oferta: el precio de lista sube antes y luego "baja". Lo que si dice si conviene es cuanto cuesta el kilo, el litro o la pieza, y casi nadie lo calcula. Ademas, la presentacion grande no siempre es la mas barata, y aqui se ve con el numero.

Ejemplo real de la captura del 22 dic 2026: en galletas, lo mas barato por kilo son los Polvorones Maxitubo 310 g a **$83.87 por kilo**; lo mas caro, unas Lambertz 200 g a **$725.00 por kilo**. Misma categoria, 764% de diferencia.

## Que trae

- **Ofertas** — las promociones de la tienda, con precio anterior, descuento y semaforo: conviene, esta igual, esta caro.
- **Comparar** — misma categoria ordenada por precio por unidad.
- **Mi lista** — lo que necesitas, cruzado con lo que hay hoy; se guarda en el telefono.
- **Fuente** — tienda, fecha, metodo, que no se pudo comparar y que no hace la app.

## Datos

Precios reales de walmart.com.mx para la tienda **SC Salina Cruz II (3929)**, C.P. 70613, capturados el **22 dic 2026 a las 15:07 h** con un navegador real, sin cuenta y sin carrito. 874 productos vistos, 791 con precio por unidad, 143 promociones con precio anterior.

El procedimiento para repetir la captura esta en `cosecha/LEEME.md`.

## Reglas que respeta

- Ningun precio, tamano ni descuento se inventa. Si falta el contenido neto, se dice "falta el tamano" y no se compara.
- Todo dato lleva tienda y fecha. Sin eso, no se muestra.
- El historico empieza hoy, asi que la app dice "primera vez que lo vemos" en vez de suponer una tendencia.
- Espanol de Mexico, pesos, fechas con el dia primero, pensada para el telefono.

## Revision automatica

    node revisar.mjs

Comprueba que los archivos existan, que los datos carguen, que cada precio por unidad cuadre con precio / contenido, que el descuento corresponda al precio anterior, que nada sin tamano tenga semaforo, y que la pagina este en espanol de Mexico. Falla con codigo 1 si algo se rompe.

## Uso local

Abrir `index.html` en el navegador. Para instalarla en el telefono tiene que estar publicada por https (GitHub Pages) y ahi se agrega a la pantalla de inicio.
