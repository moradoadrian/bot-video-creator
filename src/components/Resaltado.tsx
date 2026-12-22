import React from 'react';
import { Highlight, Prism, type PrismTheme } from 'prism-react-renderer';

/** Colores del editor (tema oscuro propio del canal código, fiel a la paleta de marca). */
export const SINTAXIS = {
  texto: '#E8E4FF',
  palabra: '#FF7A8A', // for, let, if, fn, use…
  cadena: '#7FD1B9',
  numero: '#FFB454',
  comentario: '#8A84A8',
  funcion: '#6CC4FF',
  objeto: '#B79CFF',
  signo: '#C9C3E6',
};

// Registra gramática ligera de PHP sobre clike si aún no existe en Prism
if (!Prism.languages.php) {
  Prism.languages.php = Prism.languages.extend('clike', {
    comment: [
      { pattern: /\/\*[\s\S]*?\*\//, greedy: true },
      { pattern: /(^|[^\\:])\/\/.*/, lookbehind: true, greedy: true },
      { pattern: /#.*/, greedy: true },
    ],
    string: {
      pattern: /(["'])(?:\\[\s\S]|(?!\1)[^\\])*\1/,
      greedy: true,
    },
    keyword:
      /\b(?:abstract|and|array|as|break|callable|case|catch|class|clone|const|continue|declare|default|do|echo|else|elseif|empty|enddeclare|endfor|endforeach|endif|endswitch|endwhile|enum|extends|final|finally|fn|for|foreach|function|global|goto|if|implements|include|include_once|instanceof|interface|isset|list|match|namespace|new|or|print|private|protected|public|readonly|require|require_once|return|static|switch|throw|trait|try|unset|use|var|while|xor|yield|true|false|null)\b/i,
    variable: /\$+[a-zA-Z_\x7f-\xff][\w\x7f-\xff]*/,
    'class-name': /\b[A-Z][A-Za-z0-9_]*\b/,
    operator: /=>|->|::|\?\?|\?|:|===|!==|==|!=|<=|>=|\*\*|[+\-*/%=<>!&|^~]/,
  });
}

/** Tema Prism personalizado con exactamente la paleta de DevMorado. */
export const TEMA_DEVMORADO: PrismTheme = {
  plain: {
    color: SINTAXIS.texto,
    backgroundColor: 'transparent',
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: SINTAXIS.comentario, fontStyle: 'italic' },
    },
    {
      types: ['string', 'char', 'attr-value', 'template-string', 'regex', 'inserted'],
      style: { color: SINTAXIS.cadena },
    },
    {
      types: ['number', 'boolean', 'constant'],
      style: { color: SINTAXIS.numero },
    },
    {
      types: ['keyword', 'tag', 'deleted', 'important', 'atrule'],
      style: { color: SINTAXIS.palabra },
    },
    {
      types: ['function', 'function-variable', 'method', 'attr-name', 'selector'],
      style: { color: SINTAXIS.funcion },
    },
    {
      types: ['class-name', 'builtin', 'namespace', 'variable', 'symbol', 'property', 'console'],
      style: { color: SINTAXIS.objeto },
    },
    {
      types: ['operator', 'punctuation'],
      style: { color: SINTAXIS.signo },
    },
  ],
};

const EXT_A_LENGUAJE: Record<string, string> = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  tsx: 'tsx',
  py: 'python',
  rs: 'rust',
  rt: 'rust', // Rattle: sintaxis de Rust
  php: 'php',
  go: 'go',
  sql: 'sql',
  json: 'json',
  css: 'css',
  scss: 'css',
  html: 'markup',
  vue: 'markup',
  svelte: 'markup',
  xml: 'markup',
  svg: 'markup',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  kt: 'kotlin',
  swift: 'swift',
  yml: 'yaml',
  yaml: 'yaml',
  md: 'markdown',
};

/** Infere el lenguaje de Prism a partir del nombre de archivo (p. ej. "clamp.php" → "php"). */
export const lenguajeDeArchivo = (archivo?: string, porDefecto = 'javascript'): string => {
  if (!archivo) return porDefecto;
  const ext = archivo.split('.').pop()?.toLowerCase() ?? '';
  return EXT_A_LENGUAJE[ext] ?? porDefecto;
};

/** Resalta una línea de código con Prism usando el tema de la marca, sin envoltorios extra. */
export const LineaCodigo: React.FC<{ linea: string; lenguaje?: string }> = ({ linea, lenguaje = 'javascript' }) => {
  if (!linea) return null;
  const lang = Prism.languages[lenguaje] ? lenguaje : 'javascript';
  return (
    <Highlight theme={TEMA_DEVMORADO} code={linea} language={lang}>
      {({ tokens, getTokenProps }) => (
        <>
          {(tokens[0] ?? []).map((token, i) => {
            const props = getTokenProps({ token });
            // Resalta console y Math con el color de objeto; los tokens sin estilo explícito heredan SINTAXIS.texto
            const esObjetoGlobal = lang === 'javascript' && (token.content === 'console' || token.content === 'Math');
            const style = {
              color: SINTAXIS.texto,
              ...props.style,
              ...(esObjetoGlobal ? { color: SINTAXIS.objeto } : {}),
            };
            return (
              <span key={i} style={style}>
                {props.children}
              </span>
            );
          })}
        </>
      )}
    </Highlight>
  );
};
