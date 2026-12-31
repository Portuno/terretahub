# MCP y arquitectura del ecosistema — Terreta Hub

Terreta Hub (`terretahub.com`) es la red social de Valencia: perfil, gente y lo que pasa en la ciudad. No está afiliada ni es la misma entidad que Terreta Business Hub S.L.

Este documento describe los tres pilares del ecosistema, el servidor MCP, los contratos HTTP compartidos y la integración con Slop or Not (`slopornot.v4`).

Las migraciones se aplican a mano. Este repositorio no escribe en producción.

## Los 3 pilares

1. **Página web** — este repositorio. Vite + React + Supabase, desplegado en Vercel. Sigue leyendo Supabase en el cliente como hasta ahora.
2. **Aplicación móvil** — RRSS visual y jugable, en paralelo con Expo / React Native. Consume los mismos contratos `/api/v1` y, si hace falta, el MCP.
3. **Entorno agéntico (MCP)** — `POST /api/mcp`, Streamable HTTP + JSON-RPC. Expone tools y resources sobre datos ya publicados.

La lógica de lectura pública vive en `mcp/` y `contracts/`. La web puede seguir usando `lib/directoryApi.ts`; móvil y agentes usan `/api/v1` o `/api/mcp` para no duplicar reglas de visibilidad.

## Endpoints

| Superficie | Ruta | Auth |
|---|---|---|
| MCP | `POST /api/mcp` | Lecturas públicas. Sesión: `Authorization: Bearer <jwt Supabase>`. Ecosistema: `X-Terreta-Ecosystem-Key` o Bearer con `TERRETA_ECOSYSTEM_API_KEY`. |
| API v1 | `GET/POST /api/v1/...` | Igual frontera. CORS abierto para clientes móviles. |

Descubrimiento: `GET /api/v1`.

### API v1

- `GET /api/v1/feed` — Ágora en `feed.v1` (solo lectura)
- `GET /api/v1/actividad` — actividad reciente
- `GET /api/v1/blog` y `/blog/:slug` — artículos publicados
- `GET /api/v1/directorio/zonas` — rejilla 6×6
- `GET /api/v1/directorio/entidades` — filtros `texto`, `zona`, `zona_id`, `subzona_id`, `categoria`, `tipo`, `limite`
- `GET /api/v1/directorio/entidades/:id` — ficha publicada
- `GET /api/v1/directorio/eventos` y `/eventos/:id` — citas del directorio, sin inscripción
- `GET /api/v1/perfiles/:usuario` — perfil público, sin correo
- `GET /api/v1/nodos` — perfiles visibles + entidades publicadas
- `GET /api/v1/yo/progreso` — requiere JWT; Terris, zona y guardados propios
- `GET /api/v1/ecosistema/contrato` — `slopornot.v4` y `politica_agentes`
- `GET /api/v1/ecosistema/curados` y `/curados/:id`
- `POST /api/v1/ecosistema/curados` — alta o actualización; clave de ecosistema
- `GET /api/v1/ecosistema/corrientes` — `corrientes.v1`, temas anónimos de 7 días
- `GET /api/v1/onboarding/guias` y `/guias/:modelo` — Q&A de evento, proyecto o entidad
- `POST /api/v1/onboarding/evento|proyecto|entidad` — borrador oculto + Claim Link; clave de agente
- `GET /api/v1/onboarding/borrador/:token` — revisión humana del borrador
- `POST /api/v1/onboarding/reclamar` — solo con sesión humana; el agente no reclama

Las rutas de 1, 2 o más segmentos (`/api/v1/feed`, `/api/v1/directorio/zonas`, `/api/v1/perfiles/:usuario`, etc.) se resuelven con funciones `api/v1/[seg1]/...` y con el rewrite `/api/v1/:path*` → `/api/v1?path=:path*`. El catch-all `[...path]` no se usa: en este proyecto Vercel solo le dejaba un segmento. El atajo `GET /api/v1?path=directorio/eventos` se mantiene.

Cliente de referencia para la web: `lib/ecosystemApi.ts`. Tipos: `contracts/`.

## Catálogo MCP

Se mantienen las tools de lectura y las escrituras de quedadas/proyectos con `proposal_id`. No existe ninguna tool MCP para publicar, responder, editar ni escribir en el Ágora.

