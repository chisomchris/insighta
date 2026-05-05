export const sendSuccess = (
  res: any,
  data: any,
  status = 200,
  message?: string,
) => {
  let response: any = {
    status: "success",
    data,
  };
  if (message) {
    response = { message, ...response };
  }
  return res.status(status).json(response);
};

export const sendPaginatedResponse = (
  res: any,
  data: any[],
  options: {
    page: number;
    limit: number;
    total: number;
    req: any;
  },
  status = 200,
) => {
  const { page, limit, total, req } = options;
  const total_pages = Math.ceil(total / limit);

  const buildUrl = (p: number) => {
    const url = new URL(
      req.protocol + "://" + req.get("host") + req.baseUrl + req.path,
    );

    const params = {
      ...req.query,
      page: p.toString(),
      limit: limit.toString(),
    };

    Object.keys(params).forEach((key) =>
      url.searchParams.append(key, params[key]),
    );

    return url.pathname + url.search;
  };

  return res.status(status).json({
    status: "success",
    page,
    limit,
    total,
    total_pages,
    links: {
      self: buildUrl(page),
      next: page < total_pages ? buildUrl(page + 1) : null,
      prev: page > 1 ? buildUrl(page - 1) : null,
    },
    data,
  });
};

export const sendError = (res: any, message: string, status = 500) => {
  return res.status(status).json({
    status: "error",
    message,
  });
};
