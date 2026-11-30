-- Uso público del MCP: cuántas veces se llamó cada herramienta por día, con errores y
-- cuántas con sesión. Sólo conteos: nunca usuarios ni argumentos, así que se puede leer
-- sin sesión. La usa la herramienta uso_del_mcp (y Panteón, que la muestra).
-- Aplicar a mano, después de 20261114_mcp_read.sql.

create or replace function public.mcp_uso_publico(dias integer default 30)
returns table (dia date, tool text, llamadas bigint, errores bigint, con_sesion bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    (a.created_at at time zone 'Europe/Madrid')::date as dia,
    a.tool,
    count(*) as llamadas,
    count(*) filter (where a.result ? 'error') as errores,
    count(*) filter (where a.user_id is not null) as con_sesion
  from public.mcp_audit a
  where a.created_at >= now() - make_interval(days => least(greatest(coalesce(dias, 30), 1), 90))
  group by 1, 2
  order by 1 desc, 3 desc;
$$;

revoke all on function public.mcp_uso_publico(integer) from public;
grant execute on function public.mcp_uso_publico(integer) to anon, authenticated;
