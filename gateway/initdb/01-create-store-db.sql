#!/bin/bash
# Creates the store's separate database (used by store/server).
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "postgres" <<-EOSQL
    CREATE DATABASE store_db;
EOSQL