import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

interface SolverModule {
  readonly solveValueTable: () => Float64Array;
}

function isSolverModule(value: unknown): value is SolverModule {
  return (
    typeof value === 'object' &&
    value !== null &&
    'solveValueTable' in value &&
    typeof value.solveValueTable === 'function'
  );
}

async function generateEvTable(): Promise<void> {
  const startedAt = performance.now();
  const server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  });

  let values: Float64Array;
  try {
    const loaded: unknown = await server.ssrLoadModule('/src/engine/solver/dp.ts');
    if (!isSolverModule(loaded)) {
      throw new Error('Failed to load solveValueTable() from /src/engine/solver/dp.ts');
    }
    values = loaded.solveValueTable();
  } finally {
    await server.close();
  }

  if (values.length !== 4096) {
    throw new Error(`Expected 4096 DP values, received ${values.length}.`);
  }
  if (values[4095] !== 0) {
    throw new Error(`Expected terminal value V[4095] === 0, received ${String(values[4095])}.`);
  }

  const payload = {
    version: 1,
    ruleset: 'chaser-v1',
    length: 4096,
    initialEv: values[0] ?? 0,
    values: Array.from(values),
  };

  const outputUrl = new URL('../src/engine/solver/precomputedEvTable.json', import.meta.url);
  await writeFile(outputUrl, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  const elapsedMs = performance.now() - startedAt;
  console.log(
    `Generated precomputedEvTable.json | length=${payload.length} | initialEv=${payload.initialEv.toFixed(6)} | elapsedMs=${elapsedMs.toFixed(1)}`,
  );
}

await generateEvTable();
