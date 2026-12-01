import type { Repositories } from "../repositories";
import { memoryLoginAttempts } from "./login-attempts";
import { memoryMicroTrips } from "./micro-trips";
import { memoryTrips } from "./trips";
import { memoryUsers } from "./users";

export function createMemoryRepositories(): Repositories {
  return {
    users: memoryUsers,
    trips: memoryTrips,
    microTrips: memoryMicroTrips,
    loginAttempts: memoryLoginAttempts,
  };
}
