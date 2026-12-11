/* tslint:disable */
/* eslint-disable */
/**
 * The `ReadableStreamType` enum.
 *
 * *This API requires the following crate features to be activated: `ReadableStreamType`*
 */

export type ReadableStreamType = "bytes";

export function ContactFormIsland_4296486900834148216(el: HTMLElement): void;

export function CopyEmail_10367761863829618354(el: HTMLElement): void;

export function DrawerHeader_12392713580244103433(el: HTMLElement): void;

export function ExplorerForm_2430919712704665325(el: HTMLElement): void;

export class IntoUnderlyingByteSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableByteStreamController): Promise<any>;
    start(controller: ReadableByteStreamController): void;
    readonly autoAllocateChunkSize: number;
    readonly type: ReadableStreamType;
}

export class IntoUnderlyingSink {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    abort(reason: any): Promise<any>;
    close(): Promise<any>;
    write(chunk: any): Promise<any>;
}

export class IntoUnderlyingSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableStreamDefaultController): Promise<any>;
}

export function LangLinks_17211654211485074689(el: HTMLElement): void;

export function PrintButton_15746280450150082464(el: HTMLElement): void;

export function RetryButton_3494662892305045624(el: HTMLElement): void;

export function ThemeSwitch_6588994311486531450(el: HTMLElement): void;

export function hydrate(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly ContactFormIsland_4296486900834148216: (a: any) => void;
    readonly CopyEmail_10367761863829618354: (a: any) => void;
    readonly DrawerHeader_12392713580244103433: (a: any) => void;
    readonly ExplorerForm_2430919712704665325: (a: any) => void;
    readonly LangLinks_17211654211485074689: (a: any) => void;
    readonly PrintButton_15746280450150082464: (a: any) => void;
    readonly RetryButton_3494662892305045624: (a: any) => void;
    readonly ThemeSwitch_6588994311486531450: (a: any) => void;
    readonly __wbg_intounderlyingbytesource_free: (a: number, b: number) => void;
    readonly __wbg_intounderlyingsink_free: (a: number, b: number) => void;
    readonly __wbg_intounderlyingsource_free: (a: number, b: number) => void;
    readonly hydrate: () => void;
    readonly intounderlyingbytesource_autoAllocateChunkSize: (a: number) => number;
    readonly intounderlyingbytesource_cancel: (a: number) => void;
    readonly intounderlyingbytesource_pull: (a: number, b: any) => any;
    readonly intounderlyingbytesource_start: (a: number, b: any) => void;
    readonly intounderlyingbytesource_type: (a: number) => number;
    readonly intounderlyingsink_abort: (a: number, b: any) => any;
    readonly intounderlyingsink_close: (a: number) => any;
    readonly intounderlyingsink_write: (a: number, b: any) => any;
    readonly intounderlyingsource_cancel: (a: number) => void;
    readonly intounderlyingsource_pull: (a: number, b: any) => any;
    readonly __wasm_bindgen_func_elem_6745: (a: number, b: number, c: number, d: any) => void;
    readonly __wasm_bindgen_func_elem_6747: (a: number, b: number, c: any, d: any) => void;
    readonly __wasm_bindgen_func_elem_4423: (a: number, b: number, c: any) => void;
    readonly __wasm_bindgen_func_elem_4423_22: (a: number, b: number, c: any) => void;
    readonly __wasm_bindgen_func_elem_3048: (a: number, b: number) => void;
    readonly __wasm_bindgen_func_elem_4259: (a: number, b: number) => void;
    readonly __wasm_bindgen_func_elem_4422: (a: number, b: number) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_export5: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_export6: (a: number, b: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export7: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
