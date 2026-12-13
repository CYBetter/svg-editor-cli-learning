import { run as checkActivation } from './activation.test';
import { checkFileDecorations } from './decoration.test';

export async function run(): Promise<void> {
  await checkActivation();
  await checkFileDecorations();
}
