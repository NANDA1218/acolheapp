#!/usr/bin/env bash
# Sobe um PostgreSQL + PostgREST (o mesmo motor do Supabase) com o banco do
# projeto e usuárias de teste. Precisa do Docker aberto. Rode no Git Bash:
#   bash testes/preparar-banco.sh
set -e
cd "$(dirname "$0")"
INIT="$(pwd)/.init"
rm -rf "$INIT" && mkdir -p "$INIT"
cp banco-falso-supabase.sql   "$INIT/00.sql"
cp "${BANCO_SQL:-../banco/1-criar-banco.sql}" "$INIT/01.sql"
cp ../banco/2-conteudos-iniciais.sql "$INIT/02.sql"
cp usuarias-de-teste.sql      "$INIT/03.sql"

docker rm -f pg-teste rest-teste >/dev/null 2>&1 || true
docker network create rede-teste >/dev/null 2>&1 || true
MSYS_NO_PATHCONV=1 docker run -d --name pg-teste --network rede-teste \
  -e POSTGRES_PASSWORD=pg -v "$INIT:/docker-entrypoint-initdb.d" postgres:16 >/dev/null

for i in $(seq 1 90); do
  if docker logs pg-teste 2>&1 | grep -q "ERROR"; then docker logs pg-teste 2>&1 | grep -A3 ERROR; exit 1; fi
  docker logs pg-teste 2>&1 | grep -q "init process complete" && break
  sleep 1
done
sleep 3

docker run -d --name rest-teste --network rede-teste -p 3333:3000 \
  -e PGRST_DB_URI="postgres://authenticator:senha@pg-teste:5432/postgres" \
  -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon \
  -e PGRST_JWT_SECRET='segredo-de-teste-com-mais-de-32-caracteres!!' \
  postgrest/postgrest:v12.2.3 >/dev/null

for i in $(seq 1 30); do curl -s -o /dev/null http://localhost:3333/ && echo "Banco de teste pronto em http://localhost:3333" && exit 0; sleep 1; done
echo "A API não respondeu"; exit 1
