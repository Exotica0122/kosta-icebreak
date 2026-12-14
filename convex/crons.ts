import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("delete rooms older than 3 days", { hours: 6 }, internal.rooms.cleanupOld, {});

export default crons;
