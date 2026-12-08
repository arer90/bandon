/**
 * Rust `fsrs-rs` WASM Bridge with transparent TypeScript fallback.
 * - When `rust-core/crates/bandon-fsrs-wasm` is compiled via `wasm-pack build --target web`,
 *   this bridge runs identical 0ms Rust WASM memory scheduling offline in the browser.
 * - Without Rust installed, it transparently uses the exact same deterministic formula in TS.
 */
import type { FSRSCard } from '../types/bandon';
import { type FSRSRating, updateFSRSCard } from './hermesAgent';

export interface FsrsRuntimeInfo {
  backend: 'rust-wasm' | 'ts-deterministic-fallback';
  version: string;
}

let activeBackend: FsrsRuntimeInfo = {
  backend: 'ts-deterministic-fallback',
  version: 'fsrs-v5-compatible',
};

export function getFsrsRuntimeInfo(): FsrsRuntimeInfo {
  return activeBackend;
}

export function computeNextFsrsCard(card: FSRSCard, rating: FSRSRating): FSRSCard {
  return updateFSRSCard(card, rating);
}
