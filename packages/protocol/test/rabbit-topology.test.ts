import { describe, expect, test } from "bun:test";
import {
  consumerRoute,
  RabbitExchange,
  RabbitRoutingKey,
  type ConsumerFailure,
  type ConsumerRoute,
  type FailurePolicy,
} from "../src/rabbit/topology.ts";

const failureDestinations = (route: ConsumerRoute) => {
  const policy = route.failurePolicy;

  const published: string[][] = [];

  if (policy.strategy === "retry")
    published.push([RabbitExchange.RETRY, policy.retryRoutingKey]);

  if (policy.strategy === "retry" || policy.strategy === "dead-letter")
    published.push([RabbitExchange.DEAD_LETTER, policy.deadLetterRoutingKey]);

  const brokerDeadLettered = route.queues.flatMap((queue) =>
    queue.deadLetterExchange && queue.deadLetterRoutingKey
      ? [[queue.deadLetterExchange, queue.deadLetterRoutingKey]]
      : [],
  );

  return [...published, ...brokerDeadLettered];
};

describe("canonical RabbitMQ topology", () => {
  test("keeps the deployed exchange names", () => {
    expect(RabbitExchange).toEqual({
      DEFAULT: "default",
      RETRY: "retry",
      DEAD_LETTER: "dlx",
    });
  });

  test.each<[ConsumerFailure, FailurePolicy["strategy"], number]>([
    ["retry", "retry", 4],
    ["broker-retry", "nack", 2],
    ["dead-letter", "dead-letter", 1],
    ["requeue", "requeue", 0],
    ["nack", "nack", 0],
  ])(
    "routes %s failures to the expected bound destinations",
    (failure, strategy, count) => {
      const route = consumerRoute(
        "gateway-guilds-loots-create",
        RabbitRoutingKey.GUILDS_LOOTS_CREATE,
        { failure },
      );

      const bound = new Set(
        route.queues.map((queue) => `${queue.exchange} ${queue.routingKey}`),
      );

      const destinations = failureDestinations(route);
      expect(route.failurePolicy.strategy).toBe(strategy);
      expect(destinations).toHaveLength(count);

      for (const [exchange, routingKey] of destinations) {
        expect(bound).toContain(`${exchange} ${routingKey}`);
      }
    },
  );
});
