import { Parser } from "json2csv";
import type { Response } from "express";

export const exportToCsv = (
  res: Response,
  fileName: string,
  fields: string[],
  data: any[],
) => {
  try {
    const json2csvParser = new Parser({ fields });
    const csv = json2csvParser.parse(data);

    res.header("Content-Type", "text/csv");
    res.attachment(fileName);
    return res.status(200).send(csv);
  } catch (error) {
    console.error("CSV Export Error:", error);
    return res
      .status(500)
      .json({ status: "error", message: "Failed to generate export" });
  }
};
