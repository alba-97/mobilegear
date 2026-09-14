import axios from "axios";

export interface Address {
  id: number;
  label: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressInput {
  label: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

const API_URL = "/api";

export const addressService = {
  getAll: async (): Promise<{ addresses: Address[] }> => {
    const { data } = await axios.get<{ addresses: Address[] }>(`${API_URL}/addresses`, {
      withCredentials: true,
    });
    return data;
  },

  create: async (payload: AddressInput): Promise<Address> => {
    const { data } = await axios.post<Address>(`${API_URL}/addresses`, payload, {
      withCredentials: true,
    });
    return data;
  },

  remove: async (id: number): Promise<number> => {
    await axios.delete(`${API_URL}/addresses/${id}`, { withCredentials: true });
    return id;
  },

  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    await axios.post(
      `${API_URL}/auth/password`,
      { currentPassword, newPassword },
      { withCredentials: true },
    );
  },
};
