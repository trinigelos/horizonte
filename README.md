# Horizonte

Organizador personal y de la casa: agenda, limpiezas, súper, comidas, fechas, plata, hábitos, notas y diario.
Es una página estática, sin servidor ni dependencias.

## Dónde quedan los datos

En la rama `datos` de este repo, siempre cifrados (AES-GCM):

- `casa.enc.json`: lo compartido (calendario, fechas, casa, súper y comidas).
- `persona-*.enc.json`: la parte privada de cada persona, cifrada con su contraseña (PBKDF2).

Si se olvida una contraseña, esa parte privada no se puede recuperar. Desde Ajustes se puede descargar una copia.
Quien tenga permiso de escritura en el repo puede cambiar el código de la app: solo hay que dárselo a alguien de confianza.

## Desarrollo

```
npm start   # http://localhost:4173, con una imitación local de la API de GitHub
npm test
```
