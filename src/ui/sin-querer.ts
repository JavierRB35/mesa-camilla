/** Un OK de más al cambiar de panel no hace nada: vale pasados `ms`, y un segundo después del último que se cuele. */
export function sinQuerer(ms: number): (hace: () => void) => () => void {
  let desde = performance.now() + ms;
  return (hace) => () => {
    if (performance.now() > desde) return hace();
    desde = Math.max(desde, performance.now() + 1000);
  };
}
