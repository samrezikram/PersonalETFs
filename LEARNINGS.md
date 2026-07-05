# RxJS + WebSocket Learnings

## Step 0 - Alpha Project Patterns

The reference alpha project uses RxJS as an app-level service layer, not only as a screen-local utility.

- RxJS appears in service files and UI state files through `Observable`, `BehaviorSubject`, `ReplaySubject`, `Subject`, `combineLatest`, `merge`, `switchMap`, `filter`, `map`, `distinctUntilChanged`, `throttleTime`, `catchError`, `retry`, `finalize`, and `withLatestFrom`.
- React bridging is commonly done through `@react-rxjs/core` helpers such as `state(...)`, `bind(...)`, and `shareLatest()`, with `@react-rxjs/utils` `createSignal()` used for imperative UI events that become streams.
- WebSocket setup is abstracted behind `createWebSocketConnection(...)`, which owns the native `WebSocket`, exposes `messages` and `status` observables, removes listeners on close/error, and can auto-reconnect.
- DMA equities wraps that low-level connection in `createDMAEquitiesGatewayConnection(...)`. It parses inbound JSON once, tracks authentication with a `BehaviorSubject`, exposes `status$` and authenticated streams with `distinctUntilChanged`, and sends unsubscribe messages from `finalize(...)`.
- Reconnect/error handling is mostly service-level. The socket connection has `autoReconnect`, while DMA service streams use retry behavior that waits for authentication to return before resubscribing.
- UI components generally consume hooks created from streams rather than manually subscribing in each component. Where streams are parameterized, alpha uses `state((symbol) => streamForSymbol)` and then `bind(...)` to expose hooks.
- Naming conventions worth carrying over: service-level files own streams, stream names end in `$`, setters/signals are explicit, and UI-facing hooks are named `use...`.

This demo mirrors those ideas in simplified form: a socket service emits parsed messages and connection state, a price stream service owns `BehaviorSubject` state, and React screens consume streams through a small `useObservable(...)` hook instead of adding `@react-rxjs/core`.

## Day 1 - Baseline

- Built a minimal local WebSocket/REST price server and a tiny web portal for manual price updates.
- Added React Navigation with Home, Detail, and Settings screens.
- Kept a plain native `WebSocket` helper available so the raw callback API can be compared with the RxJS version.

## Day 2 - Observables and Subjects

- Added `src/rx/socket.ts`, which wraps a native WebSocket in hot shared RxJS streams.
- Included a cold socket factory example to demonstrate the duplicate-connection bug caused by subscribing to an unshared observable.
- The shared stream uses `share()`/`shareReplay(1)` style behavior so screens and services consume one socket connection.

## Day 3 - Service Layer

- Added `src/rx/priceStreams.ts`, mirroring alpha's service-layer pattern with stream names ending in `$`.
- Cold start fetches `GET /prices`, seeds a `BehaviorSubject<Record<symbol, PriceState>>`, then live socket deltas update the same store.
- Added `useObservable(...)` as the React bridge, equivalent in purpose to alpha's `bind(...)` hooks.

## Day 4 - Operators

- Used `map` and `filter` to parse and narrow raw events.
- Used `distinctUntilChanged` to skip no-op price emissions.
- Used `auditTime` to cap UI updates when rapid web-portal changes arrive.

## Day 5 - Aggregation

- Home consumes a combined symbol list stream derived from the price dictionary.
- Detail uses `scan` to keep a rolling last-20-ticks history for the selected symbol.
- `scan` emits accumulated state on every live event; unlike `reduce`, it does not wait for stream completion, which is why it fits market-data style streams.

## Day 6 - Resilience

- Socket reconnect uses a capped exponential backoff and exposes `connectionState$`.
- The app surfaces connection state visibly so server restarts can be tested without relying only on logs.

## Day 7 - Consolidation

- The demo matches alpha's broad architecture: isolate WebSocket mechanics, expose domain streams from services, and keep React rendering bridged through hooks.
- Simplifications: no auth, no backend gateway protocol, no `@react-rxjs/core`, and one in-memory price dictionary instead of many production services.
- Still worth studying in alpha: authenticated resubscription, `state(...)` caching semantics for parameterized streams, and how service retries interact with app foreground/background state.
