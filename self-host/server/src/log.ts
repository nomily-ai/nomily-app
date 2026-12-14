const level = process.env.LOG_LEVEL ?? 'info';
const order = ['debug', 'info', 'warning', 'error'] as const;

function emit(levelName: (typeof order)[number], scope: string, message: string, fields: Record<string, unknown> = {}): void {
  if (order.indexOf(levelName) < order.indexOf(level as (typeof order)[number])) return;
  const line = JSON.stringify({ at: new Date().toISOString(), level: levelName, scope, message, ...fields });
  process.stdout.write(`${line}\n`);
}

export const log = {
  debug: (scope: string, message: string, fields?: Record<string, unknown>) => emit('debug', scope, message, fields),
  info: (scope: string, message: string, fields?: Record<string, unknown>) => emit('info', scope, message, fields),
  warning: (scope: string, message: string, fields?: Record<string, unknown>) => emit('warning', scope, message, fields),
  error: (scope: string, message: string, fields?: Record<string, unknown>) => emit('error', scope, message, fields),
};
