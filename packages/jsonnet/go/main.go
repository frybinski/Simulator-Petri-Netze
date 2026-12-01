//go:build js && wasm

// A synchronous entry to the official Go implementation of Jsonnet: the caller gets the result of the
// call itself, not a promise. `jsonnet_evaluate(code)` returns [json, ""] or ["", error].
package main

import (
	"syscall/js"

	"github.com/google/go-jsonnet"
)

func main() {
	js.Global().Set("jsonnet_evaluate", js.FuncOf(func(this js.Value, p []js.Value) interface{} {
		result, err := jsonnet.MakeVM().EvaluateAnonymousSnippet("inscription", p[0].String())
		if err != nil {
			return []interface{}{"", err.Error()}
		}
		return []interface{}{result, ""}
	}))
	select {}
}
