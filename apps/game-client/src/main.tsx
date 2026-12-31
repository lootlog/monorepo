import { bootstrapGameClient } from "./bootstrap";
import { startUserscript } from "./lib/margonem-runtime/early-capture";

startUserscript(bootstrapGameClient);
