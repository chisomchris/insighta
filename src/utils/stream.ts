import { format } from '@fast-csv/format';
import { Response } from 'express';

export const streamCsv = async (
  res: Response,
  filename: string,
  fields: string[],
  fetchBatch: (cursor?: any) => Promise<any[]>,
) => {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const csvStream = format({ headers: fields });
  csvStream.pipe(res);

  let cursor: any = undefined;

  while (true) {
    const rows = await fetchBatch(cursor);

    if (!rows.length) break;

    for (const row of rows) {
      csvStream.write(row);
    }

    // ✅ move cursor forward safely
    cursor = rows[rows.length - 1].id;

    if (rows.length < 1000) break;
  }

  csvStream.end();
};
