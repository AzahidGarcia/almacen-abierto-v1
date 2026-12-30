# Dónde va la traducción (se quita antes de pasar a main)

Actualizado: 30 dic 2026, rama idiomas/union.

Hecho y subido:
- C.1 a C.5 (servidor listo para traducir: 3,996 textos en textos.server.json).
- D.1 a D.5 y D.8 (pantallas, voz, traspasos, manual de usuario, etiquetas ZPL).
- E.1: manuales de administración y técnicos en los 5 idiomas.
- C.6: catálogos del servidor completos en en, zh-CN, ja, pt-BR y de (3,996 textos cada uno).
- D.6: relectura de en, pt-BR y ja. es-419 de web revisado.

Falta: correcciones del español encontradas al traducir, E.2 a E.4, docs:generate de la
referencia por idioma, variantes del servidor, puerta local, merge de main y pase a main.
Para retomar: `node scripts/idiomas/revisa-textos.mjs --paquete server` dice cuánto falta por idioma;
`node scripts/idiomas/revisa-idiomas.mjs` dice qué documento falta o está pendiente.