### Lecturas públicas nuevas

| Tool | Qué hace |
|---|---|
| `listar_zonas` | Zonas y subzonas de la rejilla 6×6 |
| `buscar_entidades` | Fichas `visibility = published` |
| `ver_entidad` | Ficha detallada; oculta `hidden` |
| `buscar_citas_directorio` | Citas publicadas, sin inscripción |
| `ver_cita_directorio` | Detalle de una cita publicada |
| `feed_agora` | Feed vertical `feed.v1` |
| `actividad_reciente` | Posts, quedadas, citas y fichas |
| `ver_perfil` | Perfil público |
| `listar_nodos` | Nodos de comunidad |
| `contrato_slopornot` | Esquema `slopornot.v4` |
| `listar_items_curados` | Ítems curados publicados |
| `ver_item_curado` | Un ítem curado |
| `listar_corrientes` | Corrientes anónimas `corrientes.v1` |
| `listar_articulos` | Artículos publicados del blog |
| `ver_articulo` | Un artículo publicado |
| `guia_alta_evento` | Q&A para alta de evento con slugs `cats` |
| `guia_alta_proyecto` | Q&A para alta de proyecto |
| `guia_alta_entidad` | Q&A para alta de entidad jurídica |
| `ver_borrador_alta` | Lee un borrador por token; no lo reclama |

### Lectura autenticada

| Tool | Qué hace |
|---|---|
| `progreso_territorial` | Zona, preferencias, guardados y Terris de la sesión |

### Escritura de ecosistema

| Tool | Qué hace |
|---|---|
| `registrar_item_curado` | Upsert de un ítem `slopornot.v4`. No usa sesión de usuario. |
| `enviar_alta_evento` | Borrador oculto de evento + Claim Link |
| `enviar_alta_proyecto` | Borrador oculto de proyecto + Claim Link |
| `enviar_alta_entidad` | Borrador oculto de entidad jurídica + Claim Link |

## Política de agentes: Ágora solo lectura

Los agentes externos (`POST /api/mcp` y `/api/v1`) leen todo lo público, incluido el Ágora. Pueden preparar altas de eventos, proyectos y entidades jurídicas. No pueden publicar, responder, editar ni escribir en el Ágora. Cualquier intento server-side se rechaza.

Toda alta agéntica queda `hidden` o en borrador y devuelve un Claim Link (`https://www.terretahub.com/reclamar/<token>`). La persona lo abre, inicia sesión y completa el alta. El agente nunca reclama. Perfil humano: `https://www.terretahub.com/p/<usuario>`. Entidad: `https://www.terretahub.com/directorio/<id>`.

### Resources

- `terreta://directorio/zonas`
- `terreta://directorio/rejilla`
- `terreta://eventos/semana`
- `terreta://agora/feed`
- `terreta://actividad/reciente`
- `terreta://ecosistema/slopornot`
- `terreta://ecosistema/curados`
- `terreta://ecosistema/corrientes`

## Visibilidad y datos privados

- Entidades y citas: siempre `visibility = published`. Una ficha `hidden` no sale ni en listados ni en detalle.
- Perfiles: hace falta `show_in_community = true` o un link in bio publicado. Nunca se devuelve el correo.
- Preferencias de directorio: el progreso territorial solo se lee con la sesión dueña.
- Zona del autor en el feed: vista `public_author_zones`, únicamente si `consent_personalization = true`.
- Terris: tablas `user_totes_wallet` y `user_totes_topic_completions`. Si no existen, `disponible = false`.

## Auth

1. **Anónimo** — lecturas públicas. RLS de Supabase con la anon key.
2. **Usuario** — JWT de Supabase en `Authorization: Bearer`. Escrituras de producto siguen el circuito propuesta → confirmación.
3. **Ecosistema** — `TERRETA_ECOSYSTEM_API_KEY`. El servidor usa `SUPABASE_SERVICE_ROLE_KEY` solo para escribir `ecosystem_curated_items`. Esa service role no se expone al cliente.

Nunca hardcodear secretos.

## Contrato con la app móvil

La app pide `GET /api/v1/feed` y pinta tarjetas verticales:

