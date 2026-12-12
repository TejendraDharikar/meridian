import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPageRequest } from "../http/pagination.js";
import { readOptionalQueryString, readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { TransactionType } from "../repositories/transaction.repository.js";
import type { TransactionService } from "../services/transaction.service.js";
import { toTransactionResponse } from "./transaction-response.js";

const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;
const TRANSACTION_TYPES: readonly TransactionType[] = ["EXPENSE", "INCOME"];

type Handler = (req: Request, res: Response) => Promise<void>;

export interface TransactionController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
}

function readTypeFilter(req: Request): TransactionType | undefined {
  const type = readOptionalQueryString(req, "type");
  return TRANSACTION_TYPES.find((known) => known === type);
}

export function createTransactionController(service: TransactionService): TransactionController {
  return {
    list: async (req, res) => {
      const page = await service.list(getAuthenticatedUserId(req), {
        from: readOptionalQueryString(req, "from"),
        to: readOptionalQueryString(req, "to"),
        type: readTypeFilter(req),
        categoryId: readOptionalQueryString(req, "categoryId"),
        ...readPageRequest(req),
      });
      const body: Schemas["TransactionPage"] = {
        items: page.items.map(toTransactionResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createTransaction">(req);
      const { record, isNew } = await service.create(getAuthenticatedUserId(req), input);
      // 200 tells a retrying device its earlier save went through (ADR 0025).
      res.status(isNew ? HTTP_CREATED : HTTP_OK).json(toTransactionResponse(record));
    },

    update: async (req, res) => {
      const input = getContractBody<"updateTransaction">(req);
      const transaction = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, "transactionId"),
        input,
      );
      res.json(toTransactionResponse(transaction));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "transactionId"));
      res.status(HTTP_NO_CONTENT).end();
    },
  };
}
