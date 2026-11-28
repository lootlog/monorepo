import { Deferred, Effect } from "effect";

export const makeInFlight = <A, E>() => {
  const requests = new Map<string, Deferred.Deferred<A, E>>();

  return (key: string, effect: Effect.Effect<A, E>): Effect.Effect<A, E> =>
    Effect.uninterruptibleMask((restore) =>
      Effect.suspend(() => {
        const inFlight = requests.get(key);

        if (inFlight) return restore(Deferred.await(inFlight));

        const request = Deferred.makeUnsafe<A, E>();

        requests.set(key, request);

        return effect.pipe(
          Effect.onExit((exit) =>
            Effect.sync(() => {
              if (requests.get(key) === request) requests.delete(key);
            }).pipe(Effect.andThen(Deferred.done(request, exit))),
          ),
          Effect.forkDetach,
          Effect.andThen(restore(Deferred.await(request))),
        );
      }),
    );
};
