-- Metas, objetivos e missão do dia. Só acrescenta (tabela e colunas novas); pode rodar mais de uma vez.
-- Aplicar ANTES de publicar o app: o banco recusa os campos que ainda não existem.
begin;

create table if not exists public.objetivos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid(),
  area_id uuid references public.areas(id) on delete set null,
  nome text not null,
  ano integer not null,
  status text not null default 'ativo' check (status in ('ativo','concluido','encerrado')),
  ordem integer default 0,
  criado_em timestamptz default now()
);
alter table public.objetivos enable row level security;
drop policy if exists objetivos_own on public.objetivos;
create policy objetivos_own on public.objetivos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.objetivos to authenticated;

alter table public.metas
  add column if not exists objetivo_id uuid references public.objetivos(id) on delete set null,
  add column if not exists valor_inicial numeric not null default 0,
  add column if not exists tipo text not null default 'numero' check (tipo in ('numero','sim_nao')),
  add column if not exists status text not null default 'ativa' check (status in ('fila','ativa','batida','encerrada')),
  add column if not exists trimestres_chave integer[] not null default '{}' check (trimestres_chave <@ array[1,2,3,4]),
  add column if not exists mentor text;

alter table public.projetos
  add column if not exists meta_id uuid references public.metas(id) on delete set null;

alter table public.habitos
  add column if not exists meta_id uuid references public.metas(id) on delete set null,
  add column if not exists hora time,
  add column if not exists duracao_min integer check (duracao_min > 0),
  add column if not exists versao_minima text;

alter table public.tarefas
  add column if not exists meta_id uuid references public.metas(id) on delete set null,
  add column if not exists versao_minima text;

alter table public.dias
  add column if not exists missao_tipo text check (missao_tipo in ('tarefa','rotina')),
  add column if not exists missao_id uuid,
  add column if not exists missao_resultado text check (missao_resultado in ('completa','minima','nao_feita')),
  add column if not exists missao_motivo text check (missao_motivo in ('tempo','clareza','energia','sentido'));

update public.metas set status = 'batida' where concluida and status = 'ativa';

commit;
