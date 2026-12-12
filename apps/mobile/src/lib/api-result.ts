/** The API answered without the data its contract promises. */
export class MissingDataError extends Error {
  constructor() {
    super("The server's answer had no data.");
  }
}

interface ApiResult<Data> {
  data?: Data;
  error?: unknown;
}

/** The answer's data, or the server's problem thrown so React Query shows it. */
export function dataOrThrow<Data>({ data, error }: ApiResult<Data>): Data {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
  if (error !== undefined) throw error;
  if (data === undefined) throw new MissingDataError();
  return data;
}
