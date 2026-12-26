/** «Ana», «Ana y Javi», «Ana, Javi e Inés»: una lista de nombres como se dice en español. */
export function lista(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? '';
  const last = names[names.length - 1];
  // Ante el sonido «i», «e»: Inés, Hilario. Con «hie», como Hierro, sigue siendo «y».
  return `${names.slice(0, -1).join(', ')} ${/^h?[ií](?![aeoáéó])/i.test(last) ? 'e' : 'y'} ${last}`;
}
