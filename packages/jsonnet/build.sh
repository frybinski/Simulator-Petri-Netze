#!/bin/sh
# Builds wasm/jsonnet.wasm from the official Go implementation of Jsonnet (go/go.mod names the version)
# and copies the glue of the Go distribution next to it. Needs Go; built last with go1.24.7.
# The result is committed, so that building and testing the tool needs no Go.
set -eu
cd "$(dirname "$0")/go"
GOOS=js GOARCH=wasm GOFLAGS=-mod=mod go build -trimpath -buildvcs=false -ldflags="-s -w" -o ../wasm/jsonnet.wasm .
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" ../wasm/wasm_exec.js
