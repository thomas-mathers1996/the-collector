/**
 * Closes every `switch` over an action, event or effect union (see CLAUDE.md,
 * "Engine contract"). If a new union member is added and a switch does not
 * handle it, the call fails to type-check; if it is reached at runtime anyway,
 * it throws.
 */
export function assertNever(value: never, context = 'value'): never {
  throw new Error(`Unhandled ${context}: ${JSON.stringify(value)}`);
}
