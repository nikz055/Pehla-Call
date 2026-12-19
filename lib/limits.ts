import { clientAddress } from "./http";
import { hasModelKey } from "./ai/model";
import { spendAllowance } from "./store";

const CALLS_PER_ADDRESS = 150;

/** Counted by network address, because clearing cookies makes a new workspace. */
export async function allowAiCall(request: Request): Promise<void> {
  // A clone without a key is counted by the hosted app instead.
  if (hasModelKey()) await spendAllowance(`ai:${clientAddress(request)}`, CALLS_PER_ADDRESS);
}

const APPLICATIONS_PER_ADDRESS = 20;

export async function allowApplication(request: Request): Promise<void> {
  await spendAllowance(`apply:${clientAddress(request)}`, APPLICATIONS_PER_ADDRESS);
}
