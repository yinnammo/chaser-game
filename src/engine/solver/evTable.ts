import rawTable from './precomputedEvTable.json';
import { SCORECARD_STATE_COUNT, TERMINAL_MASK } from './dp';

interface PrecomputedEvTableJson {
  readonly version: number;
  readonly ruleset: string;
  readonly length: number;
  readonly initialEv: number;
  readonly values: readonly number[];
}

function loadPrecomputedEvTable(data: PrecomputedEvTableJson): Float64Array {
  if (data.version !== 1) {
    throw new Error(`Unsupported EV table version: ${data.version}`);
  }
  if (data.ruleset !== 'chaser-v1') {
    throw new Error(`Unsupported EV table ruleset: ${data.ruleset}`);
  }
  if (data.length !== SCORECARD_STATE_COUNT || data.values.length !== SCORECARD_STATE_COUNT) {
    throw new Error(
      `Invalid EV table length: metadata=${data.length}, values=${data.values.length}.`,
    );
  }
  const table = Float64Array.from(data.values);
  if (table[TERMINAL_MASK] !== 0) {
    throw new Error(
      `Invalid terminal value V[${TERMINAL_MASK}] = ${String(table[TERMINAL_MASK])}.`,
    );
  }
  return table;
}

export const PRECOMPUTED_EV_TABLE: Float64Array = loadPrecomputedEvTable(rawTable);
