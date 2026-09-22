import { cronJobs } from "convex/server";
import { internal } from "./_generated/api.js";

const crons = cronJobs();
crons.interval(
  "dispatch due watch checks",
  { hours: 1 },
  internal.check.checkDueWatches,
  {},
);
export default crons;
