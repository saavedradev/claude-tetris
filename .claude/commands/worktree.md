---
description: Crea un git worktree aislado en .trees/<nombre> y ejecuta el requerimiento dentro de él
argument-hint: <requerimiento>
---

Requerimiento del usuario:

$ARGUMENTS

Sigue estos pasos en orden.

## 1. Validar el requerimiento

Si el requerimiento está vacío, pregunta al usuario qué quiere implementar y detente ahí. No crees ningún worktree sin requerimiento.

## 2. Determinar el nombre

Deriva un nombre corto en kebab-case (3 a 5 palabras, solo `a-z`, `0-9` y `-`) a partir del requerimiento. Prefijo según el tipo de cambio:

- `feat-` para funcionalidades nuevas (ej. `feat-menu-pausa`)
- `fix-` para correcciones de bugs (ej. `fix-rotacion-pared`)
- `refactor-`, `docs-`, `style-` o `chore-` según corresponda

El nombre se usa como carpeta y como rama.

## 3. Crear el worktree

Desde la raíz del repositorio principal:

```bash
mkdir -p .trees
git worktree add .trees/<nombre> -b <nombre>
```

Si la rama o la carpeta ya existen, agrega un sufijo numérico (`-2`, `-3`, …) y vuelve a intentar. No borres ni reutilices worktrees existentes sin preguntar.

## 4. Trabajar de forma aislada

A partir de este momento, todo el trabajo del requerimiento ocurre dentro de `.trees/<nombre>`:

- Usa rutas absolutas dentro de `.trees/<nombre>` para leer y editar archivos. No modifiques archivos del worktree principal.
- Ejecuta los comandos `git` desde `.trees/<nombre>` para que operen sobre la rama del worktree.
- Lee `CLAUDE.md` del worktree antes de empezar, si existe.
- Haz los cambios, verifícalos según las instrucciones del proyecto y confirma (commit) en la rama del worktree cuando corresponda.

## 5. Informar al terminar

Indica:

- Ruta del worktree (`.trees/<nombre>`) y nombre de la rama.
- Qué se cambió y cómo se verificó (incluye fallos si los hubo).
- Cómo retomarlo: `cd .trees/<nombre>`.
- Cómo eliminarlo cuando termine: `git worktree remove .trees/<nombre>` (y `git branch -d <nombre>` si ya se fusionó).