```json
{
  "formato": "feed.v1",
  "items": [
    {
      "id": "post-1",
      "tipo": "agora_post",
      "contenido": "Quedada en Ciutat Vella",
      "creado_en": "2026-12-20T10:00:00Z",
      "autor": { "id": "user-1", "nombre": "Ana", "usuario": "ana", "avatar": null },
      "zona": { "id": 1, "nombre": "Ciutat de València" },
      "categoria": "comunidad",
      "tags": ["comunidad"],
      "imagenes": ["https://example.com/foto.jpg"],
      "video": null,
      "enlace": null,
      "likes": 3,
      "dislikes": 1,
      "comentarios": 1,
      "ruta": "/agora/post/post-1"
    }
  ]
}
```

Directorio: `GET /api/v1/directorio/zonas` y `GET /api/v1/directorio/entidades?zona_id=1&categoria=arte`.

Progreso jugable: `GET /api/v1/yo/progreso` con el JWT de Supabase.

## Contrato con Slop or Not (`slopornot.v4`)

Score entero **1–12**, cuatro bandas:

| Banda | Score | Clave |
|---|---|---|
| 1 | 1–3 | `descartar` |
| 2 | 4–6 | `revisar` |
| 3 | 7–9 | `apto` |
| 4 | 10–12 | `destacar` |

Acciones: `descartar`, `revisar`, `publicar`, `destacar`, `vincular`.

Destinos: `agora_post`, `directory_entity`, `directory_event`, `profile`, `external`.

Ejemplo de alta:

```http
POST /api/v1/ecosistema/curados
X-Terreta-Ecosystem-Key: <TERRETA_ECOSYSTEM_API_KEY>
Content-Type: application/json

{
  "id": "son-184",
  "score": 11,
  "banda": 4,
  "accion": "destacar",
  "comentario": "Encaja con la comunidad de Ciutat Vella",
  "tags": ["agora", "cultura"],
  "fuente": "slopornot",
  "target_type": "agora_post",
  "target_id": "post-1"
}
```

La banda, si viene, tiene que coincidir con el score. Un destino distinto de `external` exige `target_id`.

Consulta: `GET /api/v1/ecosistema/curados?target_type=agora_post&target_id=post-1`.

## Ejemplo JSON-RPC

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "buscar_entidades",
    "arguments": { "zona_id": 1, "categoria": "tecnologia", "limite": 10 }
  }
}
```

## Variables de entorno

| Variable | Uso |
|---|---|
| `SUPABASE_URL` o `VITE_SUPABASE_URL` | Proyecto Supabase |
| `SUPABASE_ANON_KEY` o `VITE_SUPABASE_ANON_KEY` | Lecturas con RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo escritura de ítems curados |
| `TERRETA_ECOSYSTEM_API_KEY` | Clave compartida con Slop or Not y otros nodos del ecosistema |
| `TERRETA_AGENT_API_KEY` | Clave opcional de agentes para altas guiadas; si falta, vale la de ecosistema |

## Contrato de corrientes (`corrientes.v1`)

`GET /api/v1/ecosistema/corrientes` y la tool `listar_corrientes` devuelven temas de los últimos 7 días: nombre, peso 1–12 (`slopornot.v4`), si sube o baja, y cuántas personas votaron. Solo cuentan quienes encendieron «Sumar mis votos a las corrientes». Un tema aparece con al menos 5 personas distintas. Sin usuarios, sin textos y sin enlaces. Si no hay nada, lista vacía y código 200.

## Migración pendiente antes de mergear a producción

Aplicar a mano, en el SQL Editor, en este orden:

1. `supabase/migrations/20261227_ecosystem_mcp.sql`
2. `supabase/migrations/20261230_agent_onboarding.sql`
3. `supabase/migrations/20261231_criba_corrientes.sql`

Crea la vista `public_author_zones` y la tabla `ecosystem_curated_items` con RLS de lectura pública de filas `published`. Las escrituras quedan revocadas para `anon` y `authenticated`.

Hasta aplicar esa migración, las lecturas de curados devuelven lista vacía y un aviso; el feed sigue funcionando y, si falta la vista, intenta `user_directory_prefs` (sujeto a RLS).

## Comprobación local

```bash
npm run typecheck
npm test
npm run build
```

`npm run typecheck` cubre `api/`, `mcp/`, `contracts/` y los tests del MCP. El `tsc` del frontend histórico sigue teniendo errores ajenos a este bloque.
