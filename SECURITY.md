# Política de seguridad

## Reportar una vulnerabilidad

No abras un issue público. Escribe a la persona que mantiene el proyecto por un
canal privado (pestaña Security de GitHub → "Report a vulnerability") con:

- qué encontraste y en qué versión,
- pasos para reproducirlo,
- el impacto que crees que tiene.

Respondemos en un máximo de 5 días hábiles y acordamos contigo una fecha de
publicación una vez que exista corrección.

## Lo que el proyecto garantiza

- La aplicación no puede borrar datos operativos: su rol de base de datos no
  tiene `DELETE` ni `TRUNCATE`, y además cada tabla tiene triggers que lo impiden.
- Toda escritura pasa por el bus de comandos, que revisa permiso y alcance.
- Las acciones destructivas o masivas requieren aprobación de una segunda persona.
- La auditoría está encadenada con SHA-256 y se puede verificar en cualquier momento.
- Ningún secreto vive en el repositorio; el CI escanea secretos en cada envío.

El modelo de amenazas completo y la guía de endurecimiento están en
[docs/seguridad.md](docs/seguridad.md).
