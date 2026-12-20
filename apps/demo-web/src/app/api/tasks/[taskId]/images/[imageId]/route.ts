import type { ProcessedDocument, ProcessedImage } from '@heripo/model';
import type { NextRequest } from 'next/server';

import { existsSync, readFileSync } from 'fs';
import { NextResponse } from 'next/server';
import { dirname, extname, resolve } from 'path';

import type { Task } from '~/lib/db/repositories/task-repository';
import { getTaskByIdForSession } from '~/lib/db/repositories/task-repository';
import { readLedgerTaskOptions } from '~/lib/ledger/ledger-task-options';
import { paths } from '~/lib/paths';
import { getOrCreateSessionId } from '~/lib/session';
import {
  createValidationErrorResponse,
  imageRouteParamsSchema,
  parseRouteParams,
} from '~/lib/validations';

const MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.tiff': 'image/tiff',
  '.tif': 'image/tiff',
};

interface ImageOwner {
  task: Task;
  /** For a ledger task: the path its own document gives the image, which the source result must match. */
  ledgerPath?: string;
}

/**
 * The task whose processed result holds the images: the task itself, or for a ledger task the PDF processing
 * task it was made from, when this session can still read it. That is the task the ledger was made from, or
 * for an uploaded document the task its `reportId` names, since the demo gives a processed document its PDF
 * task's ID; a document from elsewhere has none, and its images are only what its paths say. A ledger image is
 * served only when the ledger's document gives it the same path as the source result, since a `reportId` or an
 * edited document could otherwise show another drawing under the same sequential image ID.
 */
function imageOwner(
  task: Task,
  imageId: string,
  sessionId: string,
): ImageOwner | null {
  if (task.kind !== 'ledger') return { task };
  const file = paths.task(task.id).inputJson;
  if (!existsSync(file)) return null;
  const document = JSON.parse(readFileSync(file, 'utf8')) as {
    reportId?: unknown;
    images?: { id?: unknown; path?: unknown }[];
  };
  const reportId =
    typeof document.reportId === 'string' &&
    document.reportId.startsWith('task_')
      ? document.reportId
      : undefined;
  const sourceTaskId = readLedgerTaskOptions(task.id)?.sourceTaskId ?? reportId;
  const source = sourceTaskId
    ? getTaskByIdForSession(sourceTaskId, sessionId)
    : null;
  const ledgerPath = document.images?.find((im) => im.id === imageId)?.path;
  return source?.kind === 'raw-data' && typeof ledgerPath === 'string'
    ? { task: source, ledgerPath }
    : null;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ taskId: string; imageId: string }> },
) {
  try {
    const sessionId = await getOrCreateSessionId();
    const rawParams = await params;

    const validation = parseRouteParams(rawParams, imageRouteParamsSchema);
    if (!validation.success) {
      return createValidationErrorResponse(validation.error);
    }

    const { taskId, imageId } = validation.data;
    const requested = getTaskByIdForSession(taskId, sessionId);

    if (!requested) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const owner = imageOwner(requested, imageId, sessionId);
    if (!owner) {
      return NextResponse.json(
        { error: 'This ledger has no source task with this image' },
        { status: 404 },
      );
    }
    const { task, ledgerPath } = owner;

    if (task.status !== 'completed') {
      return NextResponse.json(
        { error: 'Task is not completed yet', status: task.status },
        { status: 400 },
      );
    }

    if (!task.processedResultPath || !existsSync(task.processedResultPath)) {
      return NextResponse.json(
        { error: 'Result file not found' },
        { status: 404 },
      );
    }

    const resultJson = readFileSync(task.processedResultPath, 'utf8');
    const result = JSON.parse(resultJson) as ProcessedDocument;

    const image = result.images.find(
      (img: ProcessedImage) => img.id === imageId,
    );

    if (!image) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    // a ledger shows a source image only when its document names that very file
    if (ledgerPath !== undefined && ledgerPath !== image.path) {
      return NextResponse.json(
        { error: 'The ledger document does not match its source image' },
        { status: 404 },
      );
    }

    // Validate image path to prevent path traversal attacks
    const resolvedPath = resolve(image.path);
    const expectedDir = resolve(dirname(task.processedResultPath), 'images');
    if (!resolvedPath.startsWith(expectedDir + '/')) {
      return NextResponse.json(
        { error: 'Invalid image path' },
        { status: 403 },
      );
    }

    if (!existsSync(resolvedPath)) {
      return NextResponse.json(
        { error: 'Image file not found' },
        { status: 404 },
      );
    }

    const imageBuffer = readFileSync(resolvedPath);
    const ext = extname(image.path).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Error serving image:', error);
    return NextResponse.json(
      { error: 'Failed to serve image' },
      { status: 500 },
    );
  }
}
