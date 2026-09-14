import axios from "axios";

export interface AdminUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: string;
  updatedAt: string;
  orders: number;
  spent: number;
}

const API_URL = "/api";

export const adminUserService = {
  getAll: async (search = ""): Promise<{ users: AdminUser[] }> => {
    const { data } = await axios.get<{ users: AdminUser[] }>(
      `${API_URL}/admin/users${search ? `?search=${encodeURIComponent(search)}` : ""}`,
      { withCredentials: true },
    );
    return data;
  },

  setRole: async (userId: number, role: string): Promise<AdminUser> => {
    const { data } = await axios.patch<AdminUser>(
      `${API_URL}/admin/users`,
      { userId, role },
      { withCredentials: true },
    );
    return data;
  },
};
