# APK de prueba: ¿Walmart carga dentro de un WebView de Android?

Un APK de una sola pantalla, para una sola pregunta. No es la app: es una medición.

## Qué hace

1. Abre `https://www.walmart.com.mx/search?q=leche` en un WebView con el user agent por omisión del WebView.
2. Arriba muestra, en letra chica: el veredicto, el título del documento, la URL, si la URL trae un id de producto y la advertencia de que **el WebView no lleva sesión** (Walmart ve un desconocido). Vuelve a leer a los 8 segundos, porque el reto a veces aparece después de la primera carga.
3. Un botón, «Abrir en el navegador del sistema», abre la misma URL con un Intent. Ahí sí va la sesión de Sam. Comparar las dos pantallas en el mismo teléfono dice si el problema es el WebView o la red.
4. No guarda nada, no pide nada más que INTERNET y no usa ninguna cuenta.

## Cómo leer el resultado

- **CARGÓ LA BÚSQUEDA (n artículos)**: el teléfono y la red de Sam no están marcados. El camino de «navegar Walmart dentro de nuestra app» es viable, y el id de producto de la URL sirve de llave para pegar el historial.
- **SALIÓ EL RETO DE VERIFICACIÓN**: la puerta está cerrada también desde su red y sin sesión. Con el botón al navegador se ve si con sesión sí entra: si ahí entra, el problema es el WebView; si tampoco, es la red o el volumen.
- **CARGÓ PERO SIN ARTÍCULOS**: abrió pero Walmart sirvió una página vacía al WebView. También es un no, aunque se vea menos claro.

## Cómo se construyó y cómo se revisa

```
./construir.sh        # baja build-tools y platform una vez, compila, firma y revisa
./revisar-apk.sh prueba-walmart.apk
```

Sin gradle ni Android Studio: `ecj` como compilador, `d8`, `aapt2`, `zipalign` y `apksigner` de build-tools 34.

`revisar-apk.sh` comprueba: que el paquete sea el esperado, que pida **solo** INTERNET, minSdk 24, pantalla de arranque, firma válida, que traiga `classes.dex` y que el código apunte a walmart.com.mx. Escribe el sha256 junto al APK. Falla con código 1 si algo no cuadra.

La llave de firma vive fuera del repositorio, en `/workspace/.llaves/prueba-walmart.keystore`. Una sola llave por app, para que las actualizaciones se instalen encima.

## Lo que no se pudo hacer aquí

Este APK **no se pudo abrir** en esta caja: no hay emulador posible (1 vCPU y 2 GB sin swap; el emulador moderno se niega y el viejo muere por memoria a los 45 segundos). Se revisó por dentro y se firmó, pero la primera vez que se abra será en el teléfono de Sam o en el Android en la nube. Eso está dicho, no escondido.

## Última revisión

Ver `prueba-walmart.sha256` al lado del APK.
