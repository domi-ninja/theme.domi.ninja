#!/bin/sh
set -eu

node /app/deploy/init-db.mjs
exec node /app/server.js
