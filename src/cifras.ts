/** Formato de las cifras en pantalla (es-MX: 1,250.5). Lo usan la escena "cifra", la gráfica y la validación del guion. */
export const formatoCifra = (valor: number, decimales = 0) =>
  valor.toLocaleString('es-MX', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

/** La cifra completa como se ve al terminar de contar. */
export const textoCifra = (v: { valor: number; decimales?: number; prefijo?: string; sufijo?: string }) =>
  `${v.prefijo ?? ''}${formatoCifra(v.valor, v.decimales)}${v.sufijo ?? ''}`;

/** Lo más largo que cabe en una línea dentro del medidor. */
export const MAX_CIFRA = 14;
