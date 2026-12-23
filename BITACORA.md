# Bitácora

Reglas que se aplican solas, con su comprobación. Si una regla no tiene comprobación, no es regla.

## Cosecha de precios

- **La tienda es fija: 3929, SC Salina Cruz II.** Todo dato lleva tienda y fecha; sin eso no se muestra. Comprobación: `revisar.mjs` falla si la captura no trae tienda, fecha y hora.
- **Nada de ráfagas.** Máximo 6 búsquedas por corrida, con 3 a 5 minutos entre una y otra, y 5 segundos entre página y página. Se registra cuántas páginas y cuánto tiempo entre cada una en `datos/crudos/<fecha>/registro.json`. Comprobación: `revisar-cosecha.mjs` falla si una corrida pasa de 6 búsquedas o si dos cargas quedan a menos de 5 segundos.
- **Si aparece el reto de verificación, se para del todo.** No se insiste, no se cambia de user agent para probar suerte, no se reintenta por otra vía. Se reporta y se espera.
- **El 22 dic 2026 Walmart retó al navegador a las 15:22**, después de ~25 páginas en media hora. Se paró ahí. La captura de ese día ya estaba guardada.

## Comparación de precios

- **Se compara contra productos del mismo tipo**, no de la misma categoría: mismo producto, misma variante y misma unidad. Si el tipo tiene menos de 4 productos, se dice «sin comparación»; no se inventa un juicio.
- **El juez es nuestro, no de Walmart.** La mediana y el puesto los calcula la app con los precios de la captura. Walmart no dice nada de esto, y la app lo aclara en pantalla.
- **Tres etiquetas que discriminan:** conviene (cuarto más barato de su tipo), está en lo normal, no conviene (cuarto más caro). Además «sin comparación» y «falta el tamaño».
- **Si el título trae dos cantidades y no se puede saber cuál es el total, no se calcula.** Comprobación: `revisar.mjs` falla si un producto con dos cantidades tiene precio por unidad.

## Entrega

- **Nada se entrega sin abrirse y recorrerse.** La app se abre en navegador real y se recorren las cuatro pantallas antes de decir que está lista.
- **Revisión automática antes de publicar:** `node revisar.mjs`. Falla con código 1.
- **Publicación:** un zip al día, al cierre, salvo algo urgente o roto.
