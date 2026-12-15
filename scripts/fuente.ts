/**
 * Lee un enlace (artículo o repositorio de GitHub), guarda content/<slug>/fuente.json y escribe el guion con Claude.
 * Uso: tsx scripts/fuente.ts <url> [tema]        (lo usa el panel)
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, dirContenido, escribirJson, slugify } from './lib';
import { descargarImagenesNoticia, leerArticuloConMedios, leerRepoGithub } from './noticias';

async function main() {
  const [url, ...resto] = process.argv.slice(2);
  if (!/^https?:\/\//i.test(url ?? '')) throw new Error('El enlace debe empezar con http:// o https://');
  console.log(`  Leyendo ${url}`);
  const { titulo, texto, imagenesUrl, repoGithub } = await leerArticuloConMedios(url);
  const github = repoGithub ? await leerRepoGithub(repoGithub) : undefined;
  if (!texto && !github) throw new Error('No se pudo leer esa página (puede pedir sesión o bloquear robots). Prueba con otro enlace o escribe el tema.');
  const esRepo = new URL(url).hostname.replace(/^www\./, '') === 'github.com';
  const tema = resto.join(' ').trim() || (esRepo && github ? `${github.nombre.split('/').pop()}: ${github.descripcion}` : titulo);
  if (!tema) throw new Error('Esa página no trae título: escribe el tema.');
  const slug = slugify(tema);
  if (existsSync(path.join(dirContenido(slug), 'guion.json'))) throw new Error(`Ya existe un video con ese tema (${slug}).`);
  const imagenes = await descargarImagenesNoticia(imagenesUrl, slug, 3);
  console.log(`  Texto: ${texto ? `${texto.length} caracteres` : 'no disponible'}, imágenes: ${imagenes.length}`);
  const fuente = path.join(dirContenido(slug), 'fuente.json');
  escribirJson(fuente, {
    titulo: titulo ?? tema,
    medio: esRepo ? 'GitHub' : new URL(url).hostname.replace(/^www\./, ''),
    link: url,
    texto,
    ...(imagenes.length ? { imagenes } : {}),
    ...(github ? { github } : {}),
  });
  // Sin shell: el tema viene de una página ajena y no debe interpretarse como comando.
  execFileSync(
    process.execPath,
    [require.resolve('tsx/cli'), '--env-file-if-exists=.env', 'scripts/guion.ts', `--noticia=${path.relative(RAIZ, fuente)}`, tema.replace(/^-+/, '')],
    { stdio: 'inherit', cwd: RAIZ },
  );
}

main().catch((e) => {
  console.error('✖', e.message);
  process.exit(1);
});
