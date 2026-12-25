// Selector de idioma: cada idioma con su nombre en su propio idioma, para que
// quien no entienda la pantalla actual encuentre el suyo.
import { IDIOMAS, setLang, t, useLang, type Idioma } from '../lib/i18n';

export function SelectorIdioma({ id, className }: { id?: string; className?: string }) {
  const actual = useLang();
  return (
    // Sin id propio no hay <label> aparte: lleva su nombre para el lector de pantalla.
    <select id={id} className={className} aria-label={id ? undefined : t('Idioma')} value={actual} onChange={(e) => void setLang(e.target.value as Idioma)}>
      {IDIOMAS.map((i) => <option key={i.codigo} value={i.codigo} lang={i.codigo}>{i.nombre}</option>)}
      {/* Modo de prueba: solo en desarrollo (ver scripts/idiomas/README.md). */}
      {(import.meta.env.DEV || actual === 'pseudo') && <option value="pseudo">Pseudo</option>}
    </select>
  );
}
