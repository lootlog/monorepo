import { GenericContainer, type StartedTestContainer } from "testcontainers";

export const startTestBroker = () =>
  new GenericContainer("rabbitmq:4.4.0-alpine")
    .withExposedPorts(5672)
    .withStartupTimeout(120_000)
    .start();

export const brokerUri = (broker: StartedTestContainer) =>
  `amqp://${broker.getHost()}:${broker.getMappedPort(5672)}`;
