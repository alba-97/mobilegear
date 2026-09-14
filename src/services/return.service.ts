import axios from "axios";
import { ReturnRequest, ReturnRequestInput } from "../interfaces/returns";

const API_URL = "/api";

export const returnService = {
  getMine: async (): Promise<{ returns: ReturnRequest[] }> => {
    const { data } = await axios.get<{ returns: ReturnRequest[] }>(`${API_URL}/returns`, {
      withCredentials: true,
    });
    return data;
  },

  request: async (orderId: number, payload: ReturnRequestInput): Promise<ReturnRequest> => {
    const { data } = await axios.post<ReturnRequest>(
      `${API_URL}/orders/${orderId}/returns`,
      payload,
      {
        withCredentials: true,
      },
    );
    return data;
  },

  getAll: async (status = ""): Promise<{ returns: ReturnRequest[] }> => {
    const { data } = await axios.get<{ returns: ReturnRequest[] }>(
      `${API_URL}/admin/returns${status ? `?status=${status}` : ""}`,
      { withCredentials: true },
    );
    return data;
  },

  decide: async (id: number, status: string): Promise<ReturnRequest> => {
    const { data } = await axios.patch<ReturnRequest>(
      `${API_URL}/admin/returns/${id}`,
      { status },
      { withCredentials: true },
    );
    return data;
  },
};
