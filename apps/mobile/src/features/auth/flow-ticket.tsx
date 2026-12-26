import { createContext, use, useState, type ReactNode } from "react";

interface FlowTicket {
  ticket: string | undefined;
  setTicket: (ticket: string) => void;
}

const FlowTicketContext = createContext<FlowTicket | undefined>(undefined);

/**
 * Holds the single-use ticket from a flow's code step for its password step. It lives only in
 * memory, for as long as the flow's screens are open: a ticket is valid for 15 minutes, so it is
 * never written to storage, and a closed app simply starts the flow again.
 */
export function FlowTicketProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [ticket, setTicket] = useState<string | undefined>();
  return <FlowTicketContext value={{ ticket, setTicket }}>{children}</FlowTicketContext>;
}

export function useFlowTicket(): FlowTicket {
  const flowTicket = use(FlowTicketContext);
  if (!flowTicket) throw new Error("useFlowTicket must be used inside FlowTicketProvider");
  return flowTicket;
}
