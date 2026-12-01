// The glue of the Go distribution: it defines the global `Go` that runs a program compiled to WebAssembly.
import '../wasm/wasm_exec.js';

/** Evaluates a Jsonnet expression to a JSON value. Throws with the message of Jsonnet if it fails. */
export type Jsonnet = (code: string) => unknown;

// What this package uses of WebAssembly and of the glue. Declared here: the core packages are checked
// without the types of the DOM and of Node (R-2).
declare const WebAssembly: {
  instantiate(bytes: ArrayBuffer | ArrayBufferView, imports: object): Promise<{ instance: object }>;
};
declare const Go: new () => { importObject: object; run(instance: object): Promise<void> };
/** Set by the program in `go/main.go`: the result as JSON text, or the error. */
declare function jsonnet_evaluate(code: string): [json: string, error: string];

let started: Promise<Jsonnet> | undefined;

/**
 * Starts the official Go implementation of Jsonnet, compiled to WebAssembly by `build.sh`, from the bytes
 * of `wasm/jsonnet.wasm`. The caller brings the bytes, so this package needs neither the DOM nor Node.
 * Starting takes time once; after that an expression is evaluated at once, without a promise. The
 * program is started once however often this is called.
 */
export function loadJsonnet(wasm: ArrayBuffer | ArrayBufferView): Promise<Jsonnet> {
  started ??= (async () => {
    const go = new Go();
    const { instance } = await WebAssembly.instantiate(wasm, go.importObject);
    // The program never ends: it stays to answer calls.
    void go.run(instance);
    return (code: string) => {
      const [json, error] = jsonnet_evaluate(code);
      if (error) throw new Error(error.trimEnd());
      return JSON.parse(json);
    };
  })();
  return started;
}
