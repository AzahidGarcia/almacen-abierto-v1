# Dónde va la traducción (se quita antes de pasar a main)

Actualizado: 30 dic 2026, rama idiomas/union.

Hecho y subido:
- C.1 a C.5 (servidor listo para traducir: 3,996 textos en textos.server.json).
- D.1 a D.5 y D.8 (pantallas, voz, traspasos, manual de usuario, etiquetas ZPL).
- E.1: manuales de administración en los 5 idiomas.

En curso: C.6 (catálogos del servidor), manuales técnicos (E.1), relectura de web en, pt-BR y ja (D.6), es-419.
Falta: E.2 a E.4, docs:generate de la referencia por idioma, puerta local, merge de main y pase a main.
Para retomar: `node scripts/idiomas/revisa-textos.mjs --paquete server` dice cuánto falta por idioma;
`node scripts/idiomas/revisa-idiomas.mjs` dice qué documento falta o está pendiente.
