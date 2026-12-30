// Selector de idioma: cada idioma con su nombre en su propio idioma, para que
// quien no entienda la pantalla actual encuentre el suyo. Si alguien entró, lo
// que elige se guarda en su cuenta (lib/i18n.ts → setLang). Si administración
// le fijó el idioma, el selector sale desactivado y dice por qué.
import { IDIOMAS, setLang, t, useIdiomaBloqueado, useLang, type Idioma } from '../lib/i18n';

export function SelectorIdioma({ id, className }: { id?: string; className?: string }) {
  const actual = useLang();
  const bloqueado = useIdiomaBloqueado();
  const aviso = bloqueado ? t('Administración fijó tu idioma.') : undefined;
  return (
    // Sin id propio no hay <label> aparte: lleva su nombre para el lector de pantalla.
    <select id={id} className={className} aria-label={id ? undefined : t('Idioma')} value={actual} disabled={bloqueado} title={aviso}
      aria-description={aviso} onChange={(e) => void setLang(e.target.value as Idioma)}>
      {IDIOMAS.map((i) => <option key={i.codigo} value={i.codigo} lang={i.codigo}>{i.nombre}</option>)}
      {/* Modo de prueba: solo en desarrollo (ver scripts/idiomas/README.md). */}
      {(import.meta.env.DEV || actual === 'pseudo') && <option value="pseudo">Pseudo</option>}
    </select>
  );
}
