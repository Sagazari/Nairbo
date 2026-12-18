-- Execute este arquivo no SQL Editor do projeto Supabase da Nairbo.
-- O servidor usa somente a chave service_role; ela nunca deve ir para o navegador.
create table if not exists public.nairbo_documents (
  path text primary key,
  content jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists nairbo_documents_updated_at_idx
  on public.nairbo_documents (updated_at desc);

alter table public.nairbo_documents enable row level security;

-- Bloqueia acesso direto por chaves públicas. O backend usa service_role, que ignora RLS.
revoke all on table public.nairbo_documents from anon, authenticated;
grant all on table public.nairbo_documents to service_role;
