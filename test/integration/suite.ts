import { run as checkActivation } from './activation.test';
import { checkFileDecorations } from './decoration.test';
import { checkSourceRanges } from './ranges.test';
import { checkNativeOutline } from './outline.test';
import { checkUnsavedOutlineEdits } from './outlineEdits.test';
import { checkOutlineRecovery, checkXmlIsolation } from './outlineRecovery.test';

export async function run(): Promise<void> {
  await checkActivation();
  await checkFileDecorations();
  await checkSourceRanges();
  await checkNativeOutline();
  await checkUnsavedOutlineEdits();
  await checkOutlineRecovery();
  await checkXmlIsolation();
}
