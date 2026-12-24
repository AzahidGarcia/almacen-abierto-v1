// Ayuda para pedir varias consultas a la vez (una sola ida y vuelta a la base)
// sin cambiar qué error ve el usuario.
//
// Con Promise.all, el primer error que llega gana. Si antes se revisaba primero
// una cosa y luego otra (por ejemplo: "escaneaste otra ubicación" antes que
// "ese artículo no existe"), settle() guarda el error de cada lectura y quien
// llama lo lanza en el orden de siempre.
//
//   const [a, b] = await Promise.all([settle(leerA()), settle(leerB())]);
//   if ('error' in a) throw a.error;   // primero lo de A
//   ...revisiones de A...
//   if ('error' in b) throw b.error;   // luego lo de B
export type Settled<T> = { value: T } | { error: unknown };

export function settle<T>(p: PromiseLike<T>): Promise<Settled<T>> {
  return Promise.resolve(p).then((value) => ({ value }), (error: unknown) => ({ error }));
}
