# Horizonte

Organizador personal y de la casa: agenda, limpiezas, súper, comidas, fechas, plata, hábitos, notas y diario.
Es una página estática, sin servidor ni dependencias.

## Dónde quedan los datos

En la rama `datos` de este repo, siempre cifrados (AES-GCM):

- `casa.enc.json`: lo compartido (calendario, fechas, casa, súper, comidas y plata).
- `adjunto-*.enc.json`: las imágenes y PDF de la agenda, también compartidos.
- `persona-*.enc.json`: la parte privada de cada persona, cifrada con su contraseña (PBKDF2).

Si se olvida una contraseña, se puede elegir otra con el código de recuperación (Ajustes). Sin contraseña ni código, esa parte no se puede abrir. Desde Ajustes se puede descargar una copia.
Quien tenga permiso de escritura en el repo puede cambiar el código de la app: solo hay que dárselo a alguien de confianza.

`vendor/` tiene [pdf.js](https://mozilla.github.io/pdf.js/) de Mozilla (licencia Apache 2.0). Los PDF se leen en el dispositivo.

## Desarrollo

```
npm start   # http://localhost:4173, con una imitación local de la API de GitHub
npm test
```
