// Se importa PRIMERO en los scripts del prototipo: el bus lee estos valores
// al cargarse. La preparación hace cientos de ajustes seguidos (cuentan como
// acciones destructivas), igual que apps/server/src/cli/bench.ts.
process.env.SECURITY_DESTRUCTIVE_MAX ??= '1000000';
