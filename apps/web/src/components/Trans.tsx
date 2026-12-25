// Frase traducida que lleva negritas, enlaces o código adentro.
//
//   <Trans t="Abre <1>Ajustes</1> y toca <2/>." partes={[<Link to="/ajustes" />, <code>Guardar</code>]} />
//
// <1>…</1> envuelve ese pedazo con el elemento partes[0]; <2/> pone partes[1]
// tal cual. La frase completa es una sola clave del catálogo: cada idioma
// acomoda las marcas donde le toque.
import { Fragment, cloneElement, type ReactElement, type ReactNode } from 'react';
import { t as traducir, type Variables } from '../lib/i18n';
import { ponerVariables } from '../lib/i18n-nucleo';

export function Trans({ t, partes, vars, contexto }: { t: string; partes: ReactElement[]; vars?: Variables; contexto?: string }) {
  // Primero se separan las marcas y después se ponen las variables: así un dato que
  // traiga "<1>" escrito nunca se confunde con una marca.
  const pintar = (texto: string): ReactNode[] => {
    const out: ReactNode[] = [];
    let desde = 0;
    for (const x of texto.matchAll(/<(\d+)\/>|<(\d+)>([\s\S]*?)<\/\2>/g)) {
      out.push(ponerVariables(texto.slice(desde, x.index), vars));
      const parte = partes[Number(x[1] ?? x[2]) - 1];
      if (parte) out.push(x[1] ? parte : cloneElement(parte, undefined, ...pintar(x[3]!)));
      else if (x[3]) out.push(ponerVariables(x[3], vars));
      desde = x.index + x[0].length;
    }
    out.push(ponerVariables(texto.slice(desde), vars));
    return out;
  };
  return <>{pintar(traducir(t, undefined, contexto)).map((n, i) => <Fragment key={i}>{n}</Fragment>)}</>;
}
